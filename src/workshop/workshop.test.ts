import test from 'node:test'
import assert from 'node:assert/strict'
import { strToU8, zipSync } from 'fflate'
import {
  branch,
  candidates,
  combine,
  content,
  convert,
  decodeFile,
  extract,
  first,
  mergePeople,
  parse,
  repair,
  splitPerson,
  write,
} from './index.ts'
import { readTree } from './bridge.ts'
import { example } from './example.ts'

test('display data is private by default and family members share events', () => {
  const { people, sources } = readTree(example)
  assert.ok(people.every((person) => person.private))
  assert.ok(sources.every((source) => !source.approved))
  assert.equal(people[0].birth, '12 mei 1874')
  assert.deepEqual(people[0].parents, ['I2', 'I3'])
  assert.deepEqual(people[0].partners, ['I4'])
  assert.equal(people[0].events.at(-1)?.type, 'Huwelijk')
  assert.equal(people[3].events.at(-1)?.type, 'Huwelijk')
})

test('scoped extraction keeps supporting evidence and drops external pointers', () => {
  const tree = parse(example)
  const selected = branch(tree, '@I1@', 'ancestors', 2)
  assert.deepEqual([...selected], ['@I1@', '@I2@', '@I3@'])
  const result = parse(convert(extract(tree, selected)).text)
  assert.equal(result.people.length, 3)
  assert.equal(result.families.length, 1)
  assert.ok(result.byId.has('@S1@'))
  assert.ok(!result.byId.has('@I4@'))
  assert.deepEqual(result.issues, [])
})

test('file-local references never imply identity', () => {
  const tree = parse(example)
  const combined = combine(tree, tree)
  assert.equal(combined.people.length, 12)
  assert.equal(combined.families.length, 4)
  assert.deepEqual(combined.issues, [])
  assert.equal(candidates(tree).matches.length, 1)
  const merged = mergePeople(tree, '@I1@', '@I6@')
  assert.equal(merged.people.length, 5)
  assert.equal(tree.people.length, 6)
  assert.equal(first(merged.people[0], 'OCCU')?.value, 'Weefster')
  assert.throws(() => mergePeople(tree, '@I1@', '@I2@'))
  assert.throws(() => mergePeople(tree, '@I1@', '@I4@'))
})

test('moving a family link reassigns the reciprocal link', () => {
  const tree = parse(example)
  const field = tree.people[0].children.findIndex((item) => item.tag === 'FAMS')
  const split = splitPerson(tree, '@I1@', 'Marie /Andere/', new Set([field]))
  assert.equal(first(split.families[1], 'WIFE')?.value, '@I7@')
  assert.equal(first(split.people[0], 'FAMS'), undefined)
  assert.equal(first(split.people[1], 'FAMS')?.value, '@F2@')
  assert.deepEqual(split.issues, [])
})

test('decode ANSEL and zipped data without following media links', () => {
  const archive = zipSync({ 'gedcom.ged': strToU8(example), 'media/photo.jpg': strToU8('fixture') })
  assert.equal(decodeFile(archive), example)
  assert.throws(() => decodeFile(zipSync({ 'a.ged': strToU8(example), 'b.ged': strToU8(example) })))
  const ansel = Uint8Array.from([...strToU8('0 HEAD\n1 CHAR ANSEL\n1 NOTE '), 0xe2, 0x65])
  assert.ok(decodeFile(ansel).endsWith('é'))
})

test('preserve unknown fields, Unicode, escaped at signs and multiline notes', () => {
  const text = example.replace('1 OCCU Weefster', '1 _LOCAL waarde\n1 NOTE @@begin@@midden\n2 CONT tweede')
  const tree = parse(text)
  const ged5 = parse(convert(tree, '5.5.1').text)
  const roundTrip = parse(convert(ged5, '7.0').text)
  assert.equal(first(roundTrip.people[5], '_LOCAL')?.value, 'waarde')
  assert.equal(content(first(roundTrip.people[5], 'NOTE'), '7.0'), '@begin@@midden\ntweede')
  assert.equal(ged5.version, '5.5.1')
  assert.deepEqual(roundTrip.issues, [])
})

test('repair missing reciprocal records and trailer', () => {
  const tree = parse(example.replace('1 FAMC @F1@\n', '').replace('0 TRLR\n', ''))
  assert.ok(tree.blocked)
  const fixed = repair(tree)
  assert.deepEqual(fixed.issues, [])
  assert.equal(first(fixed.people[0], 'FAMC')?.value, '@F1@')
  assert.equal(write(repair(fixed).records), write(fixed.records))
})

test('explicit privacy wins over death evidence and repeat import baselines', () => {
  const ordinary = readTree(example)
  const restricted = readTree(example.replace('0 @F2@ FAM', '0 @F2@ FAM\n1 _LIV'))
  assert.equal(ordinary.people[0].status, 'deceased')
  assert.equal(restricted.people[0].status, 'unknown')
  const living = readTree(example.replace('0 @I1@ INDI', '0 @I1@ INDI\n1 _LIVING Y'))
  assert.equal(living.people[0].status, 'living')
})

test('blocked inputs cannot be repaired by silently dropping broken records', () => {
  const broken = parse(example.replace('1 BIRT', '4 BIRT'))
  assert.ok(broken.blocked)
  assert.throws(() => repair(broken))
  assert.throws(() => convert(broken))
  const dangling = parse(example.replace('1 HUSB @I4@', '1 HUSB @P7@'))
  assert.throws(() => combine(dangling, parse(example)))
})
