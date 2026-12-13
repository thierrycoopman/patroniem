import { useState } from 'react'
import { adminCopy as copy, importText as text } from '../locales/nl/admin'
import { individualName, lifetime, uniqueId } from './fields'
import type { Decision, FamilyNames, Key, Review } from './merge'

export function Difference({
  review,
  choice,
  used,
  decide,
}: {
  review: Review
  choice?: Decision
  used: ReadonlySet<string>
  decide: (decision: Decision) => void
}) {
  const { person, prior, choices } = review
  const [id, setId] = useState(choice?.id ?? '')
  const [take, setTake] = useState(choice?.take ?? [])
  const local = choices.find((p) => p.id === id)
  const keys = (Object.keys(text.fields) as Key[]).filter(
    (key) => person[key] && person[key] !== local?.[key] && (!prior || person[key] !== prior[key]),
  )
  function display(key: Key, value?: string) {
    if (!value) return text.unknown
    if (key !== 'sex') return value
    return value === 'M' ? text.male : value === 'F' ? text.female : text.unknown
  }
  return (
    <>
      <h3>{individualName(person)}</h3>
      <p>
        {lifetime(person)} · {person.birthPlace || copy.unknownBirthPlace}
      </p>
      <fieldset>
        <legend>{copy.identifyPerson}</legend>
        {choices.map((candidate) => (
          <label className="ad-check" key={candidate.id}>
            <input
              type="radio"
              name="identity"
              checked={id === candidate.id}
              onChange={() => {
                setId(candidate.id)
                setTake([])
              }}
            />
            {individualName(candidate)} · {lifetime(candidate)} · {candidate.birthPlace}
            {review.matched.has(candidate.id) && copy.matchingSourceId}
            {used.has(candidate.id) && copy.usedTarget}
          </label>
        ))}
        <label className="ad-check">
          <input
            type="radio"
            name="identity"
            checked={!!id && !local}
            onChange={() => {
              setId(uniqueId())
              setTake([])
            }}
          />
          {copy.differentPerson}
        </label>
      </fieldset>
      <FamilyCompare
        incoming={review.family.incoming}
        previous={review.family.previous}
        current={review.family.local.get(id)}
      />
      {local && (
        <>
          <p>{copy.pickValues}</p>
          {keys.map((key) => (
            <fieldset key={key}>
              <legend>{text.fields[key]}</legend>
              {prior && (
                <small>
                  {copy.previousImport}
                  {display(key, prior[key])}
                </small>
              )}
              <p>
                {copy.inPatroniem}
                {display(key, local[key])}
              </p>
              <label className="ad-check">
                <input
                  type="checkbox"
                  checked={take.includes(key)}
                  onChange={(event) => {
                    setTake(event.target.checked ? [...take, key] : take.filter((k) => k !== key))
                  }}
                />
                {copy.preferIncoming}
                {display(key, person[key])}
              </label>
            </fieldset>
          ))}
          <p>{copy.mergeConsequences}</p>
        </>
      )}
      <button className="btn primary" disabled={!id || used.has(id)} onClick={() => decide({ id, take })}>
        {copy.saveChoice}
      </button>
    </>
  )
}

function FamilyCompare({
  incoming,
  previous,
  current,
}: {
  incoming: FamilyNames
  previous?: FamilyNames
  current?: FamilyNames
}) {
  const relationships = { parents: copy.parents, partners: copy.partners, children: copy.children }
  return (
    <details open>
      <summary>{copy.compareRelationships}</summary>
      <dl>
        {(Object.keys(relationships) as (keyof FamilyNames)[]).map((key) => (
          <div key={key}>
            <dt>{relationships[key]}</dt>
            {previous && (
              <dd>
                {copy.previousImport}
                {previous[key].join(', ') || text.unknown}
              </dd>
            )}
            {current && (
              <dd>
                {copy.inPatroniem}
                {current[key].join(', ') || text.unknown}
              </dd>
            )}
            <dd>
              {copy.inImportFile}
              {incoming[key].join(', ') || text.unknown}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
