import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { auth, normalizeEmail, type AuthDB } from './auth.ts'
import { authSchema } from './auth-schema.ts'

const email = 'reader@example.org'
const origin = 'https://example.org'

function setup() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(authSchema)
  sqlite.exec(authSchema)
  sqlite.prepare('INSERT INTO users VALUES (?,?,?,?)').run(email, 'reader', 'invited', 0)
  const db: AuthDB = {
    async first<T>(sql: string, ...args: (string | number)[]) {
      return (sqlite.prepare(sql).get(...args) as T | undefined) ?? null
    },
    async run(sql, ...args) {
      return Number(sqlite.prepare(sql).run(...args).changes)
    },
  }
  const pending: Promise<void>[] = []
  const links: string[] = []
  const options = {
    ip: '192.0.2.1',
    origin,
    waitUntil(p: Promise<void>) {
      pending.push(p)
    },
    async send(to: string, link: string) {
      assert.equal(to, email)
      links.push(link)
    },
  }
  async function call(
    path: string,
    method = 'GET',
    value?: object,
    cookie = '',
    source = origin,
    host = origin,
  ) {
    return auth(
      new Request(host + '/api/' + path, {
        method,
        headers: {
          Origin: source,
          Cookie: cookie,
          ...(value !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: JSON.stringify(value),
      }),
      db,
      options,
    )
  }
  async function endpoint(...args: Parameters<typeof call>) {
    const response = await call(...args)
    assert(response instanceof Response)
    await Promise.all(pending.splice(0))
    return response
  }
  async function request(address = email) {
    return endpoint('auth/request', 'POST', { email: address })
  }
  async function issue() {
    const before = links.length
    await request()
    assert.equal(links.length, before + 1)
    const link = links.at(-1)!
    assert.match(link, /^https:\/\/example\.org\/aanmelden#token=[a-f0-9]{64}$/)
    return link.split('=')[1]
  }
  function verify(token: string) {
    return endpoint('auth/verify', 'POST', { token })
  }
  return { sqlite, options, call, endpoint, request, issue, verify, links }
}

test('normalization preserves plus tags and dots and rejects malformed addresses', () => {
  assert.equal(normalizeEmail('\ufeff Reader.Name+Test@EXAMPLE.ORG\r'), 'reader.name+test@example.org')
  for (const address of [
    '',
    '@example.org',
    'a@b@c.net',
    'a..b@example.org',
    'a@-example.org',
    'A <a@b.net>',
    'a@b.net\nbcc:x@y.org',
    'x'.repeat(65) + '@example.org',
  ])
    assert.equal(normalizeEmail(address), '')
})

test('links and cookies are hashed, one confirmation wins and logout revokes the session', async () => {
  const { sqlite, issue, endpoint, verify, call } = setup()
  const token = await issue()
  const other = await issue()
  assert.equal(sqlite.prepare('SELECT 1 FROM login_tokens WHERE digest=?').get(token), undefined)
  assert.equal((await endpoint('auth/verify?token=' + token)).status, 405)
  assert.equal((await endpoint('auth/verify', 'POST', { token }, '', 'https://other.example')).status, 403)
  const results = await Promise.all([verify(token), verify(token)])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400])
  assert.equal((await verify(other)).status, 400)
  const header = results.find((r) => r.ok)!.headers.get('Set-Cookie')!
  assert.match(
    header,
    /^__Host-patroniem=[a-f0-9]{64}; Path=\/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax$/,
  )
  const cookie = header.split(';')[0]
  assert.equal(sqlite.prepare('SELECT 1 FROM sessions WHERE digest=?').get(cookie.split('=')[1]), undefined)
  assert.deepEqual(await call('tree', 'GET', undefined, 'lang=nl; ' + cookie), {
    email: 'reader@example.org',
    role: 'reader',
  })
  const session = await endpoint('session', 'GET', undefined, cookie)
  assert.deepEqual(await session.json(), { authenticated: true, role: 'reader', local: false, magic: true })
  assert.equal((await endpoint('session', 'POST')).status, 405)
  assert.equal(
    (await endpoint('session', 'GET', undefined, cookie, origin, 'https://other.example')).status,
    403,
  )
  assert.equal((await endpoint('session', 'DELETE', undefined, cookie, 'https://other.example')).status, 403)
  assert.match(
    (await endpoint('session', 'DELETE', undefined, cookie)).headers.get('Set-Cookie')!,
    /Max-Age=0/,
  )
  assert.equal(await call('tree', 'GET', undefined, cookie), null)
})

test('role changes apply immediately and disabled users lose all credentials permanently', async () => {
  const { sqlite, issue, verify, call, request, links } = setup()
  const cookie = (await verify(await issue())).headers.get('Set-Cookie')!.split(';')[0]
  sqlite.exec("UPDATE users SET role='admin'")
  assert.deepEqual(await call('admin', 'GET', undefined, cookie), {
    email: 'reader@example.org',
    role: 'admin',
  })
  const token = await issue()
  sqlite.exec("UPDATE users SET status='disabled'")
  await request()
  assert.equal(links.length, 2)
  sqlite.exec("UPDATE users SET status='active'")
  assert.equal((await verify(token)).status, 400)
  assert.equal(await call('admin', 'GET', undefined, cookie), null)
})

test('expired tokens and sessions are denied before cleanup', async () => {
  const { sqlite, issue, verify, call } = setup()
  const token = await issue()
  sqlite.exec('UPDATE login_tokens SET expires=0')
  assert.equal((await verify(token)).status, 400)
  const cookie = (await verify(await issue())).headers.get('Set-Cookie')!.split(';')[0]
  sqlite.exec('UPDATE sessions SET expires=0')
  assert.equal(await call('tree', 'GET', undefined, cookie), null)
})

test('a rejected email revokes only the new token and unknown addresses get the same response', async () => {
  const { options, links, request, issue, verify } = setup()
  const previous = await issue()
  const unknown = await request('other@example.org')
  assert.equal(links.length, 1)
  let failed = ''
  options.send = async (_, link) => {
    failed = link.split('=')[1]
    throw Error()
  }
  const response = await request()
  assert.equal(response.status, unknown.status)
  assert.equal(await response.text(), await unknown.text())
  assert.equal(failed.length, 64)
  assert.equal((await verify(failed)).status, 400)
  assert.equal((await verify(previous)).status, 200)
})

test('rolling limits apply across concurrent requests, addresses and IPs', async () => {
  const { request, links, sqlite, options } = setup()
  for (let i = 0; i < 4; i++) {
    await Promise.all(Array.from({ length: 6 }, () => request()))
    assert.equal(links.length, (i + 1) * 5)
    sqlite.exec('UPDATE login_attempts SET created=created-1000000')
  }
  options.ip = '192.0.2.2'
  await request()
  assert.equal(links.length, 20)
  sqlite.exec('DELETE FROM login_attempts')
  for (let i = 0; i < 30; i++) await request('unknown@example.org')
  await request()
  assert.equal(links.length, 20)
})
