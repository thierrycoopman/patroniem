import { stringify } from 'yaml'
import { apiResponse } from '../adminApi'
import { backupText as text } from '../locales/nl/admin'
import type { Tree } from '../model'
import { formatNumber } from '../shared/format'
import { sha256Hex } from '../shared/hash'
import { mediaExtension, maxMediaBytes as mediaLimit } from '../shared/media'
import { isValidMediaKey, safeMediaKey } from '../shared/urls'
import { validateTree } from '../shared/validate'
import { articleFile } from './articleFile'
import { BackupWriter, backupManifestLimit, openBackup, type BackupZip } from './backupZip'
import { downloadBlob } from './download'
import type { Save } from './fields'
import { upload } from './media'

function mediaKeys(tree: Tree) {
  const keys = new Set<string>()
  for (const source of tree.sources)
    for (const file of source.files ?? [])
      for (const key of [file.view, file.original]) {
        if (key === undefined) continue
        if (!isValidMediaKey(key)) throw Error(text.invalidReference)
        keys.add(key)
      }
  for (const value of [
    ...tree.people.map((person) => person.photo),
    ...tree.stories.map((story) => story.image),
    ...tree.sources.map((source) => source.image),
  ]) {
    const key = safeMediaKey(value)
    if (key) keys.add(key)
  }
  return [...keys]
}

async function boundedBody(response: Response, limit: number) {
  const length = response.headers.get('Content-Length')
  if (length !== null && Number(length) > limit) throw Error(text.fileTooLarge)
  const reader = response.body?.getReader()
  if (!reader) throw Error(text.missingMedia)
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        throw Error(text.fileTooLarge)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

async function readFile(url: string, limit: number) {
  const response = await fetch(url, { redirect: 'manual' })
  const type = response.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase()
  if (!response.ok || type === 'text/html') {
    if (response.status === 404) throw Error(text.missingMedia)
    await apiResponse<never>(response)
  }
  return { bytes: await boundedBody(response, limit), headers: response.headers }
}

function sameMediaKey(bytes: Uint8Array<ArrayBuffer>, key: string) {
  const ext = mediaExtension(bytes)
  return ext && key.endsWith('.' + ext)
}

async function verifyMedia(bytes: Uint8Array<ArrayBuffer>, key: string) {
  if (!sameMediaKey(bytes, key) || (await sha256Hex(bytes)) !== key.split('.')[0])
    throw Error(text.mediaCheckFailed)
}

export type PreparedBackup = { zip: BackupZip; tree: Tree; files: string[] }

export async function exportSite(tree: Tree, archive: boolean, notify: (message: string) => void) {
  const zip = new BackupWriter()
  zip.text('site.yaml', tree.siteYaml ?? stringify(tree.site), mediaLimit)
  zip.text('concept.json', JSON.stringify({ version: 1, tree }), backupManifestLimit)
  if (tree.importYaml) zip.text('import.yaml', tree.importYaml, mediaLimit)
  for (const [i, story] of tree.stories.entries())
    zip.text('artikels/' + (i + 1) + '.md', articleFile(story), mediaLimit)
  zip.text('bronnen.yaml', stringify(tree.sources), mediaLimit)
  for (const page of tree.site.pages) zip.text('paginas/' + page.id + '.yaml', stringify(page), mediaLimit)
  if (archive) {
    notify(text.fetchingArchive)
    const { bytes, headers } = await readFile('/api/archief', backupManifestLimit)
    if (!headers.get('Content-Type')?.includes('octet-stream')) throw Error(text.archiveUnavailable)
    if ((await sha256Hex(bytes)) !== headers.get('X-Archive-Digest')) throw Error(text.archiveCheckFailed)
    zip.add('origineel.ged', bytes, backupManifestLimit)
  }
  const files = mediaKeys(tree)
  for (const [i, key] of files.entries()) {
    notify(text.fetchingMedia(formatNumber(i + 1), formatNumber(files.length)))
    const { bytes } = await readFile('/api/media/' + key, mediaLimit)
    await verifyMedia(bytes, key)
    zip.add('media/' + key, bytes, mediaLimit)
  }
  downloadBlob('familie-prive-' + new Date().toISOString().slice(0, 10) + '.zip', zip.finish())
  notify(text.copyReady)
}

export async function inspectBackup(file: File, notify: (message: string) => void): Promise<PreparedBackup> {
  const zip = await openBackup(file)
  const manifest = await zip.read('concept.json', backupManifestLimit)
  let data: { version?: unknown; tree?: unknown } | null
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifest))
  } catch {
    throw Error(text.invalidArchive)
  }
  if (data?.version !== 1) throw Error(text.invalidArchive)
  validateTree(data.tree)
  const files = mediaKeys(data.tree)
  for (const [i, key] of files.entries()) {
    notify(text.checkingMedia(formatNumber(i + 1), formatNumber(files.length)))
    await verifyMedia(await zip.read('media/' + key, mediaLimit), key)
  }
  return { zip, tree: data.tree, files }
}

export async function restoreBackup(
  { zip, tree, files }: PreparedBackup,
  notify: (message: string) => void,
  save: Save,
) {
  notify(text.restoring)
  for (const [i, key] of files.entries()) {
    notify(text.uploadingMedia(formatNumber(i + 1), formatNumber(files.length)))
    const bytes = await zip.read('media/' + key, mediaLimit)
    if ((await upload(new Blob([bytes]))) !== key) throw Error(text.mediaCheckFailed)
  }
  if (!(await save(tree, text.restore))) {
    notify('')
    return
  }
  notify(text.restored)
}
