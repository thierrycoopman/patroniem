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

function keys(tree: Tree) {
  const all = new Set<string>()
  for (const s of tree.sources)
    for (const f of s.files ?? []) {
      for (const key of [f.view, f.original]) {
        if (!key || !/^[a-f0-9]{64}\.(webp|jpg|png|pdf)$/.test(key))
          throw Error(
            'Een van de bestanden heeft een ongeldige naam. De reservekopie is niet gemaakt. Vraag hulp aan de technische beheerder.',
          )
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
      throw Error(
        'Het privéarchief kan nu niet worden opgehaald. Er is geen reservekopie gemaakt. Probeer het later opnieuw.',
      )
    const blob = await response.blob()
    if ((await digest(blob)) !== response.headers.get('X-Archive-Digest'))
      throw Error(
        'Het stamboombestand is onderweg beschadigd geraakt. Er is geen reservekopie gemaakt. Probeer het opnieuw.',
      )
    await zip.add('origineel.ged', new BlobReader(blob))
  }
  const files = keys(tree)
  for (const [i, key] of files.entries()) {
    notify('Even geduld: bestand ' + (i + 1) + ' van ' + files.length + ' wordt opgehaald…')
    const response = await fetch('/api/media/' + key)
    if (!response.ok)
      throw Error(
        'Een foto of document kon niet worden opgehaald. Er is geen reservekopie gemaakt. Probeer het opnieuw.',
      )
    const blob = await response.blob()
    if ((await digest(blob)) !== key.split('.')[0])
      throw Error(
        'Een foto of document is onderweg beschadigd geraakt. Er is geen reservekopie gemaakt. Probeer het opnieuw.',
      )
    await zip.add('media/' + key, new BlobReader(blob), { level: 0 })
  }
  const url = URL.createObjectURL(await zip.close())
  const a = document.createElement('a')
  a.href = url
  a.download = 'familie-prive-' + new Date().toISOString().slice(0, 10) + '.zip'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  notify(
    'De reservekopie is klaar. U vindt ze in uw map Downloads. Bewaar ze op een veilige plaats, bijvoorbeeld op een externe schijf.',
  )
}

async function restore(file: File, current: Tree, notify: (s: string) => void, save: Save) {
  const zip = new ZipReader(new BlobReader(file), { useWebWorkers: false, checkSignature: true })
  try {
    const entries = await zip.getEntries()
    const manifest = entries.find((e) => e.filename === 'concept.json')
    if (!manifest || manifest.directory || manifest.uncompressedSize > 64 * 1024 * 1024)
      throw Error(
        'Dit bestand is geen reservekopie van Patroniem. Kies het ZIP-bestand dat u hier eerder hebt gedownload.',
      )
    const { version, tree }: { version: number; tree: Tree } = JSON.parse(
      await manifest.getData(new TextWriter()),
    )
    if (version !== 1 || tree.site.title !== current.site.title)
      throw Error(
        'Deze reservekopie hoort bij een andere website of bij een andere versie van Patroniem. Er is niets teruggezet.',
      )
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
        'In deze reservekopie zitten ' +
          tree.people.length +
          ' personen, ' +
          tree.sources.length +
          ' bronnen en ' +
          tree.stories.length +
          ' verhalen.\n\nWilt u uw huidige concept hierdoor vervangen? Alle bronnen en verhalen worden weer privé tot u ze hebt nagekeken. De website zelf verandert pas als u publiceert.',
      )
    )
      return
    for (const [i, key] of files.entries()) {
      const entry = entries.find((e) => e.filename === 'media/' + key)
      if (!entry || entry.directory || entry.uncompressedSize > 25 * 1024 * 1024)
        throw Error('In de reservekopie ontbreekt een foto of document. Er is niets teruggezet.')
      notify('Even geduld: bestand ' + (i + 1) + ' van ' + files.length + ' wordt nagekeken…')
      const blob = await entry.getData(new BlobWriter())
      if ((await digest(blob)) !== key.split('.')[0] || (await upload(blob)) !== key)
        throw Error(
          'Een foto of document in de reservekopie is beschadigd of gewijzigd. Er is niets teruggezet.',
        )
    }
    if (!(await save(tree, 'Reservekopie teruggezet')))
      throw Error('Terugzetten is niet gelukt. Uw huidige concept is ongewijzigd.')
    notify('Teruggezet als concept. Kijk de bronnen en verhalen opnieuw na voor u publiceert.')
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
    notify('Even geduld…')
    try {
      await task()
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Dit bestand kan niet worden gelezen. Er is niets gewijzigd.',
      )
    } finally {
      working(false)
    }
  }
  return (
    <>
      <h2>Reservekopie</h2>
      <p>
        Een reservekopie is één bestand met alles erin: de personen, verhalen, foto’s, documenten en de
        instellingen van de website. Gaat er ooit iets mis, dan kunt u alles terugzetten.
      </p>
      <p>Maak er een gewoonte van: bijvoorbeeld elke maand, en altijd voor u een stamboombestand inleest.</p>
      <p className="ad-note">
        <LockKeyhole size={20} />
        De reservekopie bevat ook privégegevens van levende personen en is niet beveiligd met een wachtwoord.
        Bewaar ze dus op een veilige plaats en stuur ze niet zomaar door.
      </p>
      {archive && (
        <p>
          Ook het oorspronkelijke stamboombestand van het privéarchief zit erbij (origineel.ged). Als u later
          een reservekopie terugzet, blijft dat oorspronkelijke bestand ongewijzigd.
        </p>
      )}
      <button
        type="button"
        className="btn primary"
        disabled={busy}
        onClick={() => run(() => exportSite(tree, archive, notify))}
      >
        <Download size={18} /> Reservekopie downloaden
      </button>
      <p role="status">{status}</p>
      <h3>Een reservekopie terugzetten</h3>
      <p>
        Hiermee vervangt u het hele concept door de inhoud van een reservekopie. Gebruik alleen een kopie die
        u hier zelf hebt gedownload en die niet is aangepast. Bronnen en verhalen worden weer privé, ook als
        ze al online stonden. U krijgt eerst te zien wat erin zit en moet nog bevestigen.
      </p>
      <p>
        Wilt u alleen een recente fout ongedaan maken? Dat gaat eenvoudiger via{' '}
        <Link to="/beheer/geschiedenis">Vorige versies</Link>.
      </p>
      <label className="ad-field">
        Kies de reservekopie op uw computer (een ZIP-bestand)
        <input type="file" accept=".zip" disabled={busy} onChange={(e) => select(e.target.files?.[0])} />
      </label>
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
