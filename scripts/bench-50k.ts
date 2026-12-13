import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { demo } from '../server/demo.ts'
import { indexTree, searchText } from '../src/family/graph.ts'
import { readTree } from '../src/workshop/bridge.ts'
import { parse } from '../src/workshop/index.ts'

const peopleCount = 50_000
const familyCount = Math.floor(peopleCount / 2)
const limits = {
  parseMs: 8_000,
  indexMs: 5_000,
  pathMedianMs: 15,
  searchMedianMs: 75,
  peakRssMiB: 768,
}

function fictionalGedcom() {
  const lines = ['0 HEAD', '1 GEDC', '2 VERS 7.0', '1 SOUR Patroniem']
  for (let id = 1; id <= peopleCount; id++) {
    lines.push(
      '0 @I' + id + '@ INDI',
      '1 NAME Oefenpersoon /Familie' + id + '/',
      '1 BIRT',
      '2 DATE 19 MAR 1883',
      '2 PLAC Oefenwijk',
      '1 DEAT',
      '2 DATE 1942',
    )
    if (id > 1) lines.push('1 FAMC @F' + Math.floor(id / 2) + '@')
    if (id <= familyCount) lines.push('1 FAMS @F' + id + '@')
  }
  for (let family = 1; family <= familyCount; family++) {
    lines.push('0 @F' + family + '@ FAM', '1 HUSB @I' + family + '@', '1 CHIL @I' + family * 2 + '@')
    if (family * 2 + 1 <= peopleCount) lines.push('1 CHIL @I' + (family * 2 + 1) + '@')
  }
  lines.push('0 TRLR')
  return lines.join('\n') + '\n'
}

function measure<Result>(operation: () => Result) {
  const start = performance.now()
  const result = operation()
  return { result, duration: performance.now() - start }
}

function median(runs: number, operation: () => void) {
  operation()
  const samples = Array.from({ length: runs }, () => measure(operation).duration).sort((a, b) => a - b)
  return samples[Math.floor(samples.length / 2)]
}

const input = fictionalGedcom()
const { result: dataset, duration: parseMs } = measure(() => parse(input))
assert.equal(dataset.blocked, false)
assert.equal(dataset.issueCount, 0)
assert.equal(dataset.people.length, peopleCount)
assert.equal(dataset.families.length, familyCount)
const { result: converted, duration: bridgeMs } = measure(() => readTree(dataset))
assert.ok(converted.people.every(({ status }) => status === 'deceased'))

const { result: graph, duration: indexMs } = measure(() =>
  indexTree({
    people: converted.people.map((person) => ({ ...person, private: false })),
    sources: converted.sources,
    stories: [],
    site: demo().site,
  }),
)
assert.equal(graph.searchIndex.size, peopleCount)

// Individuals at opposite sides of generation eight share the person at the root.
const start = graph.people.get('I256')!
const end = graph.people.get('I511')!
assert.equal(graph.pathBetween(start, end, 15).length, 0)
const pathMedianMs = median(15, () => {
  const path = graph.pathBetween(start, end, 16)
  assert.equal(path.length, 17)
  assert.equal(path[0], start)
  assert.equal(path[8].id, 'I1')
  assert.equal(path.at(-1), end)
})

const words = searchText('Familie50000 Oefenwijk').split(' ')
const searchMedianMs = median(15, () => {
  const ids = []
  for (const { person, text } of graph.searchIndex.values()) {
    if (words.every((word) => text.includes(word))) ids.push(person.id)
  }
  assert.deepEqual(ids, ['I50000'])
})

const peakRssMiB = process.resourceUsage().maxRSS / 1024
const values = { parseMs, indexMs, pathMedianMs, searchMedianMs, peakRssMiB }
console.log(
  JSON.stringify(
    {
      people: peopleCount,
      families: familyCount,
      inputBytes: Buffer.byteLength(input),
      bridgeMs: Number(bridgeMs.toFixed(2)),
      metrics: Object.fromEntries(
        Object.entries(values).map(([name, value]) => [name, Number(value.toFixed(2))]),
      ),
      limits,
    },
    null,
    2,
  ),
)
for (const name of Object.keys(limits) as Array<keyof typeof limits>) {
  assert.ok(values[name] <= limits[name], name + ' exceeded its budget: ' + values[name].toFixed(2))
}
