import { membership } from './membership.ts'
import { authSchema } from './auth-schema.ts'
import { smtpMailer } from './smtp.ts'
import { server } from '../src/locale/nl/server.ts'
import { media } from './media.ts'
import { writeFileSync } from 'node:fs'
import { corrections, createInbox, type InboxStore } from './corrections.ts'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { api, type Store, type Revision } from './api.ts'
import { demo } from './demo.ts'

const hosted = process.argv.includes('--hosted')
const { SITE_URL, SITE_ACCESS, SMTP_URL, EMAIL_FROM } = process.env
if (
  hosted &&
  (!SITE_URL ||
    new URL(SITE_URL).origin !== SITE_URL ||
    !SITE_URL.startsWith('https://') ||
    !SITE_ACCESS ||
    !['invite-only', 'public'].includes(SITE_ACCESS) ||
    !SMTP_URL ||
    !EMAIL_FROM)
)
  throw Error('Hosted mode requires SITE_URL (HTTPS origin), SITE_ACCESS, SMTP_URL and EMAIL_FROM')
const directory = hosted ? '.local/hosted' : '.local'
mkdirSync(directory + '/media', { recursive: true })
const db = new DatabaseSync(
  hosted
    ? directory + '/site.sqlite'
    : process.env.PATRONIEM_TEST === '1'
      ? ':memory:'
      : '.local/preview.sqlite',
)
if (hosted) db.exec(authSchema)
db.exec(
  'CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY, label TEXT, date TEXT, live INTEGER, data TEXT)',
)
db.exec(createInbox)
const inbox: InboxStore = {
  async add(item) {
    db.prepare('INSERT INTO inbox VALUES (?,?,?,?,?)').run(
      item.id,
      item.date,
      item.personId,
      item.kind,
      item.text,
    )
  },
  async remove(id) {
    db.prepare('DELETE FROM inbox WHERE id=?').run(id)
  },
  async list() {
    return db.prepare('SELECT * FROM inbox ORDER BY date DESC').all() as unknown as Awaited<
      ReturnType<InboxStore['list']>
    >
  },
}
const store: Store = {
  async read(id) {
    const row =
      id === undefined
        ? db.prepare('SELECT * FROM versions ORDER BY id DESC LIMIT 1').get()
        : db.prepare('SELECT * FROM versions WHERE id=?').get(id)
    return row ? ({ ...row, data: JSON.parse(String(row.data)) } as Revision) : undefined
  },
  async history() {
    return db
      .prepare('SELECT id,label,date FROM versions ORDER BY id DESC LIMIT 100')
      .all() as unknown as Awaited<ReturnType<Store['history']>>
  },
  async insert(row) {
    const result = db
      .prepare('INSERT OR IGNORE INTO versions VALUES(?,?,?,?,?)')
      .run(row.id, row.label, row.date, row.live, JSON.stringify(row.data))
    return result.changes === 1
  },
}
if (!hosted && !(await store.read()))
  await store.insert({
    id: 1,
    label: server.revision.example,
    live: 1,
    date: new Date().toISOString(),
    data: demo(),
  })
const token = randomBytes(32).toString('hex')
const cookie = 'patroniem=' + token
export async function handle(req: IncomingMessage, res: ServerResponse) {
  try {
    const host = req.headers.host || ''
    const origin = hosted ? SITE_URL! : 'http://' + host
    if (
      (hosted ? host !== new URL(origin).host : !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) ||
      (req.method !== 'GET' && req.headers.origin !== origin)
    ) {
      res.writeHead(403).end()
      return
    }
    const url = new URL(req.url!, origin)
    if (!hosted && url.pathname === '/api/session') {
      const loggedIn = req.headers.cookie?.split('; ').includes(cookie) ?? false
      const login = req.method === 'POST'
      if (login) res.setHeader('Set-Cookie', cookie + '; HttpOnly; SameSite=Strict; Path=/')
      if (req.method === 'DELETE' && req.headers.origin === origin)
        res.setHeader('Set-Cookie', 'patroniem=; Path=/; Max-Age=0')
      res
        .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        .end(JSON.stringify({ local: true, authenticated: login || loggedIn }))
      return
    }
    if (url.pathname.startsWith('/api/')) {
      const parts: Buffer[] = []
      let size = 0
      for await (const part of req) {
        size += part.length
        if (size > 128 * 1024 * 1024) {
          res.writeHead(413).end(server.media.uploadTooLarge)
          return
        }
        parts.push(part)
      }
      const request = new Request(url, {
        method: req.method,
        headers: {
          'Content-Type': req.headers['content-type'] || '',
          Cookie: req.headers.cookie || '',
          Origin: req.headers.origin || '',
        },
        body: parts.length ? Buffer.concat(parts) : undefined,
      })
      let auth = req.headers.cookie?.split('; ').includes(cookie) ?? false
      if (hosted) {
        const result = await membership(
          request,
          {
            async all<T>(sql: string, ...args: (string | number)[]) {
              return db.prepare(sql).all(...args) as T[]
            },
            async first<T>(sql: string, ...args: (string | number)[]) {
              return (db.prepare(sql).get(...args) as T | undefined) ?? null
            },
            async run(sql, ...args) {
              return Number(db.prepare(sql).run(...args).changes)
            },
          },
          {
            origin,
            access: SITE_ACCESS!,
            ip: String(req.headers['x-real-ip'] || req.socket.remoteAddress),
            send: smtpMailer(SMTP_URL!, EMAIL_FROM!),
            waitUntil: (p) => void p.catch(() => console.error('Authentication task failed')),
          },
        )
        if (result instanceof Response) {
          res
            .writeHead(result.status, Object.fromEntries(result.headers))
            .end(Buffer.from(await result.arrayBuffer()))
          return
        }
        auth = result
      }
      if (url.pathname === '/api/werkplaats') {
        if (!auth) {
          res.writeHead(401).end(server.signInRequired)
          return
        }
        if (url.searchParams.has('download'))
          res.setHeader('Content-Disposition', 'attachment; filename="Patroniem-werkplaats.html"')
        res
          .writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'private, no-store',
          })
          .end(readFileSync('build/werkplaats.html'))
        return
      }

      const result = url.pathname.startsWith('/api/media/')
        ? await media(request, store, auth, {
            async get(key) {
              return existsSync(directory + '/media/' + key)
                ? readFileSync(directory + '/media/' + key)
                : null
            },
            async put(key, bytes) {
              writeFileSync(directory + '/media/' + key, bytes)
            },
          })
        : url.pathname === '/api/corrections'
          ? await corrections(request, auth, inbox)
          : await api(request, store, auth)
      res
        .writeHead(result.status, Object.fromEntries(result.headers))
        .end(Buffer.from(await result.arrayBuffer()))
      return
    }
    const path = resolve('dist', '.' + url.pathname)
    const mime: Record<string, string> = {
      '.css': 'text/css',
      '.js': 'text/javascript',
      '.webp': 'image/webp',
      '.woff2': 'font/woff2',
      '.svg': 'image/svg+xml',
      '.html': 'text/html',
    }
    const file =
      path.startsWith(resolve('dist') + '/') && mime[extname(path)] && existsSync(path)
        ? path
        : 'dist/index.html'
    res
      .writeHead(200, { 'Content-Type': mime[extname(file)], 'Referrer-Policy': 'same-origin' })
      .end(readFileSync(file))
  } catch {
    res.writeHead(400).end(server.requestFailed)
  }
}
if (import.meta.main)
  createServer(handle).listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
    console.log('Patroniem · http://127.0.0.1:' + (process.env.PORT || 4173)),
  )
