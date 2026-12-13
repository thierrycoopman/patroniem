import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import type { Tree } from '../src/model.ts'
import { createLocalHandler } from './local.ts'
import { demo } from './demo.ts'

test('local preview uses disposable storage, rejects proxy access and invalidates a logged-out session', async () => {
  const cwd = process.cwd()
  mkdirSync('.local', { recursive: true })
  const sandbox = mkdtempSync(resolve('.local/wave-one-local-test-'))
  process.chdir(sandbox)
  const testMode = process.env.PATRONIEM_TEST
  process.env.PATRONIEM_TEST = '1'
  try {
    const handler = await createLocalHandler()
    const server = createServer(handler)
    server.listen(0, '127.0.0.1')
    try {
      await once(server, 'listening')
      const address = server.address()
      if (!address || typeof address === 'string') throw new Error('Missing local address')
      const origin = 'http://127.0.0.1:' + address.port
      const request = (path: string, init?: RequestInit) => fetch(origin + path, init)
      const forwarded = await request('/api/tree', { headers: { 'X-Forwarded-For': '127.0.0.1' } })
      assert.equal(forwarded.status, 403)
      assert.equal((await request('/api/session', { method: 'POST' })).status, 403)
      const login = await request('/api/session', { method: 'POST', headers: { Origin: origin } })
      assert.equal(login.status, 200)
      const setCookie = login.headers.get('Set-Cookie')!
      assert.match(setCookie, /HttpOnly; SameSite=Strict; Path=\//)
      const cookie = setCookie.split(';')[0]
      const signedIn = { Origin: origin, Cookie: cookie }
      const invalid = await request('/api/tree', { method: 'PATCH' })
      assert.equal(invalid.status, 405)
      assert.equal(invalid.headers.get('Allow'), 'GET, HEAD')
      const head = await request('/api/tree', { method: 'HEAD' })
      assert.equal(head.status, 200)
      assert.equal(await head.text(), '')

      const pdf = '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n'
      const upload = await request('/api/media/', { method: 'POST', body: pdf, headers: signedIn })
      assert.equal(upload.status, 200)
      const { id } = await upload.json()
      const keyPath = '/api/media/' + id
      assert.equal((await request(keyPath)).status, 404)
      assert.equal(await (await request(keyPath, { headers: signedIn })).text(), pdf)
      assert.equal(existsSync('.local'), false)

      const state = (await (await request('/api/admin', { headers: signedIn })).json()) as {
        draft: Tree
        revision: number
      }
      state.draft.sources[0].files = [{ view: id, caption: '' }]
      const write = (path: string, body: unknown) =>
        request(path, {
          method: 'POST',
          body: JSON.stringify(body),
          headers: { ...signedIn, 'Content-Type': 'application/json' },
        })
      assert.equal(
        (await write('/api/save', { tree: state.draft, revision: state.revision, label: 'Voorbeeld' }))
          .status,
        200,
      )
      assert.equal((await write('/api/publish', { revision: state.revision + 1 })).status, 200)
      const publicFile = await request(keyPath)
      assert.equal(publicFile.status, 200)
      assert.equal(await publicFile.text(), pdf)
      state.draft.sources[0].withdrawn = true
      assert.equal(
        (await write('/api/save', { tree: state.draft, revision: state.revision + 2, label: 'Afgeschermd' }))
          .status,
        200,
      )
      assert.equal((await request(keyPath)).status, 404)

      const logout = await request('/api/session', { method: 'DELETE', headers: signedIn })
      assert.match(logout.headers.get('Set-Cookie')!, /HttpOnly; SameSite=Strict; Path=\/; Max-Age=0$/)
      assert.equal((await logout.json()).authenticated, false)
      assert.equal((await request('/api/admin', { headers: signedIn })).status, 401)
    } finally {
      await new Promise<void>((done) => server.close(() => done()))
      handler.close()
    }
  } finally {
    if (testMode === undefined) delete process.env.PATRONIEM_TEST
    else process.env.PATRONIEM_TEST = testMode
    process.chdir(cwd)
    rmSync(sandbox, { recursive: true })
  }
})

test('local SQLite upgrades preserve legacy takedowns through a save from a previously opened editor', async () => {
  const cwd = process.cwd()
  mkdirSync('.local', { recursive: true })
  const sandbox = mkdtempSync(resolve('.local/wave-one-local-test-'))
  process.chdir(sandbox)
  const testMode = process.env.PATRONIEM_TEST
  delete process.env.PATRONIEM_TEST
  try {
    mkdirSync('.local/media', { recursive: true })
    const key = 'a'.repeat(64) + '.pdf'
    writeFileSync('.local/media/' + key, '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n')
    const live = demo()
    live.sources[0].files = [{ view: key, caption: '' }]
    const draft = structuredClone(live)
    draft.sources[0].approved = false
    draft.stories[0].approved = false
    const db = new DatabaseSync('.local/preview.sqlite')
    db.exec(readFileSync(resolve(cwd, 'migrations/0001_initial.sql'), 'utf8'))
    const insert = db.prepare('INSERT INTO versions (id,live,label,date,data) VALUES (?,1,?,?,?)')
    insert.run(1, 'Voorbeeld', '', JSON.stringify(live))
    insert.run(2, 'Oud concept', '', JSON.stringify(draft))
    db.close()

    const handler = await createLocalHandler()
    const server = createServer(handler)
    server.listen(0, '127.0.0.1')
    try {
      await once(server, 'listening')
      const address = server.address()
      if (!address || typeof address === 'string') throw new Error('Missing local address')
      const origin = 'http://127.0.0.1:' + address.port
      const request = (path: string, init?: RequestInit) => fetch(origin + path, init)
      const mediaPath = '/api/media/' + key
      assert.equal((await request(mediaPath)).status, 404)
      const tree = (await (await request('/api/tree')).json()) as Tree
      assert.ok(!tree.sources.some(({ id }) => id === live.sources[0].id))
      assert.ok(!tree.stories.some(({ id }) => id === live.stories[0].id))

      const login = await request('/api/session', { method: 'POST', headers: { Origin: origin } })
      const cookie = login.headers.get('Set-Cookie')!.split(';')[0]
      await login.body?.cancel()
      const headers = { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }
      const state = await (await request('/api/admin', { headers })).json()
      assert.equal(state.draft.sources[0].withdrawn, true)
      assert.equal(state.draft.stories[0].withdrawn, true)

      // An already-open editor sends its older snapshot with the same revision number.
      draft.sources[1].approved = false
      const saved = await request('/api/save', {
        method: 'POST',
        headers,
        body: JSON.stringify({ revision: 2, label: 'Nieuw concept', tree: draft }),
      })
      assert.equal(saved.status, 200)
      const current = await saved.json()
      assert.equal(current.draft.sources[0].withdrawn, true)
      assert.equal(current.draft.stories[0].withdrawn, true)
      assert.equal(current.draft.sources[1].withdrawn, undefined)
      assert.equal((await request(mediaPath)).status, 404)
      const updated = (await (await request('/api/tree')).json()) as Tree
      assert.ok(updated.sources.some(({ id }) => id === live.sources[1].id))
    } finally {
      await new Promise<void>((done) => server.close(() => done()))
      handler.close()
    }
  } finally {
    if (testMode === undefined) delete process.env.PATRONIEM_TEST
    else process.env.PATRONIEM_TEST = testMode
    process.chdir(cwd)
    rmSync(sandbox, { recursive: true })
  }
})
