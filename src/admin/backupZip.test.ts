import assert from 'node:assert/strict'
import test from 'node:test'
import { zipSync } from 'fflate'
import { demo } from '../../server/demo.ts'
import { validateTree } from '../shared/validate.ts'
import { articleFile } from './articleFile.ts'
import { sha256Hex } from '../shared/hash.ts'
import { mediaExtension, maxMediaBytes } from '../shared/media.ts'
import { stringify } from 'yaml'
import { BackupWriter, openBackup } from './backupZip.ts'

test('backup streams round-trip both local streaming entries and a legacy ZIP', async () => {
  const writer = new BackupWriter()
  const data = new TextEncoder().encode('Een fictief artikel')
  writer.add('concept.json', data, 500, true)
  writer.add('media/example.jpg', data, 500)
  const backup = await openBackup(writer.finish())
  assert.deepEqual(await backup.read('concept.json', 500), data)
  assert.deepEqual(await backup.read('media/example.jpg', 500), data)
  await assert.rejects(backup.read('concept.json', 4), /te groot/)
  const legacy = zipSync({ 'site.yaml': data })
  assert.deepEqual(
    await (await openBackup(new Blob([legacy as Uint8Array<ArrayBuffer>]))).read('site.yaml', 500),
    data,
  )
})

test('backup rejects damaged archives, traversal names and expansion beyond a forged size', async () => {
  const data = new Uint8Array(64_000).fill(65)
  const stored = zipSync({ 'concept.json': data }, { level: 0 }) as Uint8Array<ArrayBuffer>
  await assert.rejects(openBackup(new Blob([stored.slice(0, -22)])))
  const changed = stored.slice()
  changed[30 + 'concept.json'.length] = 66
  await assert.rejects((await openBackup(new Blob([changed]))).read('concept.json', data.length))
  const traversal = zipSync({ '../concept.json': data }) as Uint8Array<ArrayBuffer>
  await assert.rejects(openBackup(new Blob([traversal])))

  const compressed = zipSync({ 'concept.json': data }) as Uint8Array<ArrayBuffer>
  const view = new DataView(compressed.buffer)
  const directory = view.getUint32(compressed.byteLength - 6, true)
  view.setUint32(22, 8, true)
  view.setUint32(directory + 24, 8, true)
  await assert.rejects((await openBackup(new Blob([compressed]))).read('concept.json', 16))
})

test('a complete editorial archive reads every entry with original media optional', async () => {
  const tree = demo()
  const media = new TextEncoder().encode('%PDF-1.7\nEen fictieve bron\n%%EOF')
  const key = (await sha256Hex(media)) + '.pdf'
  tree.sources[0].files = [{ view: key, caption: 'Fictief document' }]
  tree.siteYaml = '# Bewaar deze opmerking\n' + stringify(tree.site)
  const writer = new BackupWriter()
  writer.text('site.yaml', tree.siteYaml, maxMediaBytes)
  writer.text('concept.json', JSON.stringify({ version: 1, tree }), maxMediaBytes)
  writer.text('bronnen.yaml', stringify(tree.sources), maxMediaBytes)
  for (const [i, story] of tree.stories.entries())
    writer.text('artikels/' + (i + 1) + '.md', articleFile(story), maxMediaBytes)
  for (const page of tree.site.pages)
    writer.text('paginas/' + page.id + '.yaml', stringify(page), maxMediaBytes)
  writer.add('media/' + key, media, maxMediaBytes)
  const archive = await openBackup(writer.finish())
  const restored = JSON.parse(
    new TextDecoder().decode(await archive.read('concept.json', maxMediaBytes)),
  ).tree
  validateTree(restored)
  assert.equal(restored.siteYaml, tree.siteYaml)
  assert.equal(restored.sources[0].files?.[0].original, undefined)
  assert.equal(mediaExtension(await archive.read('media/' + key, maxMediaBytes)), 'pdf')
  assert.deepEqual(restored.sources, tree.sources)
})
