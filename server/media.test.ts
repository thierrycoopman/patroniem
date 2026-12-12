import test from 'node:test'
import assert from 'node:assert/strict'
import { demo } from './demo.ts'
import { media, type MediaStore } from './media.ts'
import { project } from './publication.ts'
import type { Store } from './api.ts'

test('private originals, unpublished assets, blocked references and withdrawn scans stay hidden', async () => {
  const tree = demo()
  const view = 'a'.repeat(64) + '.webp'
  const original = 'b'.repeat(64) + '.jpg'
  const source = tree.sources[0]
  source.files = [{ view, original, caption: 'test' }]
  tree.site.highlights = [
    { type: 'source', ref: source.id },
    { type: 'person', ref: 'privaat' },
  ]
  tree.stories[0].relatedSources = [source.id]
  const current = structuredClone(tree)
  const store: Store = {
    read: async (id) => ({ id: id ?? 2, live: 1, label: '', date: '', data: id === 1 ? tree : current }),
    history: async () => [],
    insert: async () => false,
  }
  const storage: MediaStore = { get: async () => new Uint8Array([0]), put: async () => {} }
  const get = (id: string, auth = false) =>
    media(new Request('https://example.org/api/media/' + id), store, auth, storage)
  assert.equal((await get(original)).status, 404)
  assert.equal((await get(original, true)).status, 200)
  assert.equal((await get(view)).status, 200)
  assert.equal(project(tree, current).site.highlights?.length, 1)
  assert(!JSON.stringify(project(tree, current)).includes(original))
  current.sources[0].files = []
  assert.equal((await get(view)).status, 404)
  current.sources[0].files = source.files
  current.sources[0].participants.push({ personId: 'privaat', role: 'getuige' })
  assert.equal((await get(view)).status, 404)
  assert.equal(project(tree, current).site.highlights?.length, 0)
  assert(!JSON.stringify(project(tree, current)).includes(view))
  current.sources[0].participants = []
  current.sources[0].approved = false
  assert.equal((await get(view)).status, 404)
  const post = (auth: boolean, body: string) =>
    media(new Request('https://example.org/api/media/', { method: 'POST', body }), store, auth, storage)
  assert.equal((await post(false, '%PDF-test')).status, 401)
  assert.equal((await post(true, '<html>')).status, 415)
  assert.equal((await post(true, '%PDF-test')).status, 200)
})
