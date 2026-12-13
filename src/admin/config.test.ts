import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { parseDocument } from 'yaml'
import { ApiError, apiResponse } from '../adminApi.ts'
import { patchYaml, readYaml } from './config.ts'

test('YAML edits patch leaves and keep unrelated comments and keys', () => {
  const raw =
    'brand: Oud # korte naam\ncharts:\n  # portretten behouden\n  showPortraits: false\n  initialGenerations: 2 # openingsdiepte\n'
  const document = parseDocument(raw)
  const before = document.toJS()
  patchYaml(document, before, { charts: { ...before.charts, initialGenerations: 3 } })
  assert.equal(document.toJS().brand, undefined)
  assert.match(document.toString(), /# portretten behouden/)
  assert.match(document.toString(), /initialGenerations: 3 # openingsdiepte/)
  assert.equal(document.toJS().charts.showPortraits, false)
})

test('YAML preserves sequence comments and the surviving page comments after deletion', () => {
  const document = parseDocument(`pages:
  # eerste opmerking
  - id: eerste
    title: Eerste # eerste titel
  # tweede opmerking
  - id: tweede
    title: Tweede # tweede titel
`)
  const before = document.toJS()
  patchYaml(document, before, { pages: [{ id: 'tweede', title: 'Bijgewerkt' }] })
  assert.doesNotMatch(document.toString(), /id: eerste|title: Eerste/)
  assert.match(document.toString(), /# eerste opmerking/)
  assert.match(document.toString(), /# tweede opmerking\n {2}- id: tweede/)
  assert.match(document.toString(), /title: Bijgewerkt # tweede titel/)
})

test('the configuration reader validates current examples and rejects reserved keys and aliases', () => {
  const raw = readFileSync(new URL('../../examples/site/site.yaml', import.meta.url), 'utf8')
  assert.equal(readYaml(raw, 'site').toJS().version, 1)
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    assert.throws(() => readYaml(raw + '\n' + key + ': onverwacht\n', 'site'), /sleutel/i)
  }
  assert.throws(() => readYaml(raw + '\nextra: &a [*a]\n', 'site'), /ankers/i)
})

test('session redirects and conflicts are typed and never display response HTML', async () => {
  await assert.rejects(
    apiResponse(
      new Response('<html>Private login</html>', {
        headers: { 'Content-Type': 'text/html' },
      }),
    ),
    (error) =>
      error instanceof ApiError &&
      error.code === 'session-expired' &&
      !error.message.includes('Private login'),
  )
  await assert.rejects(
    apiResponse(new Response('versie gewijzigd', { status: 409 })),
    (error) => error instanceof ApiError && error.code === 'conflict' && error.status === 409,
  )
  await assert.rejects(
    apiResponse(new Response('onbevoegd', { status: 403 })),
    (error) => error instanceof ApiError && error.code === 'forbidden',
  )
  await assert.rejects(
    apiResponse(new Response('<div>server content</div>', { status: 400 })),
    (error) => error instanceof ApiError && !error.message.includes('server content'),
  )
})
