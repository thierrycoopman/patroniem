import { useState } from 'react'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import * as t from '../locales/index.ts'
import { mediaText as text } from '../locales/nl/admin'
import type { Tree } from '../model'
import { effectiveCollectionId } from '../shared/collections'
import { simplify } from '../shared/format'
import { safeImageUrl } from '../shared/urls'
import { isPublished } from '../shared/visibility'
import { SearchBox } from './fields'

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
      (!privateOnly || !isPublished(s)) &&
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
              <small>{isPublished(s) ? text.checked : text.privateReview}</small>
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
