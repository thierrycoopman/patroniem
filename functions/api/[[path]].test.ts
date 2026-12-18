import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import test from 'node:test'
import type { D1Database, R2Bucket } from '@cloudflare/workers-types'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import { archiveMarker } from '../../server/archive.ts'
import { authSchema } from '../../server/auth-schema.ts'
import { demo } from '../../server/demo.ts'
import { d1Sql } from '../../server/edge.ts'
import { sqlStore } from '../../server/sql.ts'
import { onRequest, type Environment } from './[[path]].ts'
import { onRequest as openWorkshop } from './werkplaats.ts'

function database() {
  const local = new DatabaseSync(':memory:')
  for (const migration of [
    '0001_initial',
    '0002_archive',
    '0003_public_media_and_actor',
    '0004_public_media_state',
  ])
    local.exec(readFileSync('migrations/' + migration + '.sql', 'utf8'))
  let revisionReads = 0
  let batches = 0
  const adapter = {
    prepare(text: string) {
      if (text.startsWith('SELECT id,label,date,live,data,actor')) revisionReads++
      const statement = local.prepare(text)
      return {
        bind(...parameters: SQLInputValue[]) {
          return {
            async first() {
              return statement.get(...parameters) ?? null
            },
            async all() {
              return { results: statement.all(...parameters) }
            },
            run() {
              return { meta: { changes: Number(statement.run(...parameters).changes) } }
            },
          }
        },
      }
    },
    async batch(statements: { run(): { meta: { changes: number } } }[]) {
      batches++
      local.exec('BEGIN IMMEDIATE')
      try {
        const results = statements.map((statement) => statement.run())
        local.exec('COMMIT')
        return results
      } catch (error) {
        local.exec('ROLLBACK')
        throw error
      }
    },
  }
  return {
    local,
    binding: adapter as unknown as D1Database,
    reads: () => revisionReads,
    batches: () => batches,
  }
}

function media() {
  const files = new Map<string, Uint8Array>()
  const bucket = {
    async get(key: string) {
      const bytes = files.get(key)
      return (
        bytes && {
          body: new ReadableStream({
            start(c) {
              c.enqueue(bytes)
              c.close()
            },
          }),
        }
      )
    },
    async put(key: string, bytes: Uint8Array) {
      files.set(key, bytes)
    },
  } as unknown as R2Bucket
  return { files, bucket }
}

const base = 'https://example.test'
const mediaKey = 'a'.repeat(64) + '.jpg'
const request = (path: string, init?: RequestInit) => new Request(base + '/api/' + path, init)

test('Access verifies required claims, reuses issuer keys and separates roles', async (t) => {
  const { local, binding: DB } = database()
  t.after(() => local.close())
  const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true })
  const jwk = { ...(await exportJWK(publicKey)), kid: 'fictional-key' }
  const issuer = 'https://patroniem-example.cloudflareaccess.com'
  const ownAud = 'fictional-audience'
  const env = {
    DB,
    DEMO: '1',
    ACCESS_ISSUER: issuer,
    ACCESS_AUD: ownAud,
    ADMIN_EMAILS: ' , Admin@example.test , ',
    EDITOR_EMAILS: 'editor@example.test, admin@example.test',
  }
  let keyRequests = 0
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    assert.equal(String(input), issuer + '/cdn-cgi/access/certs')
    keyRequests++
    return Response.json({ keys: [jwk] })
  })
  async function assertion(email: string, settings: { sub?: boolean; exp?: boolean; aud?: string } = {}) {
    const jwt = new SignJWT({ email })
      .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
      .setIssuer(issuer)
      .setAudience(settings.aud ?? ownAud)
    if (settings.sub !== false) jwt.setSubject('fictional-subject')
    if (settings.exp !== false) jwt.setExpirationTime('1h')
    return jwt.sign(privateKey)
  }
  const session = async (token: string) =>
    (
      await onRequest({
        request: request('session', { headers: { 'Cf-Access-Jwt-Assertion': token } }),
        env,
      })
    ).json()
  const editor = await assertion('EDITOR@example.test')
  const admin = await assertion('Admin@example.test')
  const submit = await onRequest({
    request: request('corrections', {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json', 'Cf-Access-Jwt-Assertion': admin },
      body: JSON.stringify({ personId: 'marie', kind: 'Verbetering', text: 'Dit is een oefening.' }),
    }),
    env,
  })
  assert.equal(submit.status, 201)
  assert.equal(keyRequests, 0)
  assert.equal((await session(editor)).role, 'editor')
  assert.equal((await session(admin)).role, 'admin')
  assert.equal((await session(await assertion('', {}))).authenticated, false)
  assert.equal((await session(await assertion('admin@example.test', { exp: false }))).authenticated, false)
  assert.equal((await session(await assertion('admin@example.test', { sub: false }))).authenticated, false)
  assert.equal((await session(await assertion('admin@example.test', { aud: 'other' }))).authenticated, false)
  assert.equal(keyRequests, 1)
  const editorPublish = await onRequest({
    request: request('publish', {
      method: 'POST',
      headers: { Origin: base, 'Cf-Access-Jwt-Assertion': editor },
    }),
    env,
  })
  assert.equal(editorPublish.status, 403)

  let assets = 0
  const workshopEnv = {
    ...env,
    ASSETS: {
      async fetch(input: Request) {
        assert.equal(new URL(input.url).pathname, '/api/_workshop.txt')
        assert.equal(input.headers.has('Cf-Access-Jwt-Assertion'), false)
        assets++
        return new Response(template)
      },
    },
  }
  const template = '<body>' + archiveMarker + '</body>'
  assert.equal((await openWorkshop({ request: request('werkplaats'), env: workshopEnv })).status, 401)
  const contained = await openWorkshop({
    request: request('werkplaats', { headers: { 'Cf-Access-Jwt-Assertion': editor } }),
    env: workshopEnv,
  })
  assert.equal(await contained.text(), template)
  assert.equal(assets, 1)
  assert.equal((await onRequest({ request: request('_workshop.txt'), env: workshopEnv })).status, 404)
})

test('legacy D1 media backfills once and existing cache permissions change atomically on a conflicting write', async (t) => {
  const { local, binding: DB, reads, batches } = database()
  t.after(() => local.close())
  const { files, bucket: MEDIA } = media()
  files.set(mediaKey, new Uint8Array([1, 2, 3]))
  const live = demo()
  live.sources[0].files = [{ view: mediaKey, caption: '' }]
  local
    .prepare('INSERT INTO versions (id,live,label,date,data) VALUES (1,1,?,?,?)')
    .run('Voorbeeld', '', JSON.stringify(live))
  const env = { DB, MEDIA }
  const get = () => onRequest({ request: request('media/' + mediaKey), env })
  const legacy = await get()
  assert.equal(legacy.status, 200)
  assert.deepEqual(new Uint8Array(await legacy.arrayBuffer()), new Uint8Array([1, 2, 3]))
  assert.equal(batches(), 1)
  const priorReads = reads()
  assert.equal((await get()).status, 200)
  assert.equal(reads(), priorReads)

  const withdrawn = structuredClone(live)
  withdrawn.sources[0].withdrawn = true
  const store = sqlStore(d1Sql(DB))
  const [win, lose] = await Promise.all([
    store.insert({ id: 2, live: 1, data: withdrawn, date: '', label: 'Afgeschermd' }),
    store.insert({ id: 2, live: 1, data: live, date: '', label: 'Oud' }),
  ])
  assert.equal(win, true)
  assert.equal(lose, false)
  assert.equal(batches(), 3)
  assert.equal((await store.read())?.label, 'Afgeschermd')
  assert.equal((await get()).status, 404)
})

test('the D1 inbox enforces pending and list limits independently of the caller', async (t) => {
  const { local, binding: DB } = database()
  t.after(() => local.close())
  const { sqlInbox } = await import('../../server/sql.ts')
  const inbox = sqlInbox(d1Sql(DB))
  const insert = local.prepare('INSERT INTO inbox (id,date,personId,kind,text) VALUES (?,?,?,?,?)')
  local.exec('BEGIN')
  for (let i = 0; i < 499; i++)
    insert.run('fictional-' + i, '2026-01-01', 'marie', 'Verbetering', 'Een oefening.')
  local.exec('COMMIT')
  assert.equal(
    await inbox.add({
      id: 'fictional-last',
      date: '2026-01-02',
      personId: 'marie',
      kind: 'Verwijdering',
      text: 'Een oefening.',
    }),
    true,
  )
  assert.equal(
    await inbox.add({
      id: 'fictional-overflow',
      date: '2026-01-03',
      personId: 'marie',
      kind: 'Verbetering',
      text: 'Een oefening.',
    }),
    false,
  )
  const latest = await inbox.list()
  assert.equal(latest.length, 200)
  assert.equal(latest[0].id, 'fictional-last')
})

test('D1 upgrades preserve legacy takedowns but keep new draft approval separate from publication', async (t) => {
  const { local, binding: DB, batches } = database()
  t.after(() => local.close())
  const { files, bucket: MEDIA } = media()
  files.set(mediaKey, new Uint8Array([1, 2, 3]))
  const live = demo()
  live.sources[0].files = [{ view: mediaKey, caption: '' }]
  const draft = structuredClone(live)
  draft.sources[0].approved = false
  draft.stories[0].approved = false
  const insert = local.prepare('INSERT INTO versions (id,live,label,date,data) VALUES (?,1,?,?,?)')
  insert.run(1, 'Voorbeeld', '', JSON.stringify(live))
  insert.run(2, 'Oud concept', '', JSON.stringify(draft))
  const env = { DB, MEDIA }
  const guest = async (path: string) => onRequest({ request: request(path), env })
  const guestMedia = 'media/' + mediaKey
  const sourceId = live.sources[0].id
  const storyId = live.stories[0].id
  assert.equal((await guest(guestMedia)).status, 404)
  assert.equal(batches(), 1)
  const tree = await (await guest('tree')).json()
  assert.ok(!tree.sources.some(({ id }: { id: string }) => id === sourceId))
  assert.ok(!tree.stories.some(({ id }: { id: string }) => id === storyId))

  const store = sqlStore(d1Sql(DB))
  assert.equal((await store.read())?.data.sources[0].withdrawn, true)
  assert.equal((await store.read())?.data.stories[0].withdrawn, true)
  assert.equal((await store.read(2))?.data.sources[0].withdrawn, undefined)
  assert.equal((await store.read(2))?.data.stories[0].withdrawn, undefined)
  assert.equal(
    await store.insert({
      id: 3,
      live: 1,
      data: draft,
      date: '',
      label: 'Nieuw concept',
      actor: 'admin@example.test',
    }),
    true,
  )
  assert.equal((await store.read())?.data.sources[0].withdrawn, undefined)
  assert.equal((await guest(guestMedia)).status, 200)
  const nextTree = await (await guest('tree')).json()
  assert.ok(nextTree.sources.some(({ id }: { id: string }) => id === sourceId))
  assert.ok(nextTree.stories.some(({ id }: { id: string }) => id === storyId))
})

test('invite-only Pages uses the published projection for readers and preserves administrator attribution', async (t) => {
  const { local, binding: DB } = database()
  t.after(() => local.close())
  local.exec(authSchema)
  for (const [email, role, value] of [
    ['reader@example.test', 'reader', 'a'.repeat(64)],
    ['admin@example.test', 'admin', 'b'.repeat(64)],
  ]) {
    local.prepare("INSERT INTO users VALUES (?,?,'active',0)").run(email, role)
    local
      .prepare('INSERT INTO sessions VALUES (?,?,?)')
      .run(createHash('sha256').update(value).digest('hex'), email, Date.now() + 60000)
  }
  const { bucket: MEDIA } = media()
  const env: Environment = {
    DB,
    MEDIA,
    AUTH_MODE: 'magic-link',
    SITE_URL: base,
    SITE_ACCESS: 'invite-only',
    DEMO: '1',
    EMAIL_FROM: 'login@example.test',
    PRIVATE_ARCHIVE: '1',
    EMAIL_API_TOKEN: 'fictional-token',
    CLOUDFLARE_ACCOUNT_ID: 'fictional-account',
    ASSETS: {
      async fetch() {
        return new Response('<body>' + archiveMarker + '</body>')
      },
    },
  }
  async function send(path: string, value?: string, init?: RequestInit) {
    const headers = new Headers(init?.headers)
    if (value) headers.set('Cookie', '__Host-patroniem=' + value.repeat(64))
    const input = request(path, { ...init, headers })
    const handle = path === 'werkplaats' ? openWorkshop : onRequest
    return handle({ request: input, env, waitUntil: () => {} })
  }
  assert.equal((await send('tree')).status, 401)
  const publicView = await send('tree', 'a')
  assert.equal(publicView.status, 200)
  assert.ok(
    (await publicView.json()).people.every(
      ({ status, private: restricted }: { status: string; private?: boolean }) =>
        status === 'deceased' && !restricted,
    ),
  )
  assert.equal((await send('preview', 'a')).status, 403)
  assert.equal((await send('archief', 'a')).status, 403)
  assert.equal((await send('werkplaats', 'a')).status, 403)
  assert.equal(
    (
      await send('media/', 'a', {
        method: 'POST',
        headers: { Origin: base },
        body: new Uint8Array([1, 2, 3]),
      })
    ).status,
    403,
  )
  assert.equal((await send('media/' + mediaKey, 'a')).status, 404)
  assert.equal((await send('werkplaats', 'b')).status, 200)
  const sessionHead = await send('session', 'b', { method: 'HEAD' })
  assert.equal(sessionHead.status, 200)
  assert.equal(sessionHead.body, null)
  const { draft, revision } = await (await send('admin', 'b')).json()
  const save = await send('save', 'b', {
    method: 'POST',
    headers: { Origin: base, 'Content-Type': 'application/json' },
    body: JSON.stringify({ tree: draft, revision, label: 'Fictieve controle' }),
  })
  assert.equal(save.status, 200, await save.text())
  assert.equal(
    local.prepare('SELECT actor FROM versions ORDER BY id DESC LIMIT 1').get()?.actor,
    'admin@example.test',
  )
})

test('Pages fails closed on invalid AUTH_MODE, SITE_ACCESS or SITE_URL and guards waitUntil rejections', async (t) => {
  const { local, binding: DB } = database()
  t.after(() => local.close())
  local.exec(authSchema)
  for (const extra of [
    { SITE_ACCESS: 'invite_only' },
    { SITE_ACCESS: 'private' },
    { AUTH_MODE: 'cloudflare-access', SITE_ACCESS: 'Invite-Only' },
    { AUTH_MODE: 'unknown' },
    {
      AUTH_MODE: 'magic-link',
      SITE_URL: 'http://example.test',
      SITE_ACCESS: 'public',
      EMAIL_FROM: 'login@example.test',
      EMAIL_API_TOKEN: 'fictional-token',
      CLOUDFLARE_ACCOUNT_ID: 'fictional-account',
    },
    {
      AUTH_MODE: 'magic-link',
      SITE_URL: 'not-a-url',
      SITE_ACCESS: 'public',
      EMAIL_FROM: 'login@example.test',
      EMAIL_API_TOKEN: 'fictional-token',
      CLOUDFLARE_ACCOUNT_ID: 'fictional-account',
    },
    {
      AUTH_MODE: 'magic-link',
      SITE_URL: base,
      SITE_ACCESS: 'invite_only',
      EMAIL_FROM: 'login@example.test',
      EMAIL_API_TOKEN: 'fictional-token',
      CLOUDFLARE_ACCOUNT_ID: 'fictional-account',
    },
  ]) {
    const response = await onRequest({
      request: request('tree'),
      env: { DB, DEMO: '1', ...extra } as Environment,
      waitUntil: () => {},
    })
    assert.equal(response.status, 503, JSON.stringify(extra))
  }

  const tasks: Promise<void>[] = []
  const errorMock = t.mock.method(console, 'error', () => {})
  const brokenDb = {
    ...DB,
    prepare() {
      throw new Error('D1 transient failure')
    },
  } as unknown as D1Database
  const res = await onRequest({
    request: request('auth/request', {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.9' },
      body: JSON.stringify({ email: 'reader@example.test' }),
    }),
    env: {
      DB: brokenDb,
      AUTH_MODE: 'magic-link',
      SITE_URL: base,
      SITE_ACCESS: 'invite-only',
      EMAIL_FROM: 'login@example.test',
      EMAIL_API_TOKEN: 'fictional-token',
      CLOUDFLARE_ACCOUNT_ID: 'fictional-account',
    },
    waitUntil: (p) => tasks.push(p),
  })
  assert.equal(res.status, 200)
  await assert.doesNotReject(() => Promise.all(tasks))
  assert.ok(errorMock.mock.callCount() >= 1)
})
