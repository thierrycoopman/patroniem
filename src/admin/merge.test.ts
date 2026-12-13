import assert from 'node:assert/strict'
import test from 'node:test'
import { demo } from '../../server/demo.ts'
import type { Person } from '../model.ts'
import { validateTree } from '../shared/validate.ts'
import { merge, prepare } from './merge.ts'

const digest = '2'.repeat(64)

test('living precedence and semantic event deduplication survive a repeat merge', () => {
  const tree = demo()
  const existing = tree.people[0]
  existing.status = 'living'
  existing.death = ''
  existing.events = [{ type: 'Huwelijk', date: '1898', place: 'Lokeren' }]
  tree.imports = [
    { name: 'Fictieve onderzoeker', digest: '0'.repeat(64), people: [], matches: {} },
    { name: 'Andere reeks', digest: '1'.repeat(64), people: [], matches: {} },
  ]
  const imported: Person = {
    ...existing,
    id: 'GED1',
    status: 'deceased',
    death: '1941',
    deathPlace: 'Gent',
    parents: [],
    partners: [],
    events: [{ type: ' huwelijk ', date: '1898 ', place: 'LOKEREN' }],
  }
  const batch = prepare(tree, { people: [imported], sources: [] }, digest, tree.imports[0].name)
  const result = merge(
    tree,
    batch,
    new Map([[imported.id, { id: existing.id, take: ['death', 'deathPlace'] }]]),
  )
  const person = result.people.find(({ id }) => id === existing.id)!
  assert.equal(person.status, 'living')
  assert.equal(person.death, '')
  assert.equal(person.deathPlace, '')
  assert.equal(person.events.length, 1)
  assert.deepEqual(result.imports?.[0], { name: tree.imports[0].name, digest: tree.imports[0].digest })
  assert.ok(result.imports?.[1].people)
  assert.ok(result.imports?.[2].people)
  validateTree(result)
})

test('a mapping cannot reuse another target or introduce a partner that is also a parent', () => {
  const tree = demo()
  const first: Person = { ...tree.people[0], id: 'GED1', parents: ['GED2'], partners: ['GED2'] }
  const second: Person = { ...tree.people[1], id: 'GED2', parents: [], partners: [] }
  const batch = prepare(tree, { people: [first, second], sources: [] }, digest, 'Voorbeeld')
  assert.throws(
    () =>
      merge(
        tree,
        batch,
        new Map([
          [first.id, { id: tree.people[0].id, take: [] }],
          [second.id, { id: tree.people[0].id, take: [] }],
        ]),
      ),
    /hetzelfde profiel/,
  )
  assert.throws(
    () =>
      merge(
        tree,
        batch,
        new Map([
          [first.id, { id: tree.people[0].id, take: [] }],
          [second.id, { id: tree.people[1].id, take: [] }],
        ]),
      ),
    /partner en ouder/,
  )
})
