import { useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Story, Tree, MediaFile } from '../model'
import { mediaText as text } from '../locales/nl/admin'
import { effectiveCollectionId } from '../shared/collections'
import { formatNumber, plural, simplify } from '../shared/format'
import { isValidMediaKey, safeImageUrl } from '../shared/urls'
import { Field, SearchBox } from './fields'
import { imageTypes, mediaLimit, resizedImage, upload } from './media'

async function prepare(file: File): Promise<MediaFile> {
  if (file.size > mediaLimit || ![...imageTypes, 'application/pdf'].includes(file.type))
    throw Error(text.fileLimit)
  if (file.type === 'application/pdf') return { view: await upload(file), caption: '' }
  let display: Blob
  try {
    display = await resizedImage(file, 1550)
  } catch {
    throw Error(text.decodeFailed)
  }
  const original = await upload(file)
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
  const [error, setError] = useState('')
  const running = useRef(false)
  async function select(selected: File[]) {
    if (!selected.length || loading || running.current) return
    running.current = true
    setLoading(true)
    setError('')
    const completed: MediaFile[] = []
    try {
      for (const file of selected) {
        setMessage(text.uploadProgress(file.name))
        completed.push(await prepare(file))
      }
      setMessage(text.filesReady)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : text.decodeFailed)
      setMessage(completed.length ? text.partial : '')
    } finally {
      if (completed.length) change([...files, ...completed])
      running.current = false
      setLoading(false)
    }
  }
  return (
    <fieldset>
      <legend>{text.files}</legend>
      <p>{text.documentHint}</p>
      {files.map((f, i) => (
        <div className="ad-paired" key={i}>
          {isValidMediaKey(f.view) && !f.view.endsWith('.pdf') && (
            <img loading="lazy" width="125" src={'/api/media/' + f.view} alt={f.caption} />
          )}
          <Field
            label={text.caption(i + 1)}
            value={f.caption}
            onChange={(caption) => change(files.map((item, n) => (i === n ? { ...item, caption } : item)))}
          />
          <a href={'/api/media/' + (f.original ?? f.view)} download>
            {f.original ? text.original : text.download}
          </a>
          <button type="button" className="btn" onClick={() => change(files.filter((_, n) => n !== i))}>
            {text.detach}
          </button>
        </div>
      ))}
      <label className="ad-field">
        {text.addFiles}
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
      {error && <p role="alert">{error}</p>}
    </fieldset>
  )
}

export function MediaLibrary({ tree }: { tree: Tree }) {
  const [query, search] = useState('')
  const [limit, more] = useState(24)
  const [group, select] = useState('')
  const [privateOnly, filter] = useState(false)
  const normalized = simplify(query)
  const items = tree.sources.filter(
    (s) =>
      (s.files?.length || s.image) &&
      (!group || group === effectiveCollectionId(s, tree.site.collections)) &&
      (!privateOnly || !s.approved || s.withdrawn) &&
      simplify(s.title).includes(normalized),
  )
  return (
    <>
      <div className="ad-heading">
        <h2>{text.library}</h2>
        <Link className="btn primary" to="/beheer/bronnen/nieuw">
          {text.addFile}
        </Link>
      </div>
      <p>{text.checkConsent}</p>
      <div className="ad-controls">
        <SearchBox label={text.searchTitle} value={query} change={search} />
        <select aria-label={text.collection} value={group} onChange={(e) => select(e.target.value)}>
          <option value="">{text.allCollections}</option>
          {tree.site.collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <label className="ad-check">
        <input type="checkbox" checked={privateOnly} onChange={(e) => filter(e.target.checked)} />
        {text.needsReview}
      </label>
      <p role="status">
        {formatNumber(items.length)} {plural(items.length, text.result, text.results)}
      </p>
      <div className="media-grid">
        {items.slice(0, limit).map((s) => {
          const preview = s.files?.find((f) => !f.view.endsWith('.pdf'))
          const image = safeImageUrl(preview ? '/api/media/' + preview.view : s.image)
          return (
            <Link key={s.id} to={'/beheer/bronnen/' + encodeURIComponent(s.id)}>
              {image ? <img loading="lazy" src={image} alt="" /> : <b>PDF</b>}
              <strong>{s.title}</strong>
              <small>{s.approved && !s.withdrawn ? text.checked : text.privateReview}</small>
            </Link>
          )
        })}
      </div>
      {items.length > limit && (
        <button className="btn" onClick={() => more(limit + 24)}>
          {text.more}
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
  const [limit, setLimit] = useState(18)
  const selected = new Set(story.relatedSources ?? [])
  const linked = tree.sources.filter((source) => selected.has(source.id))
  const query = simplify(filter)
  const available = tree.sources.filter(
    (source) => !selected.has(source.id) && simplify(source.title).includes(query),
  )
  function checkbox(source: Tree['sources'][number], checked: boolean) {
    return (
      <label key={source.id} className="ad-check">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) =>
            change({
              relatedSources: event.target.checked
                ? [...selected, source.id]
                : [...selected].filter((id) => id !== source.id),
            })
          }
        />
        {source.title}
      </label>
    )
  }
  return (
    <details>
      <summary>{text.connect}</summary>
      {!!linked.length && (
        <fieldset>
          <legend>{text.connectedSources}</legend>
          {linked.map((source) => checkbox(source, true))}
        </fieldset>
      )}
      <fieldset>
        <legend>{text.matchingSources}</legend>
        <SearchBox
          label={text.findSource}
          value={filter}
          change={(value) => {
            set(value)
            setLimit(18)
          }}
        />
        {available.slice(0, limit).map((source) => checkbox(source, false))}
        {available.length > limit && (
          <button className="btn" type="button" onClick={() => setLimit(limit + 18)}>
            {text.more}
          </button>
        )}
      </fieldset>
      <h3>{text.branches}</h3>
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
          {b.title} {b.place}
        </label>
      ))}
    </details>
  )
}
