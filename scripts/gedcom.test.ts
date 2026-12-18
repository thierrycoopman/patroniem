import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { example } from '../src/workshop/example.ts'

const cwd = fileURLToPath(new URL('../', import.meta.url))
const fixtureRoot = fileURLToPath(new URL('../.local/', import.meta.url))
mkdirSync(fixtureRoot, { recursive: true })
const directory = mkdtempSync(join(fixtureRoot, 'gedcom-fixtures-'))
const input = join(directory, 'voorbeeld.ged')
writeFileSync(input, example)
test.after(() => rmSync(directory, { recursive: true, force: true }))

function run(...args: string[]) {
  return spawnSync(process.execPath, ['scripts/gedcom.ts', ...args], { cwd, encoding: 'utf8' })
}

function result(...args: string[]) {
  const operation = run(...args)
  assert.equal(operation.status, 0, operation.stderr)
  return JSON.parse(operation.stdout)
}

test('show help and validate the command, options and arguments before reading any input', () => {
  for (const args of [[], ['-h'], ['--help'], ['tak', '-h']]) {
    const operation = run(...args)
    assert.equal(operation.status, 0)
    assert.match(operation.stdout, /--allow-private/)
  }
  const missing = join(directory, 'ontbreekt.ged')
  for (const args of [
    ['ongeldig', missing],
    ['controleer', missing, '--partners'],
    ['tak', missing, 'IM', 'iedereen', 'NaN', 'kopie'],
    ['omzet', missing, '8.0', 'kopie'],
    ['splits', missing, 'IM', 'Naam', '2,x', 'kopie'],
  ]) {
    const operation = run(...args)
    assert.equal(operation.status, 1)
    assert.match(operation.stderr, /GEDCOM-werkplaats/)
    assert.doesNotMatch(operation.stderr, /ENOENT/)
  }
  assert.equal(run('persoon', missing, '@I1').status, 1)
})

test('inspect a file, inspect a person, compare versions and report syntax errors', () => {
  assert.equal(result('controleer', input).tekenset, 'UTF-8')
  assert.equal(result('persoon', input, '@I1@').naam, 'Marie de Wilde')
  assert.equal(result('persoon', input, 'I1').persoon.status, 'deceased')
  assert.equal(run('persoon', input, 'I17').status, 1)
  assert.equal(result('vergelijk', input, input).suggesties.length, 8)
  const invalid = join(directory, 'onvolledig.ged')
  writeFileSync(invalid, example.replace('0 TRLR\n', ''))
  const check = run('controleer', invalid)
  assert.equal(check.status, 2)
  assert.equal(JSON.parse(check.stdout).aantalBlokkerend, 1)
  const repairOutput = join(directory, 'hersteld.ged')
  assert.equal(result('herstel', invalid, repairOutput, '--allow-private').personen, 6)
  assert.match(readFileSync(repairOutput, 'utf8'), /0 TRLR/)
})

test('run each write operation with a privacy acknowledgement and reject existing outputs', () => {
  const output = (name: string) => join(directory, name + '.ged')
  const allow = '--allow-private'
  const flagged = run('omzet', input, '5.5.1', output('verboden'))
  assert.equal(flagged.status, 1)
  assert.match(flagged.stderr, /--allow-private/)
  assert.equal(existsSync(output('verboden')), false)

  const copy = result('omzet', input, '5.5.1', output('omzet'), allow)
  assert.equal(copy.personen, 6)
  assert.ok(copy.onbekendeStatus > 0)
  assert.match(readFileSync(output('omzet'), 'utf8'), /2 VERS 5.5.1/)
  assert.equal(run('omzet', input, '7.0', output('omzet'), allow).status, 1)
  assert.equal(result('combineer', input, input, output('combineer'), allow).personen, 12)
  assert.equal(result('voeg-samen', input, 'I1', 'I6', output('voeg-samen'), allow).personen, 5)
  assert.equal(result('splits', input, 'I6', 'Marie /Andere/', '3', output('splits'), allow).personen, 7)
  const branch = result('tak', input, 'I1', 'voorouders', 'onbeperkt', output('tak'), '--partners', allow)
  assert.equal(branch.personen, 4)
  assert.ok(branch.aantalWeggelaten > 0)
  assert.equal(readFileSync(input, 'utf8'), example)
})

test('reject directories and oversized regular files before reading', () => {
  const oversized = join(directory, 'groot.ged')
  writeFileSync(oversized, '')
  truncateSync(oversized, 64 * 1024 * 1024 + 1)
  for (const invalid of [directory, oversized]) {
    const operation = run('controleer', invalid)
    assert.equal(operation.status, 1)
    assert.match(operation.stderr, /gewoon bestand van maximaal 64 MB/)
  }
})

test('require --allow-private for deceased-only records carrying _RESN or _PRIV', () => {
  for (const tag of ['1 _RESN privacy', '1 _PRIV Y']) {
    const path = join(directory, tag.includes('_RESN') ? 'resn.ged' : 'priv.ged')
    writeFileSync(
      path,
      [
        '0 HEAD',
        '1 GEDC',
        '2 VERS 5.5.1',
        '1 CHAR UTF-8',
        '0 @I1@ INDI',
        '1 NAME Jan /Oefen/',
        tag,
        '1 DEAT',
        '2 DATE 1890',
        '0 TRLR',
      ].join('\n'),
    )
    const out = join(directory, tag.includes('_RESN') ? 'resn-out.ged' : 'priv-out.ged')
    const denied = run('omzet', path, '5.5.1', out)
    assert.equal(denied.status, 1)
    assert.match(denied.stderr, /--allow-private/)
    assert.equal(existsSync(out), false)
  }
})
