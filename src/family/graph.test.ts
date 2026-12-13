import assert from 'node:assert/strict'
import test from 'node:test'
import { demo } from '../../server/demo.ts'
import type { Person, Source, Tree } from '../model.ts'
import { ancestors, indexTree, lifespan, relation, timelineOrder, year } from './graph.ts'

function person(id: string, attributes: Partial<Person> = {}): Person {
  return {
    id,
    first: 'Fictieve',
    last: id,
    sex: 'U',
    birth: '',
    death: '',
    birthPlace: '',
    deathPlace: '',
    parents: [],
    partners: [],
    status: 'deceased',
    private: false,
    events: [],
    ...attributes,
  }
}

function tree(people: Person[], sources: Source[] = []): Tree {
  return { people, sources, stories: [], site: demo().site }
}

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

test('one-sided partner records index several marriages without merging their households', () => {
  const subject = person('subject', { partners: ['second-spouse', 'first-spouse', 'second-spouse'] })
  const first = person('first-spouse')
  const second = person('second-spouse')
  const children = [
    person('without-partner', { parents: [subject.id] }),
    person('with-first', { parents: [subject.id, first.id] }),
    person('with-second', { parents: [second.id, subject.id] }),
  ]
  const graph = indexTree(tree([subject, first, second, ...children]))
  assert.deepEqual(graph.partnersOf(subject), [second, first])
  assert.deepEqual(graph.partnersOf(second), [subject])
  assert.deepEqual(graph.households(subject), [
    { adults: [second], children: [children[2]] },
    { adults: [first], children: [children[1]] },
    { adults: [], children: [children[0]] },
  ])
})

test('children sort by year, month and day with undated siblings last in input order', () => {
  const parent = person('parent')
  const children = [
    person('unknown-first'),
    person('december', { birth: '18 DEC 1883' }),
    person('march-later', { birth: '1883-03-19' }),
    person('unknown-second', { birth: '(datum onbekend)' }),
    person('decade-earlier', { birth: '189 bij 1873' }),
    person('march-earlier', { birth: '2 maart 1883' }),
    person('february', { birth: '16-02-1883' }),
  ]
  for (const child of children) child.parents = [parent.id]
  const graph = indexTree(tree([parent, ...children]))
  assert.deepEqual(
    graph.childrenOf(parent).map(({ id }) => id),
    [
      'decade-earlier',
      'february',
      'march-earlier',
      'march-later',
      'december',
      'unknown-first',
      'unknown-second',
    ],
  )
  assert.deepEqual(graph.siblingsOf(children[0]), graph.childrenOf(parent).slice(0, -2).concat(children[3]))
})

test('historical years, qualified lifespans and unknown family roles have stable fallbacks', () => {
  assert.equal(year('tussen 999 en 1204'), '1204')
  assert.equal(year('999'), '999')
  assert.equal(year('I1204 is een code'), undefined)
  assert.equal(lifespan(person('one', { birth: 'CA. 1204', death: 'vóór 1283' })), 'ca. 1204 – vóór 1283')
  assert.equal(lifespan(person('two', { birth: 'causa 1204', death: 'betrouwbaar 1283' })), '1204 – 1283')
  const unknown = person('unknown', { sex: 'X' as Person['sex'] })
  const child = person('child', { parents: [unknown.id] })
  assert.equal(relation(child, unknown), 'Ouder')
  assert.equal(relation(unknown, { ...child, sex: unknown.sex }), 'Kind')
})

test('an undated synthetic birth opens the timeline and an undated synthetic death closes it', () => {
  const events = [
    { index: -2, event: { date: '' } },
    { index: 0, event: { date: '1880-06-02' } },
    { index: 1, event: { date: '' } },
    { index: 2, event: { date: '1 juni 1880' } },
    { index: -1, event: { date: '' } },
  ]
  assert.deepEqual(
    events.toSorted(timelineOrder).map(({ index }) => index),
    [-1, 2, 0, 1, -2],
  )
  events[0].event.date = '1901'
  assert.deepEqual(
    events.toSorted(timelineOrder).map(({ index }) => index),
    [-1, 2, 0, -2, 1],
  )
})

test('Ahnentafel stops before repeating a person in two- and three-person ancestry cycles', () => {
  for (const count of [2, 3]) {
    const people = Array.from({ length: count }, (_, i) =>
      person(String(i), { sex: 'M', parents: [String((i + 1) % count)] }),
    )
    const { rows } = ancestors(indexTree(tree(people)), people[0], 60)
    assert.deepEqual(
      rows.map(({ person, number }) => [person.id, number]),
      people.map((p, i) => [p.id, 2 ** i]),
    )
  }
})

test('pedigree collapse uses the lowest position and limits expansion to its first occurrence', () => {
  const subject = person('subject', { parents: ['mother', 'father'] })
  const father = person('father', { sex: 'M', parents: ['common'] })
  const mother = person('mother', { sex: 'F', parents: ['mother-of-mother'] })
  const grandmother = person('mother-of-mother', { sex: 'F', parents: ['common'] })
  const common = person('common', { sex: 'M', parents: ['older'] })
  const older = person('older', { sex: 'M' })
  const graph = indexTree(tree([subject, father, mother, grandmother, common, older]))
  const { rows } = ancestors(graph, subject, 60)
  assert.deepEqual(
    rows.map(({ number, person, repeated }) => [number, person.id, repeated]),
    [
      [1, subject.id, undefined],
      [2, father.id, undefined],
      [3, mother.id, undefined],
      [4, common.id, undefined],
      [7, grandmother.id, undefined],
      [8, older.id, undefined],
      [14, common.id, 4],
    ],
  )
})

test('same-sex and unspecified parents remain linked without ambiguous Ahnentafel numbering', () => {
  const father = person('first-father', { sex: 'M' })
  const otherFather = person('second-father', { sex: 'M' })
  const mother = person('mother', { sex: 'F' })
  const unknown = person('unspecified')
  const subject = person('subject', { parents: [unknown.id, father.id, mother.id, otherFather.id] })
  const graph = indexTree(tree([subject, father, otherFather, mother, unknown]))
  const { rows, hasUnnumbered } = ancestors(graph, subject, 3)
  assert.equal(hasUnnumbered, true)
  assert.deepEqual(graph.parentsOf(subject), [unknown, father, mother, otherFather])
  assert.deepEqual(
    rows.map(({ number, person }) => [number, person.id]),
    [
      [1, subject.id],
      [3, mother.id],
    ],
  )
})

test('60 requested generations stop at the largest safe Ahnentafel position', () => {
  const ancestorsByGeneration = Array.from({ length: 60 }, (_, i) =>
    person(String(i), { sex: 'F', parents: i === 59 ? [] : [String(i + 1)] }),
  )
  const graph = indexTree(tree(ancestorsByGeneration))
  const { rows } = ancestors(graph, ancestorsByGeneration[0], 60)
  assert.equal(rows.length, 53)
  assert.equal(rows.at(-1)?.number, Number.MAX_SAFE_INTEGER)
})

test('bidirectional traversal honors the requested distance and returns a canonical self path', () => {
  const start = person('start', { partners: ['long-a', 'short-a'] })
  const target = person('target')
  const short = person('short-a', { parents: [target.id] })
  const long = [
    person('long-a', { partners: ['long-b'] }),
    person('long-b', { partners: ['long-c'] }),
    person('long-c', { partners: [target.id] }),
  ]
  const disconnected = person('disconnected')
  const graph = indexTree(tree([start, target, short, ...long, disconnected]))
  assert.deepEqual(graph.pathBetween(start, { ...start }, 0), [start])
  assert.deepEqual(graph.pathBetween(start, target, 1), [])
  assert.deepEqual(graph.pathBetween(start, target, 2), [start, short, target])
  assert.deepEqual(graph.pathBetween(target, start, 8), [target, short, start])
  assert.deepEqual(graph.pathBetween(start, disconnected, 16), [])
  const absent = person('absent')
  assert.deepEqual(graph.pathBetween(absent, absent, 16), [])
  assert.deepEqual(graph.pathBetween(absent, target, 16), [])
})

test('public search and evidence exclude living, unknown and withdrawn links', () => {
  const subject = person('subject', {
    first: 'Élodie',
    last: 'Voorbeeld',
    aliases: ['Lódie'],
    occupation: 'Schoenmaker',
    birth: 'ca. 1840',
    death: '1880',
    birthPlace: 'Zéle',
    parents: ['living', 'uncertain', 'withdrawn'],
    partners: ['unknown partner'],
    events: [
      { type: 'Verhuis', place: 'Gént', date: '' },
      { type: 'Verhuis', place: 'Verborgen plaats', date: '', sourceId: 'private-event' },
    ],
  })
  const living = person('living', { status: 'living' })
  const unknown = person('uncertain', { status: 'unknown' })
  const withdrawn = person('withdrawn', { withdrawn: true, partners: ['other'] })
  const other = person('other')
  living.events.push({ type: 'Ongedateerd', date: '', place: '', sourceId: 'private-event' })
  const source = (id: string, linked: Person[], withdrawn = false): Source => ({
    id,
    title: 'Getuigenis',
    date: '',
    place: '',
    citation: '',
    text: '',
    participants: linked.map(({ id }) => ({ personId: id, role: 'Getuige' })),
    approved: true,
    withdrawn,
  })
  const sources = [
    source('public', [subject, other]),
    source('private-participant', [subject, unknown]),
    source('private-event', [subject]),
    source('withdrawn-source', [subject], true),
  ]
  const data = tree([subject, living, unknown, withdrawn, other], sources)
  const graph = indexTree(data)
  assert.deepEqual([...graph.people.keys()], [subject.id, other.id])
  assert.deepEqual([...graph.searchIndex.keys()], [subject.id, other.id])
  assert.deepEqual([...graph.sources.keys()], ['public'])
  assert.deepEqual(graph.sourcesOf(subject), [sources[0]])
  assert.deepEqual(graph.pathBetween(subject, other, 8), [])
  assert.deepEqual(ancestors(graph, withdrawn, 3), { rows: [], hasUnnumbered: false })
  const { name, text, places, relatives, birthYear, deathYear } = graph.searchIndex.get(subject.id)!
  assert.equal(name, 'elodie voorbeeld')
  assert.equal(places, 'zele gent')
  assert.match(text, /lodie schoenmaker/)
  assert.doesNotMatch(text, /verborgen|living|uncertain|withdrawn/)
  assert.deepEqual([relatives, birthYear, deathYear], ['', 1840, 1880])

  const privateGraph = indexTree(data, 'private-workspace')
  assert.equal(privateGraph.sources.size, sources.length)
  assert.deepEqual(privateGraph.pathBetween(subject, other, 2), [subject, withdrawn, other])
  assert.match(privateGraph.searchIndex.get(subject.id)!.text, /verborgen plaats/)
})

test('a 16-step path in a 50,000-person graph completes within 15 ms', (t) => {
  const people = Array.from({ length: 50_000 }, (_, i) =>
    person(String(i), {
      first: 'Fictieve persoon',
      birth: '1883-03-19',
      parents: i ? [String(Math.floor((i - 1) / 2))] : [],
    }),
  )
  const graph = indexTree(tree(people))
  assert.equal(graph.searchIndex.size, people.length)
  const first = people[255]
  const last = people[510]
  assert.deepEqual(graph.pathBetween(first, last, 15), [])
  const timings = Array.from({ length: 5 }, () => {
    const start = performance.now()
    const result = graph.pathBetween(first, last, 16)
    const duration = performance.now() - start
    assert.equal(result.length, 17)
    assert.equal(result[0], first)
    assert.equal(result.at(-1), last)
    assert.equal(result[8], people[0])
    return duration
  }).sort((a, b) => a - b)
  const median = timings[2]
  t.diagnostic('Median path lookup: ' + median.toFixed(2) + ' ms')
  assert.ok(median < 15, 'Median path lookup was ' + median.toFixed(2) + ' ms')
})
