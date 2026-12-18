import { serverText } from './nl.ts'
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { createReadStream, mkdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { rename, rm, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream as NodeReadableStream } from 'node:stream/web'
import { isValidMediaKey } from '../src/shared/urls.ts'
import type { Actor } from './api.ts'
import { authSchema } from './auth-schema.ts'
import { validateOrigin, validateSiteAccess } from './auth-config.ts'
import { membershipRoute } from './membership.ts'
import { smtpMailer } from './smtp.ts'
import { demo } from './demo.ts'
import { errorResponse, methodNotAllowed, reply } from './http.ts'
import type { MediaStore } from './media.ts'
import { createRateLimiter } from './rate-limit.ts'
import { route } from './router.ts'
import { sqlInbox, sqlStore, type Sql, type Statement } from './sql.ts'

function sqlite(db: DatabaseSync): Sql {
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
        if (db.isTransaction) {
          try {
            db.exec('ROLLBACK')
          } catch {
            // Preserve the original failure when SQLite already rolled back.
          }
        }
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

function migrate(db: DatabaseSync) {
  function migration(name: string) {
    return readFileSync(new URL('../migrations/' + name + '.sql', import.meta.url), 'utf8')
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
    if (db.isTransaction) {
      try {
        db.exec('ROLLBACK')
      } catch {
        // Preserve the original failure when SQLite already rolled back.
      }
    }
    throw error
  }
}

function localMedia(directory: string, test: boolean): MediaStore {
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

function localSessions() {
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

const types = new Map([
  ['.txt', 'text/plain; charset=utf-8'],
  ['.css', 'text/css'],
  ['.js', 'text/javascript'],
  ['.html', 'text/html; charset=utf-8'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.woff2', 'font/woff2'],
  ['.svg', 'image/svg+xml'],
  ['.ico', 'image/x-icon'],
])

// Keep the shell for application deep links, including private routes. Never look up
// records to decide the status of an unauthenticated request.
function appPath(path: string) {
  return (
    path === '/' ||
    /^\/(?:aanmelden|werkplaats(?:\.html)?|takken|statistieken|zoeken|familienamen|plaatsen|collecties)\/?$/i.test(
      path,
    ) ||
    /^\/beheer(?:\/.*)?$/i.test(path) ||
    /^\/(?:takken|plaats|familienaam|stamboom|verwantschap|bron|collectie|pagina|verhaal)\/[^/]+\/?$/i.test(
      path,
    ) ||
    /^\/persoon\/[^/]+(?:\/(?:levensloop|bronnen|tree|kinship))?\/?$/i.test(path)
  )
}

function staticFile(request: Request, root: string): Response {
  if (request.method !== 'GET' && request.method !== 'HEAD') return methodNotAllowed(['GET', 'HEAD'])
  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(request.url).pathname)
  } catch {
    return reply(400, serverText.invalidData)
  }
  let realRoot: string
  try {
    realRoot = realpathSync.native(root)
  } catch {
    return reply(503, serverText.unavailableWebsite)
  }
  const path = resolve(root, '.' + pathname)
  const type = types.get(extname(path).toLowerCase())
  const exists = path.startsWith(root + sep) && type && statSync(path, { throwIfNoEntry: false })?.isFile()
  const asset =
    exists &&
    (() => {
      try {
        return realpathSync.native(path).startsWith(realRoot + sep)
      } catch {
        return false
      }
    })()
  if (pathname === '/sitemap.xml' || (!asset && /\.php$/i.test(pathname))) return reply(404, null)
  const status = asset || appPath(pathname) ? 200 : 404
  const file = asset ? path : resolve(root, 'index.html')
  const stat = statSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile()) return reply(503, serverText.unavailableWebsite)
  const headers = {
    'Content-Type': (asset && type) || 'text/html; charset=utf-8',
    'Content-Length': String(stat.size),
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
    'Cache-Control': 'private, no-store',
  }
  return new Response(
    request.method === 'HEAD' ? null : (Readable.toWeb(createReadStream(file)) as ReadableStream),
    { status, headers },
  )
}

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

function webRequest(req: IncomingMessage, hostedUrl?: URL) {
  const host = req.headers.host ?? ''
  const target = req.url ?? ''
  if (
    (hostedUrl ? host !== hostedUrl.host : !/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host)) ||
    !loopback.has(req.socket.remoteAddress ?? '') ||
    (!hostedUrl && req.headers['x-forwarded-for'] !== undefined) ||
    !target.startsWith('/') ||
    target.startsWith('//') ||
    target.includes('\\')
  )
    return
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(name, value)
    else for (const part of value ?? []) headers.append(name, part)
  }
  const method = req.method ?? 'GET'
  const origin = hostedUrl?.origin ?? 'http://' + host
  const url = new URL(target, origin)
  if (url.origin !== origin) return
  const hasBody =
    method !== 'GET' &&
    method !== 'HEAD' &&
    ((headers.has('Content-Length') && headers.get('Content-Length') !== '0') ||
      headers.has('Transfer-Encoding'))
  // Preserve the request socket long enough to return the bounded reader's error.
  const iterator = hasBody ? req.iterator({ destroyOnReturn: false }) : undefined
  const body =
    iterator &&
    new ReadableStream<Uint8Array>(
      {
        async pull(controller) {
          const result = await iterator.next()
          if (result.done) controller.close()
          else controller.enqueue(result.value)
        },
        async cancel() {
          await iterator.return?.()
        },
      },
      { highWaterMark: 0 },
    )
  return new Request(url, { method, headers, body, duplex: 'half' } as RequestInit)
}

async function writeResponse(response: Response, req: IncomingMessage, res: ServerResponse) {
  res.statusCode = response.status
  response.headers.forEach((value, name) => {
    if (name.toLowerCase() !== 'set-cookie') res.setHeader(name, value)
  })
  const cookies = response.headers.getSetCookie()
  if (cookies.length) res.setHeader('Set-Cookie', cookies)
  if (response.status >= 400 && !req.complete) res.setHeader('Connection', 'close')
  if (req.method === 'HEAD' || !response.body) {
    res.end()
    return
  }
  await pipeline(Readable.fromWeb(response.body as NodeReadableStream<Uint8Array>), res)
}

function hostedConfiguration() {
  const { SITE_URL: origin, SITE_ACCESS: access, SMTP_URL: smtp, EMAIL_FROM: sender } = process.env
  if (!validateOrigin(origin) || !validateSiteAccess(access) || !smtp || !sender) {
    throw new Error('Hosted mode requires SITE_URL (HTTPS origin), SITE_ACCESS, SMTP_URL and EMAIL_FROM')
  }
  return { origin, url: new URL(origin), access, send: smtpMailer(smtp, sender) }
}

export async function createLocalHandler(
  fixtures: { archive?: Pick<Sql, 'first' | 'all'> } = {},
  hosted?: ReturnType<typeof hostedConfiguration>,
) {
  const test = !hosted && process.env.PATRONIEM_TEST === '1'
  const directory = hosted ? '.local/hosted' : '.local'
  if (!test) mkdirSync(directory, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(test ? ':memory:' : directory + (hosted ? '/site.sqlite' : '/preview.sqlite'))
  try {
    migrate(db)
    if (hosted) db.exec(authSchema)
    const sql = sqlite(db)
    const storage = localMedia(resolve(directory, 'media'), test)
    const store = sqlStore(sql)
    const inbox = sqlInbox(sql)
    const allowCorrection = createRateLimiter()
    const sessions = localSessions()
    const root = resolve('dist')
    if (!hosted && !(await store.read()))
      await store.insert({
        id: 1,
        live: 1,
        label: serverText.demoLabel,
        date: new Date().toISOString(),
        actor: 'system',
        data: demo(),
      })

    return Object.assign(
      async (req: IncomingMessage, res: ServerResponse) => {
        try {
          const request = webRequest(req, hosted?.url)
          if (!request) {
            await writeResponse(reply(403, serverText.noAccess), req, res)
            return
          }
          const path = new URL(request.url).pathname
          const api = path.startsWith('/api/') || path === '/api'
          const clientIp =
            request.headers.get('x-real-ip')?.trim() || req.socket.remoteAddress || 'unknown'
          let actor: Actor | undefined
          if (api && hosted) {
            const result = await membershipRoute(request, sql, {
              ...hosted,
              ip: clientIp,
              waitUntil: (work) => void work.catch(() => console.error('Authentication task failed')),
            })
            if (result instanceof Response) {
              await writeResponse(result, req, res)
              return
            }
            actor = result.actor
          }
          const response = api
            ? await route(request, {
                authenticate: hosted ? () => actor : sessions.authenticate,
                session: hosted
                  ? { local: false }
                  : { local: true, change: (action) => sessions.change(request, action) },
                store,
                storage,
                inbox,
                allowCorrection: () => allowCorrection(clientIp),
                archive: test ? fixtures.archive : undefined,
                workshop: async () => readFileSync('build/werkplaats.html', 'utf8'),
              })
            : staticFile(request, root)
          await writeResponse(response, req, res)
        } catch (error) {
          if (!res.headersSent && !res.destroyed) await writeResponse(errorResponse(error), req, res)
          else if (!res.destroyed) res.destroy()
        }
      },
      { close: () => db.close() },
    )
  } catch (error) {
    db.close()
    throw error
  }
}

// Vite imports the middleware without opening the database at build time.
let preview: ReturnType<typeof createLocalHandler> | undefined
export async function handle(req: IncomingMessage, res: ServerResponse) {
  let handler: Awaited<ReturnType<typeof createLocalHandler>> | undefined
  try {
    handler = await (preview ??= createLocalHandler())
    await handler(req, res)
  } catch (error) {
    if (!handler) preview = undefined
    await writeResponse(errorResponse(error), req, res)
  }
}

async function main() {
  const hosted = process.argv.includes('--hosted') ? hostedConfiguration() : undefined
  const local = await createLocalHandler({}, hosted)
  const port = Number(process.env.PORT ?? 4173)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    local.close()
    throw new Error('PORT must be an integer between 0 and 65535')
  }
  const server = createServer(local)
  const stop = () => {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
    server.close(() => local.close())
    server.closeIdleConnections()
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  server.listen(port, '127.0.0.1', () => console.log('Patroniem · http://127.0.0.1:' + port))
}

if (import.meta.main) {
  try {
    await main()
  } catch {
    console.error(serverText.localUnavailable)
    process.exitCode = 1
  }
}
