import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { fullName } from '../../family/graph'
import { workshop } from '../../locales/nl/workshop'
import type { Person } from '../../model'
import { formatNumber, simplify } from '../../shared/format'
import { profile } from '../../ui/familyPaths'
import { formatDate } from '../bridge'
import type { Dataset } from '../codec'
import { deathReview, defaults, groups, validThresholds } from '../deathReview'

const copy = workshop.deathReview
export function DeathReview({ dataset, people }: { dataset: Dataset; people: ReadonlyMap<string, Person> }) {
  const [params, setParams] = useSearchParams()
  const [limit, setLimit] = useState(25)
  const years = params.get('years') ?? String(defaults.years)
  const lead = params.get('lead') ?? String(defaults.lead)
  const group = groups.find((g) => g === params.get('group')) ?? 'lead'
  const query = params.get('q') ?? ''
  const results = useMemo(
    () => deathReview(dataset, { years: Number(years), lead: Number(lead) }, new Date()),
    [dataset, years, lead],
  )
  const invalid = !validThresholds({ years: Number(years), lead: Number(lead) })
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
    setLimit(25)
  }
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of results) map.set(item.group, (map.get(item.group) ?? 0) + 1)
    return map
  }, [results])
  const indexed = useMemo(
    () =>
      results.flatMap((item) => {
        const person = people.get(item.id)
        return person ? [{ item, person, key: simplify(fullName(person) + ' ' + item.id) }] : []
      }),
    [results, people],
  )
  const needle = simplify(query.trim())
  const matches = useMemo(
    () =>
      indexed.filter(
        ({ item, key }) => item.group === group && (!needle || key.includes(needle)),
      ),
    [indexed, group, needle],
  )
  return (
    <section className="wk-deaths">
      <h2>{copy.title}</h2>
      <p>{copy.help}</p>
      <details>
        <summary>
          {copy.thresholds} · {years} / {lead}
        </summary>
        <div className="wk-pair">
          <label>
            {copy.years}
            <input
              type="number"
              min={100}
              max={150}
              value={years}
              onChange={(e) => change('years', e.target.value)}
            />
            <small>{copy.yearsHelp}</small>
          </label>
          <label>
            {copy.lead}
            <input
              type="number"
              min={1}
              max={Number(years) - 1}
              value={lead}
              onChange={(e) => change('lead', e.target.value)}
            />
          </label>
        </div>
        <button
          className="btn"
          type="button"
          onClick={() => {
            const next = new URLSearchParams(params)
            next.delete('years')
            next.delete('lead')
            setParams(next, { replace: true })
            setLimit(25)
          }}
        >
          {copy.reset}
        </button>
      </details>
      {invalid ? (
        <p role="alert">{copy.invalid}</p>
      ) : (
        <>
          <div className="wk-pair">
            <label>
              {copy.group}
              <select value={group} onChange={(e) => change('group', e.target.value)}>
                {groups.map((key) => (
                  <option key={key} value={key}>
                    {copy.labels[key]} ({formatNumber(counts.get(key) ?? 0)})
                  </option>
                ))}
              </select>
            </label>
            <label>
              {copy.search}
              <input type="search" value={query} onChange={(e) => change('q', e.target.value)} />
            </label>
          </div>
          <p role="status">{copy.shown(Math.min(limit, matches.length), matches.length)}</p>
          {matches.slice(0, limit).map(({ item, person }) => (
            <Link key={item.id} className="wk-row" to={profile(person)}>
              <strong>{fullName(person)}</strong>
              <span>{[copy.reason[group], ...item.evidence.map(formatDate)].join(' · ')}</span>
              <small>{item.id}</small>
            </Link>
          ))}
          {limit < matches.length && (
            <button className="btn" type="button" onClick={() => setLimit(limit + 25)}>
              {copy.more}
            </button>
          )}
          <p>{copy.excluded(dataset.people.length - results.length)}</p>
        </>
      )}
    </section>
  )
}
