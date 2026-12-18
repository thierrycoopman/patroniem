import { privateHeaders as headers } from './http.ts'

export interface AuthDB {
  first<T>(sql: string, ...args: (string | number)[]): Promise<T | null>
  run(sql: string, ...args: (string | number)[]): Promise<number>
}

interface Options {
  origin: string
  ip: string
  send: (email: string, link: string) => Promise<void>
  waitUntil: (p: Promise<void>) => void
}

type Identity = { email: string; role: 'admin' | 'reader' }
const minute = 60_000
const day = 24 * 60 * minute
const cookie = '__Host-patroniem'

export function normalizeEmail(s: string): string {
  const email = s.trim().toLowerCase()
  const [local, domain, extra] = email.split('@')
  if (!local || !domain || extra !== undefined || local.length > 64 || email.length > 254) return ''
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return ''
  if (!/^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+$/.test(local)) return ''
  const labels = domain.split('.')
  if (labels.length < 2 || labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))
    return ''
  return email
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
function secret() {
  return hex(crypto.getRandomValues(new Uint8Array(32)))
}
async function digest(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
}

async function field(request: Request, key: string): Promise<string> {
  if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json')
    return ''
  const reader = request.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false })
  let text = ''
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > 2048) {
        await reader.cancel()
        return ''
      }
      text += decoder.decode(value, { stream: true })
    }
    const result = JSON.parse(text + decoder.decode())?.[key]
    return typeof result === 'string' ? result : ''
  } catch {
    return ''
  } finally {
    reader.releaseLock()
  }
}

// Reserve a slot with a single write so concurrent requests cannot bypass a rolling limit.
async function reserve(db: AuthDB, key: string, shortLimit: number, dailyLimit: number, now: number) {
  const subject = await digest(key)
  return db.run(
    `INSERT INTO login_attempts(subject,created)
     SELECT ?,? WHERE
       (SELECT count(*) FROM login_attempts WHERE subject=? AND created>?) < ?
       AND (SELECT count(*) FROM login_attempts WHERE subject=? AND created>?) < ?`,
    subject,
    now,
    subject,
    now - 15 * minute,
    shortLimit,
    subject,
    now - day,
    dailyLimit,
  )
}

async function requestLink(db: AuthDB, options: Options, email: string) {
  const now = Date.now()
  if (!email) return
  if (options.ip && !(await reserve(db, 'ip:' + options.ip, 30, 200, now))) return
  if (!options.ip) console.error('Missing client IP header for rate limiting')
  await db.run(
    'DELETE FROM login_attempts WHERE rowid IN (SELECT rowid FROM login_attempts WHERE created<=? LIMIT 100)',
    now - day,
  )
  await db.run(
    'DELETE FROM sessions WHERE rowid IN (SELECT rowid FROM sessions WHERE expires<=? LIMIT 100)',
    now,
  )
  await db.run(
    'DELETE FROM login_tokens WHERE rowid IN (SELECT rowid FROM login_tokens WHERE expires<=? LIMIT 100)',
    now,
  )
  if (!(await db.first("SELECT 1 FROM users WHERE email=? AND status IN ('invited','active')", email))) return
  if (!(await reserve(db, 'email:' + email, 5, 20, now))) return

  const token = secret()
  const hash = await digest(token)
  const issued = await db.run(
    `INSERT INTO login_tokens(digest,email,expires)
     SELECT ?,email,? FROM users WHERE email=? AND status IN ('invited','active')`,
    hash,
    now + 15 * minute,
    email,
  )
  if (!issued) return
  try {
    await options.send(email, options.origin + '/aanmelden#token=' + token)
  } catch {
    await db.run('DELETE FROM login_tokens WHERE digest=?', hash)
  }
}

function success(value: string) {
  const lifetime = value ? (7 * day) / 1000 : 0
  return Response.json(
    { ok: true },
    {
      headers: {
        ...headers,
        'Set-Cookie': `${cookie}=${value}; Path=/; Max-Age=${lifetime}; HttpOnly; Secure; SameSite=Lax`,
      },
    },
  )
}

export async function auth(
  request: Request,
  db: AuthDB,
  options: Options,
): Promise<Response | Identity | null> {
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  const fail = (status: number) => Response.json({ ok: false }, { status, headers })
  if (
    url.protocol !== 'https:' ||
    url.origin !== options.origin ||
    (method !== 'GET' && method !== 'HEAD' && request.headers.get('Origin') !== options.origin)
  )
    return fail(403)

  if (path === '/api/auth/request') {
    if (method !== 'POST') return fail(405)
    const email = normalizeEmail(await field(request, 'email'))
    // Membership checks and delivery run after the same response for every address.
    options.waitUntil(
      Promise.resolve()
        .then(() => requestLink(db, options, email))
        .catch(() => console.error('Authentication task failed')),
    )
    return Response.json({ ok: true }, { headers })
  }
  if (path === '/api/auth/verify') {
    if (method !== 'POST') return fail(405)
    const token = await field(request, 'token')
    if (!/^[0-9a-f]{64}$/.test(token)) return fail(400)
    const value = secret()
    const now = Date.now()
    // The trigger consumes all links for this user in the same statement as session creation.
    const loggedIn = await db.first(
      `INSERT INTO sessions(digest,email,expires)
       SELECT ?,t.email,? FROM login_tokens t JOIN users u ON t.email=u.email
       WHERE t.digest=? AND t.expires>? AND u.status IN ('active','invited') RETURNING email`,
      await digest(value),
      now + 7 * day,
      await digest(token),
      now,
    )
    return loggedIn ? success(value) : fail(400)
  }
  const value = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-patroniem=([0-9a-f]{64})(?:;|$)/)?.[1]
  const hash = value && (await digest(value))
  if (path === '/api/session' && method === 'DELETE') {
    if (hash) await db.run('DELETE FROM sessions WHERE digest=?', hash)
    return success('')
  }
  const session = hash
    ? await db.first<Identity>(
        `SELECT u.email,u.role FROM users u JOIN sessions s ON u.email=s.email
     WHERE s.digest=? AND s.expires>? AND u.status='active'`,
        hash,
        Date.now(),
      )
    : null
  if (path !== '/api/session') return session && { email: session.email, role: session.role }
  if (method !== 'GET' && method !== 'HEAD') return fail(405)
  return Response.json(
    { authenticated: !!session, role: session?.role ?? 'guest', local: false, magic: true },
    { headers },
  )
}
