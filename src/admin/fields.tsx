import { useId, useState } from 'react'
import { Search, X } from 'lucide-react'
import type { Person, Tree } from '../model'
import { adminText } from '../locales/nl/admin'
import { simplify } from '../shared/format'
import * as t from '../locales/index.ts'

export type Save = (tree: Tree, label: string) => Promise<boolean>

export const individualName = (person: Person) =>
  [person.first, person.last].filter(Boolean).join(' ') || t.admin.nameUnknown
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
  placeholder?: string
  list?: string
  invalid?: boolean
  error?: string
  maxLength?: number
}
export function Field({
  label,
  value,
  onChange,
  required,
  rows,
  hint,
  placeholder,
  list,
  invalid,
  error,
  maxLength,
}: FieldProps) {
  const id = useId()
  const descriptions = [hint && id + '-hint', error && id + '-error'].filter(Boolean).join(' ')
  const shared = {
    id,
    value: value ?? '',
    required,
    placeholder,
    maxLength,
    'aria-invalid': invalid || undefined,
    'aria-describedby': descriptions || undefined,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  }
  return (
    <div className="ad-field">
      <label htmlFor={id}>
        {label}
        {required && <span className="ad-required"> {t.common.required}</span>}
      </label>
      {hint && <small id={id + '-hint'}>{hint}</small>}
      {rows ? <textarea rows={rows} {...shared} /> : <input list={list} {...shared} />}
      {error && (
        <small id={id + '-error'} role="alert">
          {error}
        </small>
      )}
    </div>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<{ value: string; label: string }>
  hint?: string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="ad-field">
      <label htmlFor={id}>{label}</label>
      {hint && <small id={id + '-hint'}>{hint}</small>}
      <select
        id={id}
        value={value}
        disabled={disabled}
        aria-describedby={hint ? id + '-hint' : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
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
      <h3 className="ad-sub">{title}</h3>
      {hint && <small>{hint}</small>}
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
              aria-label={t.admin.picker.removeNamed(name)}
              title={t.admin.picker.removeTitle}
              onClick={() => change(selected.filter((other) => other !== id))}
            >
              <X size={17} /> {t.admin.picker.remove}
            </button>
          </div>
        )
      })}
      <SearchBox label={adminText.searchPeople(title)} value={query} change={setQuery} />
      {query.trim() && (
        <div className="ad-suggestions">
          {!options.length && <p>{t.admin.picker.nobody}</p>}
          {options.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                change(single ? [p.id] : [...selected, p.id])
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
  error,
}: {
  busy: boolean
  cancel: () => void
  label?: string
  error?: string
}) {
  // The message sits in the save bar, which is always on screen, so it is seen where the button was pressed.
  return (
    <div className="ad-actions ad-sticky">
      {error && <p role="alert">{error}</p>}
      <button className="btn primary" type="submit" disabled={busy}>
        {busy ? t.common.busy : label}
      </button>
      <button className="btn" type="button" disabled={busy} onClick={cancel}>
        {t.common.cancel}
      </button>
      <small>{t.admin.form.publishReminder}</small>
    </div>
  )
}
