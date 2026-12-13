import { useState } from 'react'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import type { Story, Tree, MediaFile } from '../model'
import { Field, SearchBox } from './fields'
import { t } from '../locale/index.ts'
export async function upload(file: Blob) {
  const response = await fetch('/api/media/', { method: 'POST', body: file })
  if (!response.ok) throw Error(t.adminSite.media.uploadFailed)
  return (await response.json()).id as string
}

async function prepare(file: File): Promise<MediaFile> {
  if (
    file.size > 25 * 1024 * 1024 ||
    !['image/jpeg', 'image/webp', 'image/png', 'application/pdf'].includes(file.type)
  )
    throw Error(t.adminSite.media.unusable(file.name))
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
      (b) => (b ? resolve(b) : reject(Error(t.adminSite.media.cannotProcess))),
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
        setMessage(t.adminSite.media.adding(file.name))
        next.push(await prepare(file))
      }
      change(next)
      setMessage(t.adminSite.media.ready)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t.adminSite.media.cannotOpen)
    } finally {
      setLoading(false)
    }
  }
  return (
    <fieldset>
      <legend>{t.adminSite.media.filesLegend}</legend>
      <p>{t.adminSite.media.filesIntro}</p>
      {files.map((f, i) => (
        <div className="ad-paired" key={i}>
          {!f.view.endsWith('.pdf') && (
            <img loading="lazy" width="125" src={'/api/media/' + f.view} alt={f.caption} />
          )}
          <Field
            label={t.adminSite.media.caption(i + 1)}
            placeholder={t.adminSite.media.captionPlaceholder}
            value={f.caption}
            onChange={(caption) => change(files.map((item, n) => (i === n ? { ...item, caption } : item)))}
          />
          <a href={'/api/media/' + f.original} download>
            {t.adminSite.media.downloadOriginal}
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
        <h2>{t.adminSite.media.heading}</h2>
        <Link className="btn primary" to="/beheer/bronnen/nieuw">
          <Plus size={19} />
          {t.adminSite.media.add}
        </Link>
      </div>
      <p>{t.adminSite.media.intro}</p>
      <div className="ad-controls">
        <SearchBox label={t.adminSite.media.searchByTitle} value={query} change={search} />
        <select
          aria-label={t.adminSite.media.collection}
          value={group}
          onChange={(e) => select(e.target.value)}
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
        <input type="checkbox" checked={privateOnly} onChange={(e) => filter(e.target.checked)} />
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
          const image = preview ? '/api/media/' + preview.view : s.image
          return (
            <Link key={s.id} to={'/beheer/bronnen/' + encodeURIComponent(s.id)}>
              {image ? <img loading="lazy" src={image} alt="" /> : <b>{t.adminSite.media.pdf}</b>}
              <strong>{s.title}</strong>
              <small>{s.approved ? t.common.visible : t.adminSite.media.privateToReview}</small>
            </Link>
          )
        })}
      </div>
      {items.length > limit && (
        <button className="btn" onClick={() => more(limit + 24)}>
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
  return (
    <details>
      <summary>{t.adminSite.media.relatedSummary}</summary>
      <p>{t.adminSite.media.relatedIntro}</p>
      <SearchBox label={t.adminSite.media.searchSource} value={filter} change={set} />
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
      <h3>{t.common.branches}</h3>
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
