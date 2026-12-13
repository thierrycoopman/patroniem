import test from 'node:test'
import assert from 'node:assert/strict'
import { demo } from '../../server/demo.ts'
import { project } from '../../server/publication.ts'
import { calendarYear, indexTree } from './graph.ts'
import { familyTime, participants, relatedSources } from './discoveries.ts'

test('only unqualified dates establish life intervals', () => {
  for (const date of ['1874', '14 maart 1874', 'MAR 1874', '1874-03-14', '1874-03'])
    assert.equal(calendarYear(date), 1874)
  for (const date of [
    '',
    'ca. 1874',
    'rond 1874',
    'tussen 1874 en 1878',
    'BEF 1874',
    'na 1874',
    'geschat 1874',
    'van 1874 tot 1875',
    '31 april 1874',
    '1874-02-29',
    '1874?',
  ])
    assert.equal(calendarYear(date), undefined)
  const tree = demo()
  tree.people.find((p) => p.id === 'anna')!.birth = 'rond 1845'
  const graph = indexTree(project(tree))
  const marie = graph.people.get('marie')!
  const anna = graph.people.get('anna')!
  assert.equal(familyTime(graph, anna), undefined)
  const row = familyTime(graph, marie)!.rows.find((r) => r.person === anna)!
  assert.equal(row.span, undefined)
  assert.equal(row.person.birth, 'rond 1845')
})

test('event choices keep separate references in the same year and count each participant only once', () => {
  const tree = demo()
  tree.people[0].events.push({ type: 'Verhuis', date: '1898', place: 'Oefenwijk' })
  tree.sources[0].participants.push(
    { personId: 'marie', role: 'Bruid' },
    { personId: 'marie', role: 'Ondertekenaar' },
  )
  const graph = indexTree(project(tree))
  const marie = graph.people.get('marie')!
  const time = familyTime(graph, marie)!
  assert.deepEqual(
    time.moments.map((m) => [m.year, m.index]),
    [
      [1898, 0],
      [1898, 2],
      [1910, 1],
    ],
  )
  assert.equal(time.rows.filter((r) => r.person === marie).length, 1)
  assert.ok(time.rows.some((r) => r.person.id === 'leo'))
  const act = graph.sources.get('huwelijk')!
  assert.deepEqual([...participants(graph, act).get(marie)!], ['Bruid', 'Ondertekenaar'])
  assert.deepEqual(
    relatedSources(graph, act).map((s) => s.id),
    ['gezin'],
  )
})

test('a same-name participant or a register cited on an event is insufficient for a shared role', () => {
  const tree = demo()
  tree.sources[1].participants = [{ personId: 'marie2', role: 'Moeder' }]
  const graph = indexTree(project(tree))
  assert.equal(graph.sourcesOf(graph.people.get('marie')!).length, 2)
  assert.deepEqual(relatedSources(graph, graph.sources.get('huwelijk')!), [])
})

for (const change of [
  { status: 'living' },
  { status: 'unknown' },
  { withdrawn: true },
  { private: true },
] as const) {
  test(
    'an excluded witness and linked evidence vanish from all discoveries ' + JSON.stringify(change),
    () => {
      const tree = demo()
      const draft = structuredClone(tree)
      Object.assign(
        draft.people.find((p) => p.id === 'karel')!,
        change,
      )
      Object.assign(
        draft.people.find((p) => p.id === 'albert')!,
        change,
      )
      const graph = indexTree(project(tree, draft))
      const time = familyTime(graph, graph.people.get('marie')!)!
      assert.ok(!time.rows.some((r) => ['karel', 'albert', 'leo'].includes(r.person.id)))
      assert.deepEqual(
        time.moments.map((m) => m.source?.id),
        ['gezin'],
      )
      assert.deepEqual(relatedSources(graph, graph.sources.get('gezin')!), [])
      assert.equal(
        graph.pathBetween(
          graph.people.get('marie')!,
          tree.people.find((p) => p.id === 'karel')!,
          8,
        ).length,
        0,
      )
      assert.equal(participants(graph, tree.sources[0]).size, 0)
    },
  )
}

test('withdrawn sources and the separate private graph cannot supply visitor discoveries', () => {
  const tree = demo()
  tree.sources[0].withdrawn = true
  const graph = indexTree(tree)
  assert.deepEqual(
    familyTime(graph, graph.people.get('marie')!)!.moments.map((m) => m.source?.id),
    ['gezin'],
  )
  assert.deepEqual(relatedSources(graph, tree.sources[1]), [])
  const offline = indexTree(tree, 'private-workspace')
  assert.equal(familyTime(offline, tree.people[0]), undefined)
  assert.equal(participants(offline, tree.sources[1]).size, 0)
})
