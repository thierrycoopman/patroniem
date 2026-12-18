import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { fullName, lifespan } from '../family/graph'
import { discovery, visitor } from '../locales/nl/visitor'
import type { Person } from '../model'
import { profile } from '../ui/familyPaths'
import { usePreviewHref } from '../ui/preview'
import { Portrait } from '../ui/Portrait'
import type { Graph } from '../family/graph'

const pageSize = 25

export function Results({
  people,
  graph,
  embedded = false,
  showPortraits = true,
}: {
  people: Person[]
  graph: Graph
  embedded?: boolean
  showPortraits?: boolean
}) {
  const href = usePreviewHref()
  const [params, setParams] = useSearchParams()
  const pageCount = Math.ceil(people.length / pageSize)
  const page = Math.max(1, Math.min(pageCount, Math.floor(Number(params.get('pagina')) || 1)))
  const [picked, setPicked] = useState<string[]>([])
  const chosen = picked.flatMap((id) => {
    const person = graph.people.get(id)
    return person ? [person] : []
  })
  const Heading = embedded ? 'h3' : 'h2'
  function go(to: number) {
    const next = new URLSearchParams(params)
    next.set('pagina', String(to))
    setParams(next)
    window.scrollTo(0, 0)
  }

  if (!people.length) {
    const isPreview = params.get('preview') === '1'
    return (
      <p>
        {discovery.noPeople}{' '}
        <Link to={isPreview ? '?preview=1' : '.'}>{discovery.clearFilters}</Link>
      </p>
    )
  }
  return (
    <>
      <div className="section-title">
        <Heading>{visitor.countPeople(people.length)}</Heading>
        <small>{discovery.compareTwo}</small>
      </div>
      {chosen.length > 0 && (
        <div className="comparison">
          {chosen.map((person) => (
            <div key={person.id} className="card">
              <Link className="link" to={href(profile(person))}>
                {fullName(person)}
              </Link>
              {[person.birth, person.birthPlace].some(Boolean) && (
                <p>{[person.birth, person.birthPlace].filter(Boolean).join(' · ')}</p>
              )}
              {[person.death, person.deathPlace].some(Boolean) && (
                <p>{[person.death, person.deathPlace].filter(Boolean).join(' · ')}</p>
              )}
              <p>
                {discovery.parents}:{' '}
                {graph.parentsOf(person).map(fullName).join(', ') ||
                  discovery.unknown.toLocaleLowerCase('nl')}
              </p>
              <p>
                {discovery.partner}:{' '}
                {graph.partnersOf(person).map(fullName).join(', ') ||
                  discovery.unknown.toLocaleLowerCase('nl')}
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => setPicked(picked.filter((id) => id !== person.id))}
              >
                {discovery.remove}
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="resultlist">
        <div className="resulthead" aria-hidden="true">
          <span>{discovery.nameColumn}</span>
          <span>{discovery.placeColumn}</span>
          <span>{discovery.relationColumn}</span>
          <span>{discovery.compareColumn}</span>
        </div>
        {people.slice((page - 1) * pageSize, page * pageSize).map((person) => {
          const partners = graph.partnersOf(person).map(fullName).join(', ')
          const selected = picked.includes(person.id)
          return (
            <div key={person.id}>
              <Link className="person" to={href(profile(person))}>
                <Portrait person={person} show={showPortraits} />
                <span>
                  <strong>{fullName(person)}</strong>
                  <small>{lifespan(person)}</small>
                </span>
                <span className="result-place">{person.birthPlace}</span>
                <span className="result-relation">
                  {partners ? discovery.partnerOf(partners) : person.occupation}
                </span>
              </Link>
              <label className="compare-target">
                <span aria-hidden="true">{discovery.compareColumn}</span>
                <input
                  type="checkbox"
                  aria-label={discovery.compare(fullName(person))}
                  checked={selected}
                  disabled={picked.length === 2 && !selected}
                  onChange={(event) => {
                    const checked = event.target.checked
                    setPicked((ids) =>
                      checked ? [...ids, person.id].slice(0, 2) : ids.filter((id) => id !== person.id),
                    )
                  }}
                />
              </label>
            </div>
          )
        })}
      </div>
      {pageCount > 1 && (
        <div className="paging">
          <button type="button" className="btn" disabled={page === 1} onClick={() => go(page - 1)}>
            {discovery.previous}
          </button>
          {discovery.page(page, pageCount)}
          <button type="button" className="btn" disabled={page === pageCount} onClick={() => go(page + 1)}>
            {discovery.next}
          </button>
        </div>
      )}
    </>
  )
}
