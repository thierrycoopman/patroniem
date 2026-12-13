import assert from 'node:assert/strict'
import test from 'node:test'
import { demo } from './demo.ts'
import { project, publicMediaKeys } from './publication.ts'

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
test('branch navigation cannot disclose a restricted starting person or hidden membership', () => {
  const data = demo()
  const draft = demo()
  draft.people.find((p) => p.id === 'marie')!.private = true
  const view = project(data, draft)
  assert.equal(view.site.branches?.[0].root, undefined)
  assert.doesNotMatch(JSON.stringify(view), /"marie"|"privaat"/)
  assert.deepEqual(view.people[0].branches, ['west'])
})

test('evidence cited by a restricted person stays private even without a participant edge', () => {
  const formatEvent = (sourceId: string) => ({ type: 'Geboorte', date: '', place: '', sourceId })
  for (const location of ['draft', 'live']) {
    const live = demo()
    const draft = structuredClone(live)
    const source = live.sources[0]
    const key = 'a'.repeat(64) + '.jpg'
    source.files = [{ view: key, caption: '' }]
    draft.sources[0].files = source.files
    const affected = location === 'draft' ? draft : live
    affected.people.find(({ id }) => id === 'privaat')!.events.push(formatEvent(source.id))
    const result = project(live, draft)
    assert.equal(
      result.sources.some(({ id }) => id === source.id),
      false,
    )
    assert.equal(
      result.people.flatMap(({ events }) => events).some(({ sourceId }) => sourceId === source.id),
      false,
    )
    assert.equal(publicMediaKeys(result).has(key), false)
  }
})

test('draft approval is editorial and explicit withdrawal controls live visibility', () => {
  const live = demo()
  const draft = structuredClone(live)
  draft.sources[0].approved = false
  draft.stories[0].approved = false
  assert.ok(project(live, draft).sources.some(({ id }) => id === live.sources[0].id))
  assert.ok(project(live, draft).stories.some(({ id }) => id === live.stories[0].id))
  assert.ok(!project(draft).sources.some(({ id }) => id === live.sources[0].id))
  assert.ok(!project(draft).stories.some(({ id }) => id === live.stories[0].id))

  draft.sources[0].withdrawn = true
  draft.stories[0].withdrawn = true
  draft.people[0].withdrawn = true
  assert.ok(!project(live, draft).sources.some(({ id }) => id === live.sources[0].id))
  assert.ok(!project(live, draft).stories.some(({ id }) => id === live.stories[0].id))
  assert.ok(!project(live, draft).people.some(({ id }) => id === live.people[0].id))
})

test('only allowlisted nested fields and references enter the public snapshot', () => {
  const live = demo()
  const nonPublic = { internalReview: 'CANARY' }
  Object.assign(live.site, nonPublic)
  Object.assign(live.site.charts, nonPublic)
  Object.assign(live.site.branches![0], nonPublic)
  Object.assign(live.site.home[0], nonPublic)
  Object.assign(live.site.collections[0], nonPublic)
  Object.assign(live.site.pages[0], nonPublic)
  Object.assign(live.site.pages[0].blocks[0], nonPublic)
  Object.assign(live.sources[0], nonPublic)
  Object.assign(live.sources[0].participants[0], nonPublic)
  Object.assign(live.stories[0], nonPublic)
  Object.assign(live.people[0].events[0], nonPublic)
  const privatePerson = live.people.find(({ id }) => id === 'privaat')!
  privatePerson.branches = ['east']
  live.site.branches!.push({ id: 'east', title: 'Private branch', place: '' })
  live.site.pages.push(
    { id: 'restricted', title: 'Restricted page', blocks: [{ type: 'branch', ref: 'east' }] },
    { id: 'upstream', title: 'Restricted wrapper', blocks: [{ type: 'page', ref: 'restricted' }] },
  )
  live.site.navigation.push('page:restricted', 'page:upstream')
  live.site.highlights = [
    { type: 'page', ref: 'upstream' },
    { type: 'collection', ref: 'missing' },
  ]
  const result = project(live)
  assert.doesNotMatch(
    JSON.stringify(result),
    /CANARY|Private branch|Restricted page|Restricted wrapper|upstream/,
  )
  assert.deepEqual(result.site.highlights, [])
  assert.equal(result.site.pages.length, 1)
})

test('live media is the intersection of authorized references in both revisions', () => {
  const live = demo()
  const mediaKey = (letter: string, type = 'jpg') => letter.repeat(64) + '.' + type
  const portrait = mediaKey('a')
  const cover = mediaKey('b', 'png')
  const storyImage = mediaKey('c')
  const original = mediaKey('d')
  const document = mediaKey('e', 'pdf')
  live.people[0].photo = '/api/media/' + portrait
  live.sources[0].files = [
    { view: document, original: document, caption: '' },
    { view: cover, original, caption: '' },
  ]
  live.sources[0].image = '/api/media/' + cover
  live.stories[0].image = '/api/media/' + storyImage
  const draft = structuredClone(live)
  draft.sources[0].approved = false
  assert.equal(project(live, draft).sources[0].image, '/api/media/' + cover)
  assert.deepEqual(publicMediaKeys(project(live, draft)), new Set([portrait, cover, storyImage, document]))
  draft.sources[0].files = []
  draft.stories[0].image = '/api/media/' + mediaKey('f')
  draft.site.charts.showPortraits = false
  const projection = project(live, draft)
  assert.equal(projection.sources[0].image, undefined)
  assert.equal(projection.stories[0].image, undefined)
  assert.equal(projection.site.charts.showPortraits, false)
  assert.equal(publicMediaKeys(projection).size, 0)
})

test('removing the raster cover does not revive a legacy image on a live PDF source', () => {
  const live = demo()
  const raster = 'a'.repeat(64) + '.png'
  const pdf = 'b'.repeat(64) + '.pdf'
  live.sources[0].files = [
    { view: raster, caption: '' },
    { view: pdf, caption: '' },
  ]
  live.sources[0].image = '/legacy-illustration.webp'
  const draft = structuredClone(live)
  draft.sources[0].files = [{ view: pdf, caption: '' }]
  const publicView = project(live, draft)
  assert.equal(publicView.sources[0].image, undefined)
  assert.deepEqual(publicView.sources[0].files, [{ view: pdf, caption: '' }])
  assert.deepEqual(publicMediaKeys(publicView), new Set([pdf]))
})

test('article links, media and enlargement are projected through the current visibility of both targets', () => {
  const live = demo()
  live.stories.push({
    id: 'album',
    title: 'Album',
    people: [],
    approved: true,
    text: 'A',
    placements: [
      { after: 0, type: 'source', ref: 'gezin', detail: 'huwelijk' },
      { after: 1, type: 'story', ref: 'atelier' },
    ],
  })
  const placements = (current: typeof live) =>
    project(live, current).stories.find((s) => s.id === 'album')?.placements
  assert.equal(placements(live)?.length, 2)
  for (const status of ['living', 'unknown'] as const) {
    const current = structuredClone(live)
    current.people.find((p) => p.id === 'marie')!.status = status
    assert.deepEqual(placements(current), [])
  }
  for (const id of ['gezin', 'huwelijk']) {
    const current = structuredClone(live)
    current.sources.find((s) => s.id === id)!.withdrawn = true
    assert.deepEqual(placements(current), [{ after: 1, type: 'story', ref: 'atelier' }])
  }
  const current = structuredClone(live)
  current.stories.find((s) => s.id === 'atelier')!.withdrawn = true
  assert.deepEqual(placements(current), [{ after: 0, type: 'source', ref: 'gezin', detail: 'huwelijk' }])
})
