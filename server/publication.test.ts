import assert from 'node:assert/strict'
import test from 'node:test'
import { demo } from './demo.ts'
import { project } from './publication.ts'
import { api, type Revision, type Store } from './api.ts'

test('private people, family edges, associated evidence and import metadata stay outside the public tree', () => {
  const data = demo()
  data.importYaml = 'CANARY'
  data.sources[0].participants.push({ personId: 'privaat', role: 'CANARY' })
  data.stories[0].people.push('privaat')
  const result = project(data)
  assert.doesNotMatch(JSON.stringify(result), /Eliane|privaat|CANARY|huwelijk|"hoeve"/)
  assert.equal(result.people.length, data.people.length - 1)
})
test('unpublished restrictions apply immediately, including to a shared source and timeline', () => {
  const live = demo()
  const draft = demo()
  draft.people[0].private = true
  const view = JSON.stringify(project(live, draft))
  assert.doesNotMatch(view, /"marie"|huwelijk|Familiebijeenkomst|atelier/)
})
test('save, stale writes, publication and restoration preserve restrictions', async () => {
  const versions: Revision[] = [{ id: 1, label: 'start', date: '', data: demo(), live: 1 }]
  const store: Store = {
    read: async (id) => (id === undefined ? versions.at(-1) : versions.find((v) => v.id === id)),
    history: async () => [],
    insert: async (row) => {
      versions.push(row)
      return true
    },
  }
  const call = (action: string, data?: object, admin = true) =>
    api(
      new Request(
        'https://example.org/api/' + action,
        data
          ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
          : {},
      ),
      store,
      admin,
    )
  assert.equal((await call('admin', undefined, false)).status, 401)
  const tree = demo()
  tree.people[0].private = true
  tree.site.title = 'Nieuw'
  assert.equal((await call('save', { revision: 1, tree, label: 'Bewerkt' })).status, 200)
  assert.equal((await call('publish', { revision: 1 })).status, 409)
  assert.doesNotMatch(await (await call('tree')).text(), /"marie"|"Nieuw"/)
  assert.equal((await call('publish', { revision: 2 })).status, 200)
  assert.match(await (await call('tree')).text(), /"Nieuw"/)
  await call('restore', { revision: 3, id: 1 })
  assert.equal(versions.at(-1)?.data.people[0].private, true)
})

test('branch navigation cannot disclose a restricted starting person or hidden membership', () => {
  const data = demo()
  const draft = demo()
  draft.people.find((p) => p.id === 'marie')!.private = true
  const view = project(data, draft)
  assert.equal(view.site.branches?.[0].root, undefined)
  assert.doesNotMatch(JSON.stringify(view), /"marie"|"privaat"/)
  assert.deepEqual(view.people[0].branches, ['west'])
})
