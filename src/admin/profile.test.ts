import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { readTree } from '../workshop/bridge.ts'
import { parse } from '../workshop/codec.ts'
import { applyRules, defaultImportProfileYaml, profileFrom, profileSuggestions } from './profile.ts'

const body = `0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Ada /Voorbeeld/
1 OCCU Landbouwer
1 REFN Open
1 REFN Geheim
2 _PRIVATE Y
1 _EVENT gebeurtenis
2 DATE 12 MAY 1880
2 _WIT getuige
3 PLAC Gent
2 _WIT verborgen
3 _PRIVATE Y
1 _CUSTOM @N1@
0 @N1@ SNOTE Verborgen aantekening
1 _PRIVATE Y
0 TRLR
`
const profile = profileFrom(`version: 1
name: Voorbeeldreeks
dialect: '7.0'
encoding: UTF-8
matchHints: [REFN]
rules:
  - { path: INDI._EVENT, when: pointer, suggest: witness }
  - { path: INDI._EVENT._WIT, suggest: witness }
  - { path: INDI.OCCU, suggest: occupation }
  - { path: INDI._CUSTOM, suggest: alternate-name }
`)

test('a condition mismatch does not skip children and place and date resolve independently', () => {
  const dataset = parse(body)
  assert.equal(dataset.blocked, false)
  const { people } = readTree(dataset)
  const { options } = profileSuggestions(profile, dataset, 'UTF-8', people)
  assert.deepEqual(
    options.map((option) => option.rule.path),
    ['INDI._EVENT._WIT', 'INDI.OCCU'],
  )
  const witness = options[0].entries[0]
  assert.equal(witness.date, '12 mei 1880')
  assert.equal(witness.place, 'Gent')
  assert.equal(witness.value, 'getuige')
})

test('private hints and targets stay hidden and accepted rules do not mutate the source', () => {
  const dataset = parse(body)
  const { people } = readTree(dataset)
  const { options, hints } = profileSuggestions(profile, dataset, 'UTF-8', people)
  assert.equal(hints.I1.length, 1)
  assert.match(hints.I1[0], /Open/)
  const before = structuredClone(people)
  const updated = applyRules(people, options)
  assert.deepEqual(people, before)
  assert.equal(updated[0].occupation, 'Landbouwer')
  assert.equal(
    updated[0].events.filter(({ type }) => type === 'Beroep').length,
    people[0].events.filter(({ type }) => type === 'Beroep').length,
  )
  assert.ok(
    updated[0].events.some(({ type, description }) => type === 'Getuige' && description === 'getuige'),
  )
  assert.throws(() => profileSuggestions(profile, dataset, 'ANSEL', people), /tekenset/)
})

test('default import profile constant matches examples/site/import.yaml', () => {
  const exampleYaml = readFileSync(new URL('../../examples/site/import.yaml', import.meta.url), 'utf8')
  assert.deepEqual(profileFrom(defaultImportProfileYaml), profileFrom(exampleYaml))
})
