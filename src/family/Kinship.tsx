import { useDeferredValue, useId, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowRight, Search } from 'lucide-react'
import * as t from '../locales/index.ts'
import type { Person } from '../model'
import { sourceUrl } from '../ui/familyPaths'
import { Portrait } from '../ui/Portrait'
import { PersonLink } from './common'
import { fullName, lifespan, searchText, type Graph } from './graph'
import { KinshipPath } from './KinshipPath'

export function Kinship({
  person,
  graph,
  embedded = false,
  showPortraits = true,
}: {
  person: Person
  graph: Graph
  embedded?: boolean
  showPortraits?: boolean
}) {
  const id = useId()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(8)
  const [limit, setLimit] = useState(8)
  const deferred = useDeferredValue(query)
  const target = graph.people.get(params.get('met') ?? '')
  const choosing = !target || target === person
  const suggestions = useMemo(() => {
    if (!choosing) return []
    const tokens = searchText(deferred).split(/\s+/).filter(Boolean)
    const matches: Person[] = []
    for (const { person: candidate, text } of graph.searchIndex.values()) {
      if (candidate.id === person.id) continue
      if (tokens.every((token) => text.includes(token))) matches.push(candidate)
      if (matches.length > shown) break
    }
    return matches
  }, [graph, choosing, deferred, shown, person.id])
  const path = useMemo(
    () => (target && !choosing ? graph.pathBetween(person, target, limit) : []),
    [graph, person, target, choosing, limit],
  )
  const evidence = useMemo(() => {
    const participants = new Set(path.map((member) => member.id))
    return [...new Set(path.flatMap(graph.sourcesOf))].filter(
      (source) =>
        new Set(
          source.participants
            .map(({ personId }) => personId)
            .filter((personId) => participants.has(personId)),
        ).size > 1,
    )
  }, [graph, path])
  const Heading = embedded ? 'h3' : 'h2'
  const Subheading = embedded ? 'h4' : 'h3'

  function reset() {
    const updated = new URLSearchParams(params)
    updated.delete('met')
    setParams(updated)
    setQuery('')
    setShown(8)
    setLimit(8)
  }

  function choose(candidate: Person) {
    const updated = new URLSearchParams(params)
    updated.set('met', candidate.id)
    setParams(updated)
  }

  return (
    <section className="pf-kin">
      <Heading>{t.family.kinship.title}</Heading>
      {choosing ? (
        <>
          <label htmlFor={id}>{t.family.kinship.choose(fullName(person))}</label>
          <div className="pf-kin-search">
            <Search size={20} />
            <input
              type="search"
              id={id}
              placeholder={t.family.kinship.searchPlaceholder}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setShown(8)
              }}
            />
          </div>
          {!suggestions.length && <p role="status">{t.family.kinship.noResults}</p>}
          {suggestions.slice(0, shown).map((candidate) => (
            <button type="button" key={candidate.id} className="person" onClick={() => choose(candidate)}>
              <Portrait person={candidate} show={showPortraits} />
              <span>
                <strong>{fullName(candidate)}</strong>
                <small>{[lifespan(candidate), candidate.birthPlace].filter(Boolean).join(' · ')}</small>
              </span>
              <ArrowRight size={18} />
            </button>
          ))}
          {suggestions.length > shown && (
            <button type="button" className="link" onClick={() => setShown(shown + 8)}>
              {t.family.kinship.morePeople}
            </button>
          )}
        </>
      ) : (
        <>
          <div className="pf-toolbar">
            <p>{t.family.kinship.pair(fullName(person), fullName(target))}</p>
            <button type="button" className="link pf-screen" onClick={reset}>
              {t.family.kinship.chooseOther}
            </button>
          </div>
          {path.length ? (
            <KinshipPath
              path={path}
              renderMember={(member) => (
                <PersonLink person={member} from={person} showPortrait={showPortraits} />
              )}
            />
          ) : (
            <p role="status">{t.family.kinship.noPath(limit)}</p>
          )}
          {evidence.length > 0 && (
            <section>
              <Subheading>{t.family.kinship.sharedDocuments}</Subheading>
              {evidence.map((source) => (
                <Link
                  className="link"
                  key={source.id}
                  to={sourceUrl(source.id, person.id)}
                >
                  {source.title}
                  <ArrowRight size={17} />
                </Link>
              ))}
            </section>
          )}
          {!path.length && limit < 16 && (
            <button type="button" className="btn" onClick={() => setLimit(16)}>
              {t.family.kinship.searchFurther}
            </button>
          )}
        </>
      )}
    </section>
  )
}
