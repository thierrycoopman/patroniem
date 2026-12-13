import { useState } from 'react'
import { Search, X } from 'lucide-react'
import type { Person, Tree } from '../model'

export type Save = (tree: Tree, label: string) => Promise<boolean>

export const individualName = (person: Person) =>
  [person.first, person.last].filter(Boolean).join(' ') || 'Naam onbekend'
export const lifetime = (person: Person) => [person.birth || '?', person.death || '?'].join(' – ')
export const showable = (person: Person) =>
  person.status === 'deceased' && !person.private && !person.withdrawn
export const uniqueId = () => 'p-' + crypto.randomUUID()
export const simplify = (value: string) =>
  value.toLocaleLowerCase('nl').normalize('NFD').replace(/\p{M}/gu, '')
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
}
export function Field({ label, value, onChange, required, rows, hint }: FieldProps) {
  return (
    <label className="ad-field">
      {label}
      {rows ? (
        <textarea
          rows={rows}
          value={value ?? ''}
          required={required}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input value={value ?? ''} required={required} onChange={(event) => onChange(event.target.value)} />
      )}
      {hint && <small>{hint}</small>}
    </label>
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
              {name} {person && <small>{lifetime(person)}</small>}
            </span>
            <button
              type="button"
              className="ad-icon"
              aria-label={name + ' loskoppelen'}
              onClick={() => change(selected.filter((other) => other !== id))}
            >
              <X size={19} />
            </button>
          </div>
        )
      })}
      <SearchBox label={title + ' zoeken op naam of jaar'} value={query} change={setQuery} />
      {query.trim() && (
        <div className="ad-suggestions">
          {!options.length && <p>Geen andere persoon gevonden.</p>}
          {options.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                change([...selected, p.id])
                setQuery('')
              }}
            >
              {individualName(p)} · {lifetime(p)} {p.birthPlace}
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
  label = 'Concept opslaan',
}: {
  busy: boolean
  cancel: () => void
  label?: string
}) {
  return (
    <div className="ad-actions">
      <button className="btn primary" type="submit" disabled={busy}>
        {busy ? 'Bezig…' : label}
      </button>
      <button className="btn" type="button" disabled={busy} onClick={cancel}>
        Annuleren
      </button>
    </div>
  )
}
