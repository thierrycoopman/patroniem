import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demo } from '../../server/demo.ts'
import { effectiveCollectionId } from './collections.ts'
import { isCalendarDate } from './format.ts'
import { sha256Hex } from './hash.ts'
import { safeImageUrl, safeMediaKey } from './urls.ts'
import {
  ancestryCycle,
  readConfiguration,
  validateArticleMeta,
  validateImportProfile,
  validateTree,
  ValidationError,
} from './validate.ts'

test('validate a complete fictional draft and imported person references', () => {
  const tree = demo()
  tree.people.push({ ...tree.people[0], id: '@I1@', events: [] })
  tree.site.branches![0].root = '@I1@'
  tree.stories[0].withdrawn = true
  assert.doesNotThrow(() => validateTree(tree))
})

test('accept compact import history alongside a complete matching baseline', () => {
  const tree = demo()
  const historical = { name: 'Voorbeeldarchief', digest: 'a'.repeat(64) }
  const baseline = { ...historical, digest: 'b'.repeat(64), people: tree.people, matches: { I1: 'marie' } }
  assert.doesNotThrow(() => validateTree({ ...tree, imports: [historical, baseline] }))
  assert.throws(
    () => validateTree({ ...tree, imports: [{ ...historical, matches: { I1: 'marie' } }] }),
    ValidationError,
  )
})

test('reject untrusted draft shapes and unsafe attachment URLs', () => {
  assert.throws(() => validateTree({ ...demo(), people: [null] }), ValidationError)
  const tree = demo()
  tree.people[0].photo = 'https://example.test/portrait.png'
  assert.throws(() => validateTree(tree), ValidationError)
  assert.throws(() => validateTree(JSON.parse('{"extra":{"constructor":{"prototype":{}}}}')), /sleutel/)
  assert.throws(() => readConfiguration('title: Voorbeeld\n__proto__: {}', 'article'), /sleutel/)
})

test('reject dangling references, duplicate IDs and page cycles', () => {
  const tree = demo()
  const page = tree.site.pages[0]
  page.blocks = [{ type: 'page', ref: 'ontbreekt' }]
  assert.throws(() => validateTree(tree), ValidationError)
  tree.site.pages.push({ id: 'ontbreekt', title: 'Tweede pagina', blocks: [{ type: 'page', ref: page.id }] })
  assert.throws(() => validateTree(tree), /zichzelf/)
  page.blocks = [{ type: 'text', ref: 'Een tekst' }]
  tree.people.push(tree.people[0])
  assert.throws(() => validateTree(tree), /unieke code/)
})

test('check deep ancestry chains without recursive calls', () => {
  const people = Array.from({ length: 20_000 }, (_, i) => ({
    id: 'person-' + i,
    parents: i === 0 ? [] : ['person-' + (i - 1)],
  }))
  assert.equal(ancestryCycle(people), false)
  people[0].parents = [people.at(-1)!.id]
  assert.equal(ancestryCycle(people), true)
})

test('enforce calendar and import semantics', () => {
  assert.equal(isCalendarDate('2000-02-29'), true)
  assert.equal(isCalendarDate('1900-02-29'), false)
  assert.equal(isCalendarDate('0000-01-01'), false)
  assert.doesNotThrow(() => validateArticleMeta({ title: 'Voorbeeld', date: '' }))
  assert.throws(() => validateArticleMeta({ title: 'Voorbeeld', date: '2024-04-31' }), ValidationError)
  const profile = {
    version: 1,
    name: 'Voorbeeld',
    dialect: '7.0',
    encoding: 'detect',
    matchHints: [],
    rules: [],
  }
  assert.doesNotThrow(() => validateImportProfile(profile))
  assert.throws(() => validateImportProfile({ ...profile, encoding: 'WINDOWS-1252' }), ValidationError)
  assert.throws(
    () =>
      validateImportProfile({
        ...profile,
        rules: [
          { path: 'INDI.OCCU', suggest: 'occupation' },
          { path: 'INDI.OCCU', when: 'text', suggest: 'witness' },
        ],
      }),
    /Twee regels/,
  )
  assert.throws(
    () =>
      validateImportProfile({
        ...profile,
        rules: [{ path: 'FAM._NAME', suggest: 'alternate-name' }],
      }),
    ValidationError,
  )
})

test('allow same-origin raster images and resolve collections from configured layouts', async () => {
  const key = 'a'.repeat(64) + '.jpg'
  assert.equal(safeMediaKey('/api/media/' + key), key)
  assert.equal(safeImageUrl('/api/media/' + key), '/api/media/' + key)
  assert.equal(safeImageUrl('/familie.webp'), '/familie.webp')
  assert.equal(safeImageUrl('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA')
  for (const value of [
    '//example.test/a.jpg',
    '/a/../a.jpg',
    '/a/%2e%2e/a.jpg',
    '/a.jpg\n',
    'javascript:void(0)',
    'data:image/svg+xml;base64,AAAA',
    'data:image/png;base64,===',
    '/api/media/' + key + '?v=2',
  ])
    assert.equal(safeImageUrl(value), undefined)
  const collections = [
    { id: 'documenten', title: 'Documenten', layout: 'list' },
    { id: 'fotos', title: 'Foto’s', layout: 'gallery' },
  ] as const
  assert.equal(effectiveCollectionId(demo().sources[0], collections), 'documenten')
  assert.equal(effectiveCollectionId(demo().sources[1], collections), 'fotos')
  assert.equal(effectiveCollectionId(demo().sources[0], []), undefined)
  assert.equal(
    await sha256Hex(new TextEncoder().encode('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )
})

test('align story validation with article schema, reject unknown keys, siteYaml drift and story placement cycles', () => {
  const emptyTitle = demo()
  emptyTitle.stories[0].title = '   '
  assert.throws(() => validateTree(emptyTitle), ValidationError)
  const badDate = demo()
  badDate.stories[0].date = 'mei 1910'
  assert.throws(() => validateTree(badDate), ValidationError)
  const duplicatePeople = demo()
  duplicatePeople.stories[0].people = ['marie', 'marie']
  assert.throws(() => validateTree(duplicatePeople), ValidationError)
  const extraKey = { ...demo(), unexpected: true }
  assert.throws(() => validateTree(extraKey), ValidationError)
  const drift = demo()
  drift.siteYaml = JSON.stringify({ ...drift.site, title: 'Anders' })
  assert.throws(() => validateTree(drift), ValidationError)
  const selfPlacement = demo()
  selfPlacement.stories[0].placements = [{ type: 'story', ref: selfPlacement.stories[0].id, after: 0 }]
  assert.throws(() => validateTree(selfPlacement), ValidationError)
  const cycle = demo()
  cycle.stories[0].placements = [{ type: 'story', ref: cycle.stories[1].id, after: 0 }]
  cycle.stories[1].placements = [{ type: 'story', ref: cycle.stories[0].id, after: 0 }]
  assert.throws(() => validateTree(cycle), ValidationError)
})
