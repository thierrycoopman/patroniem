import { useId, useState } from 'react'
import { Search, X } from 'lucide-react'
import type { Person, Tree } from '../model'
import { adminText } from '../locales/nl/admin'
import { simplify } from '../shared/format'

export type Save = (tree: Tree, label: string) => Promise<boolean>

export const individualName = (person: Person) =>
  [person.first, person.last].filter(Boolean).join(' ') || adminText.unknownName
export const lifetime = (person: Person) => [person.birth || '?', person.death || '?'].join(' – ')
export const showable = (person: Person) =>
  person.status === 'deceased' && !person.private && !person.withdrawn
export const uniqueId = () => 'p-' + crypto.randomUUID()
export function findPeople(people: Person[], query: string) {
  const words = simplify(query).split(/\s+/).filter(Boolean)
  if (!words.length) return people
  return people.filter((person) => {
    const key = simplify(
      [person.first, person.last, person.birthPlace, person.birth, person.id, ...(person.aliases ?? [])].join(
        ' ',
      ),
    )
    return words.every((word) => key.includes(word))
  })
}

type FieldProps = {
  label: string
  value?: string
  onChange: (value: string) => void
  required?: boolean
  rows?: number
  hint?: string
  list?: string
}
export function Field({ label, value, onChange, required, rows, hint, list }: FieldProps) {
  const inputId = useId()
  const hintId = hint ? inputId + '-hint' : undefined
  return (
    <div className="ad-field">
      <label htmlFor={inputId}>{label}</label>
      {rows ? (
        <textarea
          id={inputId}
          rows={rows}
          aria-describedby={hint ? hintId : undefined}
          value={value ?? ''}
          required={required}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          id={inputId}
          list={list}
          aria-describedby={hint ? hintId : undefined}
          value={value ?? ''}
          required={required}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint && <small id={hintId}>{hint}</small>}
    </div>
  )
}

export function SearchBox({
  label,
  value,
  change,
}: {
  label: string
  value: string
  change: (value: string) => void
}) {
  return (
    <label className="ad-search">
      <Search size={19} aria-hidden />
      <input
        type="search"
        value={value}
        aria-label={label}
        placeholder={label}
        onChange={(event) => change(event.target.value)}
      />
    </label>
  )
}

export function PeoplePicker({
  people,
  selected,
  title,
  change,
  exclude = [],
}: {
  people: Person[]
  selected: string[]
  title: string
  change: (ids: string[]) => void
  exclude?: string[]
}) {
  const [query, setQuery] = useState('')
  const options = query.trim()
    ? findPeople(people, query)
        .filter((p) => !selected.includes(p.id) && !exclude.includes(p.id))
        .slice(0, 8)
    : []
  return (
    <div className="ad-picker">
      <h4>{title}</h4>
      {selected.map((id) => {
        const person = people.find((p) => p.id === id)
        const name = person ? individualName(person) : id
        return (
          <div key={id} className="ad-paired">
            <span>
              {name}{' '}
              {person && (
                <small>
                  {lifetime(person)}{' '}
                  {!showable(person) && <span className="ad-private">{adminText.private}</span>}
                </small>
              )}
            </span>
            <button
              type="button"
              className="ad-icon"
              aria-label={adminText.detachPerson(name)}
              onClick={() => change(selected.filter((other) => other !== id))}
            >
              <X size={19} />
            </button>
          </div>
        )
      })}
      <SearchBox label={adminText.searchPeople(title)} value={query} change={setQuery} />
      {query.trim() && (
        <div className="ad-suggestions">
          {!options.length && <p>{adminText.noPeopleFound}</p>}
          {options.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                change([...selected, p.id])
                setQuery('')
              }}
            >
              {individualName(p)} · {lifetime(p)} {p.birthPlace}{' '}
              {!showable(p) && <span className="ad-private">{adminText.private}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function FormActions({
  busy,
  cancel,
  label = adminText.saveDraft,
}: {
  busy: boolean
  cancel: () => void
  label?: string
}) {
  return (
    <div className="ad-actions">
      <button className="btn primary" type="submit" disabled={busy}>
        {busy ? adminText.busy : label}
      </button>
      <button className="btn" type="button" disabled={busy} onClick={cancel}>
        {adminText.cancel}
      </button>
    </div>
  )
}
