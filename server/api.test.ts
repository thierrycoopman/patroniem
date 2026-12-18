import assert from 'node:assert/strict'
import test from 'node:test'
import { stringify } from 'yaml'
import { api, type Actor, type Revision, type Store } from './api.ts'
import { demo } from './demo.ts'
import { project, publicMediaKeys } from './publication.ts'

const admin: Actor = { email: 'admin@example.test', role: 'admin' }
const editor: Actor = { email: 'editor@example.test', role: 'editor' }

function fixture(data = demo()) {
  const revisions: Revision[] = [{ id: 1, live: 1, label: 'Voorbeeld', date: '', data }]
  const store: Store = {
    async read(id) {
      return id === undefined ? revisions.at(-1) : revisions.find((row) => row.id === id)
    },
    async history() {
      return revisions.map(({ id, label, date, actor }) => ({ id, label, date, actor }))
    },
    async insert(row) {
      if (row.id <= revisions.at(-1)!.id) return false
      revisions.push(row)
      return true
    },
    async isPublicMedia() {
      return false
    },
  }
  const call = (
    action: string,
    actor?: Actor,
    body?: unknown,
    method = body === undefined ? 'GET' : 'POST',
  ) =>
    api(
      new Request('https://example.test/api/' + action, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      }),
      store,
      actor,
    )
  return { call, revisions }
}

test('reject invalid revision, label, identifiers, trees and request methods before persisting drafts', async () => {
  const { call, revisions } = fixture()
  assert.equal((await call('admin')).status, 401)
  const incorrect = await call('tree', undefined, {}, 'POST')
  assert.equal(incorrect.status, 405)
  assert.equal(incorrect.headers.get('Allow'), 'GET, HEAD')
  assert.equal((await call('restore', admin, { revision: 1, id: -1 })).status, 400)
  assert.equal((await call('restore', admin, { revision: 1 })).status, 400)
  assert.equal((await call('restore', admin, { revision: 1, id: 9 })).status, 404)
  assert.equal((await call('save', admin, { revision: '1', tree: demo(), label: 'Test' })).status, 400)
  assert.equal((await call('save', admin, { revision: 1, tree: demo(), label: ' '.repeat(2) })).status, 400)
  assert.equal((await call('save', admin, { revision: 1, tree: demo(), label: 'X'.repeat(201) })).status, 400)
  const cycle = demo()
  cycle.people[0].parents = [cycle.people[0].id]
  assert.equal((await call('save', admin, { revision: 1, tree: cycle, label: 'Test' })).status, 400)
  assert.equal(revisions.length, 1)
})

test('editors prepare drafts, admins publish, and revisions retain actor attribution', async () => {
  const { call, revisions } = fixture()
  const edited = demo()
  edited.site.title = 'Nieuw'
  edited.stories[0].approved = false
  assert.equal((await call('save', editor, { revision: 1, tree: edited, label: ' Test ' })).status, 200)
  assert.equal(revisions.at(-1)?.label, 'Test')
  assert.equal(revisions.at(-1)?.actor, editor.email)
  assert.equal(await (await call('tree')).json().then((tree) => tree.site.title), 'Familie Lindendael')
  assert.equal((await call('publish', editor, { revision: 2 })).status, 403)
  assert.equal((await call('restore', editor, { revision: 2, id: 1 })).status, 403)
  assert.equal(
    (await call('import-backup', editor, { revision: 2, tree: edited, label: 'Reserve' })).status,
    403,
  )
  assert.equal((await call('publish', admin, { revision: 1 })).status, 409)
  assert.equal((await call('publish', admin, { revision: 2 })).status, 200)
  assert.equal(revisions.at(-1)?.actor, admin.email)
  assert.doesNotMatch(await (await call('tree')).text(), /editor@example\.test/)
  assert.match(await (await call('tree')).text(), /Nieuw/)
})

test('an editor cannot reverse a live privacy restriction from the draft', async () => {
  const { call } = fixture()
  const tree = demo()
  tree.people[0].withdrawn = true
  assert.equal((await call('save', editor, { revision: 1, tree, label: 'Afgeschermd' })).status, 200)
  const reveal = demo()
  assert.equal((await call('save', editor, { revision: 2, tree: reveal, label: 'Aangepast' })).status, 403)
  assert.doesNotMatch(await (await call('tree')).text(), /"id":"marie"/)
})

test('restore and imported backups preserve restrictions and reset draft approval', async () => {
  const live = demo()
  const { call, revisions } = fixture(live)
  const draft = structuredClone(live)
  const living = draft.people.find(({ id }) => id === 'marie')!
  living.status = 'living'
  draft.sources[1].withdrawn = true
  const deleted = draft.people.find(({ id }) => id === 'privaat')!
  draft.people = draft.people.filter(({ id }) => id !== deleted.id)
  assert.equal((await call('save', admin, { revision: 1, tree: draft, label: 'Afgeschermd' })).status, 200)
  assert.equal((await call('restore', admin, { revision: 2, id: 1 })).status, 200)
  assert.equal(
    (await call('import-backup', admin, { revision: 3, tree: live, label: 'Reserve' })).status,
    200,
  )
  for (const revision of revisions.slice(2)) {
    const byId = new Map(revision.data.people.map((person) => [person.id, person]))
    assert.equal(byId.get(living.id)?.private, true)
    assert.equal(byId.get(living.id)?.status, 'living')
    assert.equal(byId.get(deleted.id)?.private, true)
    assert.equal(byId.get(deleted.id)?.status, 'unknown')
    assert.ok(revision.data.sources.every(({ approved }) => !approved))
    assert.ok(revision.data.stories.every(({ approved }) => !approved))
    assert.equal(revision.data.sources[1].withdrawn, true)
    assert.equal(revision.live, 1)
    assert.equal(revision.actor, admin.email)
  }
  assert.doesNotMatch(await (await call('tree')).text(), /"id":"marie"|"id":"privaat"/)
})

test('restoring otherwise public records cannot expose revoked media references', async () => {
  const live = demo()
  const view = 'a'.repeat(64) + '.jpg'
  const portrait = 'b'.repeat(64) + '.png'
  const illustration = 'c'.repeat(64) + '.webp'
  live.sources[0].files = [{ view, caption: '' }]
  live.sources[0].image = '/api/media/' + view
  live.people[0].photo = '/api/media/' + portrait
  live.stories[0].image = '/api/media/' + illustration
  live.siteYaml = '# A fictional site\n' + stringify(live.site)
  const { call, revisions } = fixture(live)
  const draft = structuredClone(live)
  draft.sources[0].files = []
  delete draft.people[0].photo
  delete draft.stories[0].image
  draft.site.charts.showPortraits = false
  draft.siteYaml = '# A fictional site\n' + stringify(draft.site)
  assert.equal((await call('save', admin, { revision: 1, tree: draft, label: 'Afgeschermd' })).status, 200)
  assert.equal((await call('restore', admin, { revision: 2, id: 1 })).status, 200)
  const restored = revisions.at(-1)!.data
  assert.equal(restored.site.charts.showPortraits, false)
  assert.match(restored.siteYaml!, /# A fictional site/)
  assert.match(restored.siteYaml!, /showPortraits: false/)
  const publicView = project(live, restored)
  assert.ok(publicView.sources.some(({ id }) => id === live.sources[0].id))
  assert.ok(publicView.stories.some(({ id }) => id === live.stories[0].id))
  assert.equal(publicMediaKeys(publicView).size, 0)
})

test('restoring a multi-file or legacy source image clears revoked images even when files differ', async () => {
  const live = demo()
  const first = 'a'.repeat(64) + '.jpg'
  const second = 'd'.repeat(64) + '.jpg'
  live.sources[0].files = [
    { view: first, caption: '' },
    { view: second, caption: '' },
  ]
  live.sources[0].image = '/api/media/' + second
  live.sources[1].files = [{ view: first, caption: '' }]
  live.sources[1].image = '/legacy.webp'
  const { call, revisions } = fixture(live)
  const draft = structuredClone(live)
  draft.sources[0].files = []
  delete draft.sources[0].image
  draft.sources[1].files = []
  delete draft.sources[1].image
  assert.equal((await call('save', admin, { revision: 1, tree: draft, label: 'Afgeschermd' })).status, 200)
  assert.equal((await call('restore', admin, { revision: 2, id: 1 })).status, 200)
  const restored = revisions.at(-1)!.data
  assert.equal(restored.sources[0].image, undefined)
  assert.deepEqual(restored.sources[0].files, [])
  assert.equal(restored.sources[1].image, undefined)
  assert.deepEqual(restored.sources[1].files, [])
})
