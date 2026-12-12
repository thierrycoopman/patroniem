import assert from 'node:assert/strict'
import test from 'node:test'
import { demo } from '../../server/demo.ts'
import { ancestors, indexTree } from './graph.ts'

test('a protected family member cannot bridge two visible households', () => {
  const tree = demo()
  const graph = indexTree(tree)
  const marie = graph.people.get('marie')!
  const rose = graph.people.get('rose')!
  assert.equal(graph.people.has('privaat'), false)
  assert.deepEqual(
    graph.pathBetween(marie, rose, 4).map((p) => p.id),
    ['marie', 'anna', 'louis', 'karel', 'rose'],
  )
  assert.deepEqual(graph.pathBetween(marie, rose, 3), [])
  graph.people.get('anna')!.private = true
  const restricted = indexTree(tree)
  assert.deepEqual(restricted.pathBetween(marie, rose, 16), [])
  assert.deepEqual(
    restricted.parentsOf(marie).map((p) => p.id),
    ['gust'],
  )
})

test('co-parents stay grouped without implying a partnership or repeating children', () => {
  const tree = demo()
  const marie = tree.people.find((p) => p.id === 'marie')!
  const jozef = tree.people.find((p) => p.id === 'jozef')!
  marie.partners = []
  jozef.partners = []
  tree.people.find((p) => p.id === 'albert')!.parents.push('marie')
  const graph = indexTree(tree)
  assert.deepEqual(graph.partnersOf(marie), [])
  assert.deepEqual(
    graph.households(marie).map((group) => group.adults),
    [[jozef]],
  )
  assert.deepEqual(
    graph.childrenOf(marie).map((p) => p.id),
    ['albert', 'alice', 'rene'],
  )
})

test('Ahnentafel numbering follows parent roles even when the father is hidden', () => {
  const tree = demo()
  tree.people.find((p) => p.id === 'gust')!.private = true
  const graph = indexTree(tree)
  const { rows } = ancestors(graph, graph.people.get('marie')!, 3)
  assert.deepEqual(
    rows.map((row) => [row.number, row.person.id]),
    [
      [1, 'marie'],
      [3, 'anna'],
      [6, 'louis'],
      [7, 'leonie'],
    ],
  )
})
