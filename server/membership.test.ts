import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { authSchema } from './auth-schema.ts'
import { membership } from './membership.ts'

test('invite-only membership reviews pasted addresses, preserves roles and revokes readers', async () => {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(authSchema)
  sqlite.exec(
    "INSERT INTO users VALUES ('admin@example.org','admin','invited',0),('disabled@example.org','reader','disabled',0)",
  )
  const db: Parameters<typeof membership>[1] = {
    async all<T>(sql: string, ...args: (string | number)[]) {
      return sqlite.prepare(sql).all(...args) as T[]
    },
    async first<T>(sql: string, ...args: (string | number)[]) {
      return (sqlite.prepare(sql).get(...args) as T | undefined) ?? null
    },
    async run(sql, ...args) {
      return Number(sqlite.prepare(sql).run(...args).changes)
    },
  }
  const origin = 'https://example.org'
  const pending: Promise<void>[] = []
  const links: string[] = []
  const options = {
    origin,
    access: 'invite-only',
    ip: '192.0.2.1',
    waitUntil: (p: Promise<void>) => pending.push(p),
    send: async (_: string, link: string) => {
      links.push(link)
    },
  }
  async function call(path: string, cookie = '', body?: object) {
    const r = await membership(
      new Request(origin + '/api/' + path, {
        method: body ? 'POST' : 'GET',
        headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      db,
      options,
    )
    assert.ok(r instanceof Response)
    return r
  }
  async function login(email: string) {
    await call('auth/request', '', { email })
    await Promise.all(pending)
    const token = links.at(-1)!.split('=')[1]
    return (await call('auth/verify', '', { token })).headers.get('set-cookie')!.split(';')[0]
  }
  for (const path of [
    'tree',
    'preview',
    'admin',
    'archief',
    'werkplaats',
    'import-backup',
    'media/fictional.pdf',
  ]) {
    const denied = await call(path)
    assert.equal(denied.status, 401)
    assert.equal(denied.headers.get('X-Robots-Tag'), 'noindex')
    assert.equal(denied.headers.get('Cache-Control'), 'private, no-store')
    assert.equal(await denied.text(), '')
  }
  const admin = await login('admin@example.org')
  const text =
    '\ufeffreader@example.org\r\n READER@example.org \n\nbad\nreader+branch@example.org\ndisabled@example.org\nadmin@example.org'
  const bulk = (mode: string) => call('users/bulk', admin, { mode, text })
  const statuses = async (mode: string) =>
    (await (await bulk(mode)).json()).rows.map((r: { status: string }) => r.status)
  assert.deepEqual(await statuses('preview'), ['new', 'duplicate', 'invalid', 'new', 'disabled', 'active'])
  assert.equal((await (await call('users', admin)).json()).users.length, 2)
  const results = await Promise.all([statuses('commit'), statuses('commit')])
  assert.equal(results.flat().filter((s) => s === 'added').length, 2)
  assert.equal(links.length, 1)
  assert.equal(
    (await call('users/bulk', admin, { text: 'a@example.org\n'.repeat(101), mode: 'commit' })).status,
    400,
  )
  const reader = await login('reader@example.org')
  assert.equal((await call('users', reader)).status, 403)
  assert.equal((await call('users/bulk', reader, { text, mode: 'commit' })).status, 403)
  assert.equal((await call('users/disable', admin, { email: 'admin@example.org' })).status, 404)
  assert.equal((await call('users/disable', admin, { email: 'reader@example.org' })).status, 200)
  assert.equal((await call('tree', reader)).status, 401)
  assert.deepEqual(await statuses('commit'), [
    'disabled',
    'duplicate',
    'invalid',
    'invited',
    'disabled',
    'active',
  ])
  const head = await membership(
    new Request(origin + '/api/users', { method: 'HEAD', headers: { Origin: origin, Cookie: admin } }),
    db,
    options,
  )
  assert.ok(head instanceof Response && head.status === 200)
  const unknownPath = await membership(
    new Request(origin + '/api/users/nope', { method: 'POST', headers: { Origin: origin, Cookie: admin } }),
    db,
    options,
  )
  assert.ok(unknownPath instanceof Response && unknownPath.status === 404)
  const badMethod = await membership(
    new Request(origin + '/api/users/bulk', { method: 'GET', headers: { Origin: origin, Cookie: admin } }),
    db,
    options,
  )
  assert.ok(badMethod instanceof Response && badMethod.status === 405)
  await assert.rejects(
    () =>
      membership(
        new Request(origin + '/api/users/disable', {
          method: 'POST',
          headers: { Origin: origin, Cookie: admin, 'Content-Type': 'text/plain' },
          body: '{}',
        }),
        db,
        options,
      ),
    (error: unknown) => error instanceof Error && 'status' in error && error.status === 415,
  )
  assert.equal((await call('users/disable', admin, { email: 'not-an-email' })).status, 400)
  assert.deepEqual(await (await call('users/bulk', admin, { mode: 'preview', text: 'bad' })).json(), {
    rows: [{ line: 1, email: 'bad', status: 'invalid' }],
  })
  sqlite.close()
})
