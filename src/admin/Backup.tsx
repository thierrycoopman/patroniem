import { useState } from 'react'
import { Link } from 'react-router'
import { Download, LockKeyhole } from 'lucide-react'
import { BlobReader, BlobWriter, ZipReader, ZipWriter, TextReader, TextWriter } from '@zip.js/zip.js'
import { articleFile } from './articleFile'
import { stringify } from 'yaml'
import { readYaml } from './config'
import type { Tree } from '../model'
import type { Save } from './fields'
import { upload } from './Editorial'
import { project } from '../../server/publication'
import { t } from '../locale/index.ts'
import { rich } from '../locale/rich.tsx'

function keys(tree: Tree) {
  const all = new Set<string>()
  for (const s of tree.sources)
    for (const f of s.files ?? []) {
      for (const key of [f.view, f.original]) {
        if (!key || !/^[a-f0-9]{64}\.(webp|jpg|png|pdf)$/.test(key))
          throw Error(t.adminSite.backup.invalidFileName)
        all.add(key)
      }
    }
  return [...all]
}
async function digest(blob: Blob) {
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}
async function exportSite(tree: Tree, archive: boolean, notify: (s: string) => void) {
  const zip = new ZipWriter(new BlobWriter('application/zip'), { useWebWorkers: false })
  const text = async (path: string, data: string) => {
    await zip.add(path, new TextReader(data))
  }
  await text('site.yaml', tree.siteYaml ?? stringify(tree.site))
  await text('concept.json', JSON.stringify({ version: 1, tree }))
  if (tree.importYaml) await text('import.yaml', tree.importYaml)
  for (const [i, story] of tree.stories.entries()) {
    await text('artikels/' + (i + 1) + '.md', articleFile(story))
  }
  await text('bronnen.yaml', stringify(tree.sources))
  for (const page of tree.site.pages) await text('paginas/' + page.id + '.yaml', stringify(page))
  if (archive) {
    notify(t.adminSite.backup.fetchingArchive)
    const response = await fetch('/api/archief')
    if (!response.ok || !response.headers.get('content-type')?.includes('octet-stream'))
      throw Error(t.adminSite.backup.archiveUnavailable)
    const blob = await response.blob()
    if ((await digest(blob)) !== response.headers.get('X-Archive-Digest'))
      throw Error(t.adminSite.backup.archiveDamaged)
    await zip.add('origineel.ged', new BlobReader(blob))
  }
  const files = keys(tree)
  for (const [i, key] of files.entries()) {
    notify(t.adminSite.backup.fetchingFile(i + 1, files.length))
    const response = await fetch('/api/media/' + key)
    if (!response.ok) throw Error(t.adminSite.backup.fileUnavailable)
    const blob = await response.blob()
    if ((await digest(blob)) !== key.split('.')[0]) throw Error(t.adminSite.backup.fileDamaged)
    await zip.add('media/' + key, new BlobReader(blob), { level: 0 })
  }
  const url = URL.createObjectURL(await zip.close())
  const a = document.createElement('a')
  a.href = url
  a.download = 'familie-prive-' + new Date().toISOString().slice(0, 10) + '.zip'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  notify(t.adminSite.backup.done)
}

async function restore(file: File, current: Tree, notify: (s: string) => void, save: Save) {
  const zip = new ZipReader(new BlobReader(file), { useWebWorkers: false, checkSignature: true })
  try {
    const entries = await zip.getEntries()
    const manifest = entries.find((e) => e.filename === 'concept.json')
    if (!manifest || manifest.directory || manifest.uncompressedSize > 64 * 1024 * 1024)
      throw Error(t.adminSite.backup.notABackup)
    const { version, tree }: { version: number; tree: Tree } = JSON.parse(
      await manifest.getData(new TextWriter()),
    )
    if (version !== 1 || tree.site.title !== current.site.title) throw Error(t.adminSite.backup.otherSite)
    readYaml(stringify(tree.site), 'site')
    tree.siteYaml = stringify(tree.site)
    if (tree.importYaml) readYaml(tree.importYaml, 'profile')
    const allowed = new Set(
      current.people.filter((p) => !p.private && p.status === 'deceased').map((p) => p.id),
    )
    for (const p of tree.people) if (!allowed.has(p.id)) p.private = true
    for (const item of [...tree.stories, ...tree.sources]) item.approved = false
    project(tree)
    const files = keys(tree)
    if (
      !confirm(
        t.adminSite.backup.confirmRestore(tree.people.length, tree.sources.length, tree.stories.length),
      )
    )
      return
    for (const [i, key] of files.entries()) {
      const entry = entries.find((e) => e.filename === 'media/' + key)
      if (!entry || entry.directory || entry.uncompressedSize > 25 * 1024 * 1024)
        throw Error(t.adminSite.backup.fileMissing)
      notify(t.adminSite.backup.checkingFile(i + 1, files.length))
      const blob = await entry.getData(new BlobWriter())
      if ((await digest(blob)) !== key.split('.')[0] || (await upload(blob)) !== key)
        throw Error(t.adminSite.backup.fileChanged)
    }
    if (!(await save(tree, t.adminSite.backup.restoredLabel))) throw Error(t.adminSite.backup.restoreFailed)
    notify(t.adminSite.backup.restored)
  } finally {
    await zip.close()
  }
}
export function Backup({ tree, archive, save }: { tree: Tree; archive: boolean; save: Save }) {
  const [status, notify] = useState('')
  const [busy, working] = useState(false)
  const [file, select] = useState<File>()
  async function run(task: () => Promise<void>) {
    working(true)
    notify(t.common.waiting)
    try {
      await task()
    } catch (err) {
      notify(err instanceof Error ? err.message : t.adminSite.backup.unreadable)
    } finally {
      working(false)
    }
  }
  return (
    <>
      <h2>{t.adminSite.backup.heading}</h2>
      <p>{t.adminSite.backup.intro}</p>
      <p>{t.adminSite.backup.habit}</p>
      <p className="ad-note">
        <LockKeyhole size={20} />
        {t.adminSite.backup.privacyNote}
      </p>
      {archive && <p>{t.adminSite.backup.archiveNote}</p>}
      <button
        type="button"
        className="btn primary"
        disabled={busy}
        onClick={() => run(() => exportSite(tree, archive, notify))}
      >
        <Download size={18} /> {t.adminSite.backup.download}
      </button>
      <p role="status">{status}</p>
      <h3>{t.adminSite.backup.restoreHeading}</h3>
      <p>{t.adminSite.backup.restoreIntro}</p>
      <p>
        {rich(t.adminSite.backup.undoHint, {
          link: <Link to="/beheer/geschiedenis">{t.adminSite.backup.undoHintLink}</Link>,
        })}
      </p>
      <label className="ad-field">
        {t.adminSite.backup.chooseFile}
        <input type="file" accept=".zip" disabled={busy} onChange={(e) => select(e.target.files?.[0])} />
      </label>
      <button
        type="button"
        className="btn"
        disabled={!file || busy}
        onClick={() => file && run(() => restore(file, tree, notify, save))}
      >
        {t.adminSite.backup.restore}
      </button>
    </>
  )
}
