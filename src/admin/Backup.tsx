import { useState } from 'react'
import { BlobReader, BlobWriter, ZipReader, ZipWriter, TextReader, TextWriter } from '@zip.js/zip.js'
import { articleFile } from './articleFile'
import { stringify } from 'yaml'
import { readYaml } from './config'
import type { Tree } from '../model'
import type { Save } from './fields'
import { upload } from './Editorial'
import { project } from '../../server/publication'

function keys(tree: Tree) {
  const all = new Set<string>()
  for (const s of tree.sources)
    for (const f of s.files ?? []) {
      for (const key of [f.view, f.original]) {
        if (!key || !/^[a-f0-9]{64}\.(webp|jpg|png|pdf)$/.test(key))
          throw Error('Ongeldige bestandsverwijzing.')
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
    notify('Privéarchief ophalen…')
    const response = await fetch('/api/archief')
    if (!response.ok || !response.headers.get('content-type')?.includes('octet-stream'))
      throw Error('Het privéarchief is niet beschikbaar.')
    const blob = await response.blob()
    if ((await digest(blob)) !== response.headers.get('X-Archive-Digest'))
      throw Error('De controle van het stamboombestand is mislukt.')
    await zip.add('origineel.ged', new BlobReader(blob))
  }
  const files = keys(tree)
  for (const [i, key] of files.entries()) {
    notify('Bestand ' + (i + 1) + ' van ' + files.length + ' ophalen…')
    const response = await fetch('/api/media/' + key)
    if (!response.ok) throw Error('Een bestand ontbreekt. Er is geen volledige kopie gemaakt.')
    const blob = await response.blob()
    if ((await digest(blob)) !== key.split('.')[0]) throw Error('De bestandscontrole is mislukt.')
    await zip.add('media/' + key, new BlobReader(blob), { level: 0 })
  }
  const url = URL.createObjectURL(await zip.close())
  const a = document.createElement('a')
  a.href = url
  a.download = 'familie-prive-' + new Date().toISOString().slice(0, 10) + '.zip'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  notify('Kopie klaar. Controleer uw downloads en bewaar het bestand op een veilige plaats.')
}

async function restore(file: File, current: Tree, notify: (s: string) => void, save: Save) {
  const zip = new ZipReader(new BlobReader(file), { useWebWorkers: false, checkSignature: true })
  try {
    const entries = await zip.getEntries()
    const manifest = entries.find((e) => e.filename === 'concept.json')
    if (!manifest || manifest.directory || manifest.uncompressedSize > 64 * 1024 * 1024)
      throw Error('Dit is geen ondersteunde reservekopie.')
    const { version, tree }: { version: number; tree: Tree } = JSON.parse(
      await manifest.getData(new TextWriter()),
    )
    if (version !== 1 || tree.site.title !== current.site.title)
      throw Error('Deze kopie hoort niet bij deze website of versie.')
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
        'Dit concept vervangen door ' +
          tree.people.length +
          ' personen, ' +
          tree.sources.length +
          ' bronnen en ' +
          tree.stories.length +
          ' verhalen? Controleer daarna alle bronnen en verhalen opnieuw.',
      )
    )
      return
    for (const [i, key] of files.entries()) {
      const entry = entries.find((e) => e.filename === 'media/' + key)
      if (!entry || entry.directory || entry.uncompressedSize > 25 * 1024 * 1024)
        throw Error('Een bestand ontbreekt of is te groot.')
      notify('Bestand ' + (i + 1) + ' van ' + files.length + ' controleren…')
      const blob = await entry.getData(new BlobWriter())
      if ((await digest(blob)) !== key.split('.')[0] || (await upload(blob)) !== key)
        throw Error('Een bestand komt niet overeen met de kopie.')
    }
    if (!(await save(tree, 'Reservekopie teruggezet'))) throw Error('Het concept kon niet worden teruggezet.')
    notify('Teruggezet als concept. Kijk bronnen en verhalen opnieuw na.')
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
    notify('Bezig…')
    try {
      await task()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Het bestand kon niet worden verwerkt.')
    } finally {
      working(false)
    }
  }
  return (
    <>
      <h2>Reservekopie</h2>
      <p>
        Bewaar het laatste opgeslagen concept met de website, personen, verhalen en alle gekoppelde bestanden.
        De kopie bevat privégegevens en is niet versleuteld.
      </p>
      {archive && (
        <p>
          Ook het oorspronkelijke privébestand wordt meegeleverd als origineel.ged. Terugzetten verandert dit
          originele stamboombestand niet.
        </p>
      )}
      <button
        type="button"
        className="btn primary"
        disabled={busy}
        onClick={() => run(() => exportSite(tree, archive, notify))}
      >
        Concept downloaden als ZIP
      </button>
      <p role="status">{status}</p>
      <h3>Een eerder concept terugzetten</h3>
      <p>
        Gebruik alleen een ongewijzigde kopie van deze familie. Dit vervangt het hele concept. Controleer de
        teruggezette bronnen en verhalen in het concept. De gepubliceerde versie blijft actief. De eerdere
        versies staan in Geschiedenis.
      </p>
      <input
        type="file"
        aria-label="Reservekopie kiezen"
        accept=".zip"
        disabled={busy}
        onChange={(e) => select(e.target.files?.[0])}
      />
      <button
        type="button"
        className="btn"
        disabled={!file || busy}
        onClick={() => file && run(() => restore(file, tree, notify, save))}
      >
        Kopie nakijken en terugzetten
      </button>
    </>
  )
}
