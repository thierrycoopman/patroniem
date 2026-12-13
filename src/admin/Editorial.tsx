import { useState } from 'react'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import type { Story, Tree, MediaFile } from '../model'
import { Field, SearchBox } from './fields'
import { nl } from '../nl'
export async function upload(file: Blob) {
  const response = await fetch('/api/media/', { method: 'POST', body: file })
  if (!response.ok)
    throw Error(
      'Het bestand is niet toegevoegd. Controleer uw internetverbinding en probeer het opnieuw. Lukt het nog niet? Meld u dan af en opnieuw aan.',
    )
  return (await response.json()).id as string
}

async function prepare(file: File): Promise<MediaFile> {
  if (
    file.size > 25 * 1024 * 1024 ||
    !['image/jpeg', 'image/webp', 'image/png', 'application/pdf'].includes(file.type)
  )
    throw Error(
      '‘' +
        file.name +
        '’ kan niet worden gebruikt. Kies een foto (JPG, PNG of WebP) of een PDF, tot 25 MB per bestand.',
    )
  const original = await upload(file)
  if (original.endsWith('.pdf')) return { original, view: original, caption: '' }
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 1550 / Math.max(bitmap.width, bitmap.height))
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const display = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) =>
        b ? resolve(b) : reject(Error('Deze foto kan niet worden verwerkt. Probeer een ander bestand.')),
      'image/webp',
      0.84,
    ),
  )
  return { original, view: await upload(display), caption: '' }
}
export function Files({
  files = [],
  change,
  loading,
  setLoading,
}: {
  files?: MediaFile[]
  change: (files: MediaFile[]) => void
  loading: boolean
  setLoading: (active: boolean) => void
}) {
  const [message, setMessage] = useState('')
  async function select(selected: File[]) {
    setLoading(true)
    try {
      const next = [...files]
      for (const file of selected) {
        setMessage('Even geduld: ‘' + file.name + '’ wordt toegevoegd…')
        next.push(await prepare(file))
      }
      change(next)
      setMessage('Bestanden klaar. Kies onderaan Concept opslaan om ze te bewaren.')
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : 'Dit bestand kan niet worden geopend. Probeer een ander bestand.',
      )
    } finally {
      setLoading(false)
    }
  }
  return (
    <fieldset>
      <legend>Foto’s of scans van dit document</legend>
      <p>
        Voeg de foto of scan toe. Heeft één document meer kanten, zoals de voor- en achterkant van een
        bidprentje? Voeg ze dan hier samen toe. Maak voor elk ander document een aparte bron.
      </p>
      {files.map((f, i) => (
        <div className="ad-paired" key={i}>
          {!f.view.endsWith('.pdf') && (
            <img loading="lazy" width="125" src={'/api/media/' + f.view} alt={f.caption} />
          )}
          <Field
            label={'Bijschrift ' + (i + 1)}
            placeholder="Wat is hierop te zien?"
            value={f.caption}
            onChange={(caption) => change(files.map((item, n) => (i === n ? { ...item, caption } : item)))}
          />
          <a href={'/api/media/' + f.original} download>
            Origineel downloaden
          </a>
          <button type="button" className="btn" onClick={() => change(files.filter((_, n) => n !== i))}>
            Weghalen
          </button>
        </div>
      ))}
      <label className="ad-field">
        Bestanden kiezen op uw computer (foto of PDF, tot 25 MB per bestand)
        <input
          type="file"
          multiple
          disabled={loading}
          accept="image/png,image/webp,image/jpeg,application/pdf"
          onChange={(e) => {
            void select(Array.from(e.target.files ?? []))
            e.target.value = ''
          }}
        />
      </label>
      <p role="status">{message}</p>
    </fieldset>
  )
}

export function MediaLibrary({ tree }: { tree: Tree }) {
  const [query, search] = useState('')
  const [limit, more] = useState(24)
  const [group, select] = useState('')
  const [privateOnly, filter] = useState(false)
  const items = tree.sources.filter(
    (s) =>
      (s.files?.length || s.image) &&
      (!group || group === s.collectionId) &&
      (!privateOnly || !s.approved) &&
      s.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  )
  return (
    <>
      <div className="ad-heading">
        <h2>Foto’s en documenten</h2>
        <Link className="btn primary" to="/beheer/bronnen/nieuw">
          <Plus size={19} />
          Foto of document toevoegen
        </Link>
      </div>
      <p>
        Alle foto’s, akten, bidprentjes en andere documenten die u hebt toegevoegd. Kies een afbeelding om de
        beschrijving aan te passen, personen te koppelen of te kiezen of bezoekers ze mogen zien.
      </p>
      <div className="ad-controls">
        <SearchBox label="Zoek op titel" value={query} change={search} />
        <select aria-label="Verzameling" value={group} onChange={(e) => select(e.target.value)}>
          <option value="">Alle verzamelingen</option>
          {tree.site.collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <label className="ad-check">
        <input type="checkbox" checked={privateOnly} onChange={(e) => filter(e.target.checked)} />
        Alleen tonen wat nog privé is
      </label>
      <p role="status">
        {items.length
          ? items.length.toLocaleString('nl-BE') + (items.length === 1 ? ' bestand' : ' bestanden')
          : query || group || privateOnly
            ? 'Niets gevonden. Pas uw zoekterm of keuze aan.'
            : 'Er zijn nog geen foto’s of documenten. Kies ‘Foto of document toevoegen’ om te beginnen.'}
      </p>
      <div className="media-grid">
        {items.slice(0, limit).map((s) => {
          const preview = s.files?.find((f) => !f.view.endsWith('.pdf'))
          const image = preview ? '/api/media/' + preview.view : s.image
          return (
            <Link key={s.id} to={'/beheer/bronnen/' + encodeURIComponent(s.id)}>
              {image ? <img loading="lazy" src={image} alt="" /> : <b>PDF</b>}
              <strong>{s.title}</strong>
              <small>{s.approved ? nl.visible : nl.private + ' · nog na te kijken'}</small>
            </Link>
          )
        })}
      </div>
      {items.length > limit && (
        <button className="btn" onClick={() => more(limit + 24)}>
          Volgende {Math.min(24, items.length - limit)} tonen
        </button>
      )}
    </>
  )
}

export function Related({
  tree,
  story,
  change,
}: {
  tree: Tree
  story: Story
  change: (patch: Partial<Story>) => void
}) {
  const [filter, set] = useState('')
  return (
    <details>
      <summary>Bronnen en familietakken verbinden</summary>
      <p>
        Hoort er een foto of document bij dit verhaal? Vink het aan: bezoekers vinden het dan onder het
        verhaal.
      </p>
      <SearchBox label="Zoek een bron op titel" value={filter} change={set} />
      {tree.sources
        .filter(
          (s) => story.relatedSources?.includes(s.id) || s.title.toLowerCase().includes(filter.toLowerCase()),
        )
        .sort(
          (a, b) =>
            Number(!!story.relatedSources?.includes(b.id)) - Number(!!story.relatedSources?.includes(a.id)),
        )
        .slice(0, 18)
        .map((s) => (
          <label key={s.id} className="ad-check">
            <input
              type="checkbox"
              checked={story.relatedSources?.includes(s.id) ?? false}
              onChange={(e) =>
                change({
                  relatedSources: e.target.checked
                    ? [...(story.relatedSources ?? []), s.id]
                    : story.relatedSources?.filter((id) => id !== s.id),
                })
              }
            />
            {s.title}
          </label>
        ))}
      <h3>Familietakken</h3>
      {tree.site.branches?.map((b) => (
        <label key={b.id} className="ad-check">
          <input
            type="checkbox"
            checked={story.branches?.includes(b.id) ?? false}
            onChange={(e) =>
              change({
                branches: e.target.checked
                  ? [...(story.branches ?? []), b.id]
                  : story.branches?.filter((id) => id !== b.id),
              })
            }
          />
          {[b.title, b.place].filter(Boolean).join(' · ')}
        </label>
      ))}
    </details>
  )
}
