import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDown } from 'lucide-react'
import { discoveries as copy } from '../locales/nl/discoveries'
import { charts } from '../locales/nl/visitor'
import type { Person, Source } from '../model'
import { Portrait } from '../ui/Portrait'
import { safeImageUrl } from '../shared/urls'
import { kinship, profile } from '../ui/familyPaths'
import { participants, relatedSources } from './discoveries'
import { fullName, lifespan, relation, type Graph } from './graph'
import './discoveries.css'

type Props = { graph: Graph; source: Source; focus?: Person; showPortraits?: boolean }
const recordLabel = (source: Source) => [source.date, source.title, source.place].filter(Boolean).join(' · ')

export function SourceDiscoveries({ graph, source, focus, showPortraits = true }: Props) {
  const people = useMemo(() => participants(graph, source), [graph, source])
  if (!people.size) return null
  return (
    <>
      <Comparison graph={graph} source={source} people={people} showPortraits={showPortraits} />
      {people.size > 1 && <Connection graph={graph} people={[...people.keys()]} focus={focus} />}
    </>
  )
}

function Comparison({
  source,
  graph,
  people,
  showPortraits = true,
}: Props & { people: ReturnType<typeof participants> }) {
  const options = useMemo(() => relatedSources(graph, source), [graph, source])
  const [id, setId] = useState('')
  const other = options.find((entry) => entry.id === id) ?? options[0]
  if (!other) return null
  const image = safeImageUrl(other.image)
  const right = participants(graph, other)
  const shared = [...people.keys()].filter((person) => right.has(person))
  return (
    <details className="pf-discovery pf-screen">
      <summary>{copy.compare}</summary>
      {options.length > 1 && (
        <label className="pf-choice">
          {copy.other}
          <select value={other.id} onChange={(event) => setId(event.target.value)}>
            {options.map((entry) => (
              <option value={entry.id} key={entry.id}>
                {recordLabel(entry)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="pf-compare">
        <div className="pf-time-source">
          {image && <img src={image} alt="" loading="lazy" />}
          <div>
            <p>{recordLabel(source)}</p>
            <Link to={'/bron/' + encodeURIComponent(other.id) + '?van=' + encodeURIComponent(shared[0].id)}>
              {recordLabel(other)}
            </Link>
          </div>
        </div>
        <div className="pf-match-dates" aria-hidden="true">
          <strong>{source.date && source.date !== other.date ? source.date : copy.firstSource}</strong>
          <strong>{other.date && source.date !== other.date ? other.date : copy.secondSource}</strong>
        </div>
        {shared.map((member) => (
          <div className="pf-match" key={member.id}>
            <span>
              <span className="sr-only">{source.title} · </span>
              {[...people.get(member)!].join(' · ') || copy.named}
            </span>
            <Link to={profile(member)}>
              <Portrait person={member} show={showPortraits} />
              {fullName(member)}
            </Link>
            <span>
              <span className="sr-only">{other.title} · </span>
              {[...right.get(member)!].join(' · ') || copy.named}
            </span>
          </div>
        ))}
      </div>
      {other.citation && <p>{other.citation}</p>}
    </details>
  )
}

function Connection({ graph, people, focus }: { graph: Graph; people: Person[]; focus?: Person }) {
  const [from, setFrom] = useState(focus?.id)
  const [to, setTo] = useState<string>()
  const start = people.find((person) => person.id === from) ?? people[0]
  const others = people.filter((person) => person !== start)
  const end = others.find((person) => person.id === to) ?? others[0]
  const [open, setOpen] = useState(false)
  const path = useMemo(() => {
    if (!open) return []
    const first = people.find((person) => person.id === from) ?? people[0]
    const remaining = people.filter((person) => person !== first)
    const last = remaining.find((person) => person.id === to) ?? remaining[0]
    return graph.pathBetween(first, last, 8)
  }, [open, graph, people, from, to])
  const optionLabel = (member: Person) => [fullName(member), lifespan(member)].filter(Boolean).join(' · ')
  return (
    <details className="pf-discovery pf-screen" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{copy.connections}</summary>
      <div className="pf-pair">
        <label className="pf-choice">
          {copy.from}
          <select
            value={start.id}
            onChange={(event) => {
              const nextFrom = event.target.value
              setFrom(nextFrom)
              if (nextFrom === end.id) {
                const nextOthers = people.filter((person) => person.id !== nextFrom)
                setTo(nextOthers[0]?.id)
              }
            }}
          >
            {people.map((member) => (
              <option key={member.id} value={member.id}>
                {optionLabel(member)}
              </option>
            ))}
          </select>
        </label>
        <label className="pf-choice">
          {copy.to}
          <select value={end.id} onChange={(event) => setTo(event.target.value)}>
            {others.map((member) => (
              <option key={member.id} value={member.id}>
                {optionLabel(member)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {open && (
        <div aria-live="polite">
          <p>{path.length ? copy.pathHint : copy.noPath}</p>
          <ol className="pf-route" aria-label={copy.connections}>
            {path.map((member, index) => (
              <li key={member.id}>
                {index > 0 && (
                  <span>
                    <ArrowDown size={18} aria-hidden />
                    {charts.memberRelation(relation(path[index - 1], member), fullName(path[index - 1]))}
                  </span>
                )}
                <Link to={profile(member)}>{fullName(member)}</Link>
              </li>
            ))}
          </ol>
          <Link to={kinship(start) + '?met=' + encodeURIComponent(end.id)}>{copy.openPath}</Link>
        </div>
      )}
    </details>
  )
}
