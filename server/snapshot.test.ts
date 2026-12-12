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
