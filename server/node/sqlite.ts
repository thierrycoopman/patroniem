import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { createReadStream, mkdirSync, readFileSync, statSync } from 'node:fs'
import { rename, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { Readable } from 'node:stream'
import { isValidMediaKey } from '../../src/shared/urls.ts'
import type { Actor } from '../api.ts'
import type { MediaStore } from '../media.ts'
import type { Sql, Statement } from '../sql.ts'

function rollbackSafely(db: DatabaseSync) {
  if (!db.isTransaction) return
  try {
    db.exec('ROLLBACK')
  } catch {
    // Preserve the original failure when SQLite already rolled back.
  }
}

export function sqlite(db: DatabaseSync): Sql {
  return {
    async all<T>({ text, parameters }: Statement) {
      return db.prepare(text).all(...parameters) as T[]
    },
    async first<T>({ text, parameters }: Statement) {
      return db.prepare(text).get(...parameters) as T | undefined
    },
    async run({ text, parameters }) {
      return Number(db.prepare(text).run(...parameters).changes)
    },
    async batch(statements) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const results = statements.map(({ text, parameters }) =>
          Number(db.prepare(text).run(...parameters).changes),
        )
        db.exec('COMMIT')
        return results
      } catch (error) {
        rollbackSafely(db)
        throw error
      }
    },
  }
}

const localMigrations = [
  '0001_initial',
  '0002_archive',
  '0003_public_media_and_actor',
  '0004_public_media_state',
] as const

export function migrate(db: DatabaseSync) {
  function migration(name: string) {
    return readFileSync(new URL('../../migrations/' + name + '.sql', import.meta.url), 'utf8')
  }
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE')
  try {
    db.exec(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY NOT NULL, applied_at TEXT NOT NULL)',
    )
    const applied = new Set(
      db
        .prepare('SELECT name FROM schema_migrations')
        .all()
        .map((row) => String(row.name)),
    )
    const hasActor = db
      .prepare('PRAGMA table_info(versions)')
      .all()
      .some(({ name }) => name === 'actor')
    const record = db.prepare('INSERT OR IGNORE INTO schema_migrations (name, applied_at) VALUES (?, ?)')
    const now = new Date().toISOString()
    for (const name of localMigrations) {
      if (applied.has(name)) continue
      const sql = migration(name)
      if (name === '0003_public_media_and_actor' && hasActor) {
        const statements = sql.split(';').filter((part) => part.trim() && !/ALTER TABLE versions/i.test(part))
        if (statements.length) db.exec(statements.join(';') + ';')
      } else {
        db.exec(sql)
      }
      record.run(name, now)
    }
    db.exec('COMMIT')
  } catch (error) {
    rollbackSafely(db)
    throw error
  }
}

export function localMedia(directory: string, test: boolean): MediaStore {
  if (test) {
    const files = new Map<string, Uint8Array>()
    return {
      async get(key) {
        return files.get(key) ?? null
      },
      async put(key, bytes) {
        files.set(key, bytes)
      },
    }
  }
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  return {
    async get(key) {
      if (!isValidMediaKey(key)) return null
      const file = resolve(directory, key)
      if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return null
      return Readable.toWeb(createReadStream(file)) as ReadableStream
    },
    async put(key, bytes) {
      if (!isValidMediaKey(key)) throw new Error('Invalid media key')
      const temp = resolve(directory, '.' + randomUUID())
      try {
        await writeFile(temp, bytes, { flag: 'wx', mode: 0o600 })
        await rename(temp, resolve(directory, key))
      } finally {
        await rm(temp, { force: true })
      }
    },
  }
}

const localActor: Actor = { email: 'preview@patroniem.invalid', role: 'admin' }
const cookieOptions = '; HttpOnly; SameSite=Strict; Path=/; Max-Age='
const sessionAge = 8 * 60 * 60

export function localSessions() {
  const sessions = new Map<string, { secret: Buffer; expires: number }>()
  function lookup(request: Request) {
    const value = request.headers
      .get('Cookie')
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('patroniem='))
      ?.slice('patroniem='.length)
    const match = value?.match(/^([a-f0-9]{32})\.([a-f0-9]{64})$/)
    if (!match) return
    const [, id, secret] = match
    const stored = sessions.get(id)
    if (stored && stored.expires > Date.now() && timingSafeEqual(stored.secret, Buffer.from(secret, 'hex')))
      return id
  }
  return {
    authenticate(request: Request) {
      if (lookup(request)) return localActor
    },
    change(request: Request, action: 'POST' | 'DELETE') {
      const current = lookup(request)
      if (current) sessions.delete(current)
      if (action === 'DELETE') return { cookie: 'patroniem=' + cookieOptions + '0' }
      const now = Date.now()
      for (const [id, { expires }] of sessions) if (expires <= now) sessions.delete(id)
      if (sessions.size >= 128) sessions.delete(sessions.keys().next().value!)
      const id = randomBytes(16).toString('hex')
      const secret = randomBytes(32)
      sessions.set(id, { secret, expires: now + sessionAge * 1000 })
      return {
        cookie: 'patroniem=' + id + '.' + secret.toString('hex') + cookieOptions + sessionAge,
        actor: localActor,
      }
    },
  }
}
