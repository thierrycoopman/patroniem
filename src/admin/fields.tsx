import { useId, useState } from 'react'
import { Search, X } from 'lucide-react'
import type { Person, Tree } from '../model'
import { nl } from '../nl'

export type Save = (tree: Tree, label: string) => Promise<boolean>

export const individualName = (person: Person) =>
  [person.first, person.last].filter(Boolean).join(' ') || 'Naam onbekend'
export const lifetime = (person: Person) => [person.birth || '?', person.death || '?'].join(' – ')
export const showable = (person: Person) => person.status === 'deceased' && !person.private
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
  placeholder?: string
  list?: string
}
export function Field({ label, value, onChange, required, rows, hint, placeholder, list }: FieldProps) {
  const id = useId()
  const shared = {
    id,
    value: value ?? '',
    required,
    placeholder,
    'aria-describedby': hint ? id + '-hint' : undefined,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  }
  return (
    <div className="ad-field">
      <label htmlFor={id}>{label}</label>
      {hint && <small id={id + '-hint'}>{hint}</small>}
      {rows ? <textarea rows={rows} {...shared} /> : <input list={list} {...shared} />}
    </div>
  )
}

export function SearchBox({
  label,
  value,
  change,
  name,
}: {
  label: string
  value: string
  change: (value: string) => void
  name?: string
}) {
  return (
    <label className="ad-search">
      <Search size={19} aria-hidden />
      <input
        type="search"
        value={value}
        aria-label={name ?? label}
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
  hint,
  single = false,
}: {
  people: Person[]
  selected: string[]
  title: string
  change: (ids: string[]) => void
  exclude?: string[]
  hint?: string
  single?: boolean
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
      {hint && <small>{hint}</small>}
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
              className="ad-link"
              aria-label={name + ' weghalen'}
              title="De persoon zelf blijft bestaan. Alleen deze koppeling verdwijnt."
              onClick={() => change(selected.filter((other) => other !== id))}
            >
              <X size={17} /> Weghalen
            </button>
          </div>
        )
      })}
      <SearchBox
        label={
          single && selected.length
            ? 'Iemand anders kiezen: typ een naam of jaartal'
            : 'Typ een naam of jaartal om iemand toe te voegen'
        }
        name={title + ': zoek op naam of jaartal'}
        value={query}
        change={setQuery}
      />
      {query.trim() && (
        <div className="ad-suggestions">
          {!options.length && (
            <p>
              Niemand gevonden. Controleer de schrijfwijze. Staat de persoon nog niet in de stamboom? Voeg die
              dan eerst toe bij Personen.
            </p>
          )}
          {options.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                change([...selected, p.id])
                setQuery('')
              }}
            >
              {[individualName(p), lifetime(p), p.birthPlace].filter(Boolean).join(' · ')}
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
  label = nl.saveDraft,
}: {
  busy: boolean
  cancel: () => void
  label?: string
}) {
  return (
    <div className="ad-actions ad-sticky">
      <button className="btn primary" type="submit" disabled={busy}>
        {busy ? nl.busy : label}
      </button>
      <button className="btn" type="button" disabled={busy} onClick={cancel}>
        {nl.cancel}
      </button>
      <small>Bezoekers zien uw wijzigingen pas nadat u publiceert.</small>
    </div>
  )
}
