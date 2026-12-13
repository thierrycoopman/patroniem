import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { formatWorkshopError, workshop } from '../../locales/nl/workshop.ts'
import { simplify } from '../../shared/format.ts'
import { content, type Dataset, type Field, first, write } from '../codec.ts'
import { evidence } from '../operations.ts'

const copy = workshop.people
const pageSize = 8

type SearchRow = { person: Field; name: string; details: string; text: string }
const peopleIndex = new WeakMap<Dataset, SearchRow[]>()

export function displayName(person: Field, tree: Dataset) {
  return content(first(person, 'NAME'), tree.version).replaceAll('/', '').trim() || copy.noName
}

function indexPeople(tree: Dataset) {
  const cached = peopleIndex.get(tree)
  if (cached) return cached

  const rows = tree.people.map((person) => {
    const name = displayName(person, tree)
    const details = evidence(person, tree)
    return { person, name, details, text: simplify([name, details, person.id].join(' ')) }
  })
  peopleIndex.set(tree, rows)
  return rows
}

function serializeField(field: Field) {
  try {
    return { text: write([field]) }
  } catch (reason) {
    return { error: formatWorkshopError(reason) }
  }
}

function RawText({ field }: { field: Field }) {
  const serialized = serializeField(field)
  return serialized.error ? <p role="alert">{serialized.error}</p> : <pre>{serialized.text}</pre>
}

export function RawField({ field, summary }: { field: Field; summary: string }) {
  const [open, setOpen] = useState(false)
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{summary}</summary>
      {open && <RawText field={field} />}
    </details>
  )
}

export function PeopleList({
  tree,
  choose,
  omit,
  only,
}: {
  tree: Dataset
  choose?: (person: Field) => void
  omit?: Field
  only?: ReadonlySet<string>
}) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const deferredQuery = useDeferredValue(query)
  const selectable = !!choose
  const rows = useMemo(() => {
    const term = simplify(deferredQuery)
    return indexPeople(tree).filter(
      ({ person, text }) =>
        person !== omit &&
        (!only || only.has(person.id)) &&
        (!selectable || !!person.id) &&
        text.includes(term),
    )
  }, [tree, omit, only, deferredQuery, selectable])
  const pages = Math.ceil(rows.length / pageSize)
  const current = Math.max(0, Math.min(page, pages - 1))

  return (
    <div className="wk-people">
      <input
        type="search"
        aria-label={copy.search}
        placeholder={copy.placeholder}
        value={query}
        onChange={(event) => {
          setPage(0)
          setQuery(event.currentTarget.value)
        }}
      />
      {!rows.length && <p>{copy.none}</p>}
      <div aria-busy={deferredQuery !== query}>
        {rows.slice(current * pageSize, (current + 1) * pageSize).map(({ person, name, details }) => {
          const key = person.id + ':' + person.line
          const row = (
            <>
              <strong>{name}</strong>
              <span>{details}</span>
              <small>{person.id || copy.line(person.line)}</small>
              <ChevronRight size={18} />
            </>
          )
          return choose ? (
            <button type="button" className="wk-row" key={key} onClick={() => choose(person)}>
              {row}
            </button>
          ) : (
            <PersonDetails key={key} person={person}>
              {row}
            </PersonDetails>
          )
        })}
      </div>
      {pages > 1 && (
        <div className="wk-actions">
          <button type="button" className="btn" disabled={!current} onClick={() => setPage(current - 1)}>
            {copy.previous}
          </button>
          <span>{copy.page(current + 1, pages)}</span>
          <button
            type="button"
            className="btn"
            disabled={current + 1 === pages}
            onClick={() => setPage(current + 1)}
          >
            {copy.next}
          </button>
        </div>
      )}
    </div>
  )
}

function PersonDetails({ person, children }: { person: Field; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="wk-row">{children}</summary>
      {open && <RawText field={person} />}
    </details>
  )
}

export function PersonCard({ tree, person, clear }: { tree: Dataset; person: Field; clear?: () => void }) {
  return (
    <div className="wk-person">
      <strong>{displayName(person, tree)}</strong>
      <span>
        {evidence(person, tree)} {person.id}
      </span>
      {clear && (
        <button type="button" className="btn" onClick={clear}>
          {copy.another}
        </button>
      )}
      <RawField field={person} summary={copy.raw} />
    </div>
  )
}
