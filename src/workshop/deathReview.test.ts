import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse } from './codec.ts'
import { deathReview, defaults } from './deathReview.ts'

const today = new Date('2026-06-15T00:00:00Z')
function fixture(
  child = '',
  father = '1 DEAT\n2 DATE 1900',
  mother = '1 DEAT\n2 DATE 15 JUN 1966',
  family = '',
) {
  return parse(
    [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 7.0',
      '0 @I1@ INDI',
      child,
      '1 FAMC @F@',
      '0 @I2@ INDI',
      father,
      '1 FAMS @F@',
      '0 @I3@ INDI',
      mother,
      '1 FAMS @F@',
      '0 @F@ FAM',
      family,
      '1 HUSB @I2@',
      '1 WIFE @I3@',
      '1 CHIL @I1@',
      '0 TRLR',
    ]
      .filter(Boolean)
      .join('\n') + '\n',
  )
}
function result(tree: ReturnType<typeof fixture>, rules = defaults) {
  return deathReview(tree, rules, today).find((r) => r.id === 'I1')?.group
}
test('direct death evidence precedes research leads without changing the archive', () => {
  const tree = fixture('1 DEAT Y')
  const before = JSON.stringify(tree.records)
  assert.equal(result(tree), 'marked')
  assert.equal(JSON.stringify(tree.records), before)
  assert.equal(result(fixture('1 DEAT\n2 DATE 1999')), 'dated')
  assert.equal(result(fixture('1 BURI\n2 DATE 1999')), 'burial')
  assert.equal(result(fixture('1 DEAT\n2 DATE ABT 1930')), 'unknown')
  assert.equal(result(fixture('1 DEAT\n2 DATE 31 FEB 1900')), 'unknown')
})
test('conservative partial dates and adjustable thresholds distinguish leads from presumed deaths', () => {
  assert.equal(result(fixture()), 'lead')
  assert.equal(result(fixture(), { years: 110, lead: 61 }), 'unknown')
  assert.equal(result(fixture('', undefined, '1 DEAT\n2 DATE 1966')), 'unknown')
  assert.equal(result(fixture('', undefined, '1 DEAT\n2 DATE 1915')), 'parents')
  assert.equal(result(fixture('1 BIRT\n2 DATE 1916')), 'unknown')
  assert.equal(result(fixture('1 BIRT\n2 DATE 14 JUN 1916')), 'birth')
  assert.equal(result(fixture('1 BIRT\n2 DATE 1900'), { years: 130, lead: 60 }), 'unknown')
  assert.equal(result(fixture('1 BIRT\n2 DATE ABT 1850')), 'unknown')
  assert.equal(result(fixture(), { years: 60, lead: 60 }), undefined)
})
test('never infer from a restricted, living, inferred, missing or disputed parent', () => {
  for (const evidence of [
    '1 _LIVING Y',
    '1 _PRIVATE Y',
    '1 DEAT\n2 DATE 1900\n3 RESN PRIVACY',
    '1 DEAT Y',
    '1 BIRT\n2 DATE 1800',
    '1 DEAT\n2 DATE 1900\n2 DATE 1910',
    '',
  ])
    assert.equal(result(fixture('', evidence)), 'unknown')
  for (const marker of ['1 _LIV Y', '1 RESN PRIVACY', '1 _PRIVATE Y', '1 DEAT N'])
    assert.equal(result(fixture(marker)), undefined)
  assert.deepEqual(deathReview(fixture('', undefined, undefined, '1 RESN PRIVACY'), defaults, today), [])
})

test('exclude month-precision contradictions and respect CHR/BAPM when BIRT is absent', () => {
  assert.equal(result(fixture('1 BIRT\n2 DATE 15 JUN 1880\n1 DEAT\n2 DATE MAY 1880')), undefined)
  assert.equal(result(fixture('1 BIRT\n2 DATE JUN 1880\n1 DEAT\n2 DATE MAY 1880')), undefined)
  assert.equal(result(fixture('1 CHR\n2 DATE 1990', '1 DEAT\n2 DATE 1900')), 'unknown')
})
