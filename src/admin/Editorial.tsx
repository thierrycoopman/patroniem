import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import type { Story, Tree, MediaFile } from '../model'
import { mediaText as text } from '../locales/nl/admin'
import { effectiveCollectionId } from '../shared/collections'
import { simplify } from '../shared/format'
import * as t from '../locales/index.ts'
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
  const latestFiles = useRef(files)
  useEffect(() => {
    latestFiles.current = files
  }, [files])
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
      if (completed.length) change([...latestFiles.current, ...completed])
      running.current = false
      setLoading(false)
    }
  }
  return (
    <fieldset>
      <legend>{t.adminSite.media.filesLegend}</legend>
      <p>{t.adminSite.media.filesIntro}</p>
      {files.map((f, i) => (
        <div className="ad-paired" key={f.view + '-' + (f.original ?? '') + '-' + i}>
          {isValidMediaKey(f.view) && !f.view.endsWith('.pdf') && (
            <img loading="lazy" width="125" src={'/api/media/' + f.view} alt={f.caption} />
          )}
          <Field
            label={t.adminSite.media.caption(i + 1)}
            placeholder={t.adminSite.media.captionPlaceholder}
            value={f.caption}
            onChange={(caption) => change(files.map((item, n) => (i === n ? { ...item, caption } : item)))}
          />
          <a href={'/api/media/' + (f.original ?? f.view)} download>
            {f.original ? text.original : text.download}
          </a>
          <button type="button" className="btn" onClick={() => change(files.filter((_, n) => n !== i))}>
            {t.adminSite.media.remove}
          </button>
        </div>
      ))}
      <label className="ad-field">
        {t.adminSite.media.chooseFiles}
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
        <h2>{t.adminSite.media.heading}</h2>
        <Link className="btn primary" to="/beheer/bronnen/nieuw">
          <Plus size={19} />
          {t.adminSite.media.add}
        </Link>
      </div>
      <p>{t.adminSite.media.intro}</p>
      <div className="ad-controls">
        <SearchBox
          label={t.adminSite.media.searchByTitle}
          value={query}
          change={(value) => {
            search(value)
            more(24)
          }}
        />
        <select
          aria-label={t.adminSite.media.collection}
          value={group}
          onChange={(e) => {
            select(e.target.value)
            more(24)
          }}
        >
          <option value="">{t.adminSite.media.allCollections}</option>
          {tree.site.collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <label className="ad-check">
        <input
          type="checkbox"
          checked={privateOnly}
          onChange={(e) => {
            filter(e.target.checked)
            more(24)
          }}
        />
        {t.adminSite.media.privateOnly}
      </label>
      <p role="status">
        {items.length
          ? t.adminSite.media.count(items.length)
          : query || group || privateOnly
            ? t.adminSite.media.nothingFound
            : t.adminSite.media.empty}
      </p>
      <div className="media-grid">
        {items.slice(0, limit).map((s) => {
          const preview = s.files?.find((f) => !f.view.endsWith('.pdf'))
          const image = safeImageUrl(preview ? '/api/media/' + preview.view : s.image)
          return (
            <Link key={s.id} to={'/beheer/bronnen/' + encodeURIComponent(s.id)}>
              {image ? <img loading="lazy" src={image} alt="" /> : <b>{t.adminSite.media.pdf}</b>}
              <strong>{s.title}</strong>
              <small>{s.approved && !s.withdrawn ? text.checked : text.privateReview}</small>
            </Link>
          )
        })}
      </div>
      {items.length > limit && (
        <button type="button" className="btn" onClick={() => more(limit + 24)}>
          {t.adminSite.media.showNext(Math.min(24, items.length - limit))}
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
          {[b.title, b.place].filter(Boolean).join(' · ')}
        </label>
      ))}
    </details>
  )
}
