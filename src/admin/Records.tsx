import { adminCopy as copy } from '../locales/nl/admin'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ChevronRight, LockKeyhole, Plus } from 'lucide-react'
import { simplify } from '../shared/format'
import * as t from '../locales/index.ts'
import { isPublished } from '../shared/visibility'
import { ContentEditor } from './ContentEditor'
import { PersonEditor } from './PersonEditor'
import { findPeople, individualName, lifetime, SearchBox, showable } from './fields'
import type { Section } from './AdministrationSections'

type Category = 'people' | 'sources' | 'stories'

export const groups = {
  people: { base: '/beheer/personen', title: t.common.persons, add: copy.addPerson },
  sources: { base: '/beheer/bronnen', title: copy.sources, add: copy.addSource },
  stories: { base: '/beheer/verhalen', title: t.common.stories, add: copy.writeStory },
}

export function Records({ kind, state, busy, save }: Section & { kind: Category }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  const { title, add, base } = groups[kind]
  const entries = state.draft[kind]
  const record = entries.find((item) => item.id === id)
  const editor = { tree: state.draft, busy, save, cancel: () => navigate(base + search) }
  const query = params.get('zoek') ?? ''
  const filter = params.get('filter') ?? 'all'
  const pageSize = 25
  const [limit, setLimit] = useState(pageSize)
  if (id) {
    if (!record && id !== 'nieuw')
      return (
        <Link to={base}>
          {copy.backTo}
          {title.toLowerCase()}
        </Link>
      )
    return kind === 'people' ? (
      <PersonEditor key={id} {...editor} current={record && 'first' in record ? record : undefined} />
    ) : (
      <ContentEditor
        key={id}
        {...editor}
        kind={kind}
        current={record && 'title' in record ? record : undefined}
      />
    )
  }
  const filtered =
    kind === 'people'
      ? findPeople(state.draft.people, query)
      : state.draft[kind].filter((item) => simplify(item.title).includes(simplify(query)))
  const rows = filtered.filter((item) => {
    const visible = 'first' in item ? showable(item) : isPublished(item)
    return filter === 'all' || (filter === 'public' ? visible : !visible)
  })
  function change(name: string, value: string) {
    if (value) params.set(name, value)
    else params.delete(name)
    const next = params.toString()
    navigate(next ? base + '?' + next : base, { replace: true })
    setLimit(pageSize)
  }
  return (
    <>
      <div className="ad-heading">
        <h2>{title}</h2>
        <Link className="btn primary" to={base + '/nieuw' + search}>
          <Plus size={19} />
          {add}
        </Link>
      </div>
      <div className="ad-controls">
        <SearchBox
          label={kind === 'people' ? copy.searchPerson : copy.searchTitle}
          value={query}
          change={(value) => change('zoek', value)}
        />
        <select
          aria-label={copy.visibilityFilter}
          value={filter}
          onChange={(event) => change('filter', event.target.value)}
        >
          <option value="all">{copy.all}</option>
          <option value="private">{copy.private}</option>
          <option value="public">{copy.approved}</option>
        </select>
      </div>
      <p role="status">
        {rows.length.toLocaleString('nl-BE')} {rows.length === 1 ? 'resultaat' : 'resultaten'}
      </p>
      <div className="ad-records">
        {rows.slice(0, limit).map((item) => {
          const isPerson = 'first' in item
          const visible = isPerson ? showable(item) : isPublished(item)
          return (
            <Link className="ad-record" key={item.id} to={base + '/' + encodeURIComponent(item.id) + search}>
              <span>
                <strong>{isPerson ? individualName(item) : item.title}</strong>
                <small>
                  {isPerson
                    ? [lifetime(item), item.birthPlace].filter(Boolean).join(' · ')
                    : 'place' in item
                      ? [item.date, item.place].filter(Boolean).join(' · ')
                      : ''}
                </small>
              </span>
              {!visible && (
                <small className="ad-private">
                  <LockKeyhole size={15} /> {copy.private}
                </small>
              )}
              <ChevronRight size={19} />
            </Link>
          )
        })}
      </div>
      {limit < rows.length && (
        <button type="button" className="btn" onClick={() => setLimit(limit + pageSize)}>
          {copy.more}
        </button>
      )}
    </>
  )
}
