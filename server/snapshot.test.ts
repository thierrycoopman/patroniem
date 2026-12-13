import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demo } from './demo.ts'
import { decodeSnapshot, encodeSnapshot } from './snapshot.ts'
test('database snapshots retain legacy revisions and large Unicode family data', async () => {
  const tree = demo()
  for (const size of [1, 60000]) {
    tree.siteYaml = 'Geboorte · België\n'.repeat(size)
    const encoded = await encodeSnapshot(tree)
    assert.equal(encoded.startsWith('gzip:'), size > 1)
    assert.equal(JSON.stringify(await decodeSnapshot(encoded)), JSON.stringify(tree))
  }
  await assert.rejects(decodeSnapshot('gzip:AAAA'))
})

test('both stored and incoming snapshots have a ceiling on actual UTF-8 bytes', async () => {
  const { gzipSync } = await import('node:zlib')
  const { snapshotLimit } = await import('./snapshot.ts')
  const { CapacityError } = await import('./streams.ts')
  const tooLarge = gzipSync(new Uint8Array(snapshotLimit + 1)).toString('base64')
  await assert.rejects(decodeSnapshot('gzip:' + tooLarge), CapacityError)
  const tree = demo()
  tree.siteYaml = '€'.repeat(Math.ceil(snapshotLimit / 3))
  await assert.rejects(encodeSnapshot(tree), CapacityError)
  await assert.rejects(decodeSnapshot(JSON.stringify(tree)), CapacityError)
})
