import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowRight, Crosshair, GitFork, List, Maximize, Minus, Plus, Search } from 'lucide-react'
import type { Person, Site } from '../model'
import { fullName, lifespan, relation, searchText, type Graph } from './graph'
import { familyTree, PersonLink, Portrait, profile } from './common'
import { Pedigree } from './Pedigree'
import { t } from '../locale/index.ts'

interface ExplorerProps {
  person: Person
  graph: Graph
}

interface Branch {
  person: Person
  key: string
  parent?: Person
  open: boolean
  branches: Branch[]
  remaining: number
  relativeCount: number
  repeated?: string
}

export function BranchExplorer({ person, graph, settings }: ExplorerProps & { settings: Site['charts'] }) {
  const [params, setParams] = useSearchParams()
  const descendants = params.get('richting') === 'nakomelingen'
  const [isList, setList] = useState(
    () => settings.mobile === 'list' && window.matchMedia('(max-width: 700px)').matches,
  )
  const view = params.get('weergave')
  const pedigree = !descendants && (view === 'kwartierstaat' || view === 'waaier')
  const [zoom, setZoom] = useState(1)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [limits, setLimits] = useState<Record<string, number>>({})
  const container = useRef<HTMLDivElement>(null)
  const chart = useRef<HTMLDivElement>(null)
  const start = graph.people.get(params.get('van') ?? '')?.id || person.id
  const byGeneration: Branch[][] = []
  const firstSeen = new Map<string, string>()

  function branch(member: Person, key: string, generation: number, path: Person[]): Branch {
    const relatives = (descendants ? graph.childrenOf(member) : graph.parentsOf(member)).filter(
      (p) => !path.includes(p),
    )
    const open = expanded[key] ?? generation + 1 < settings.initialGenerations
    const node: Branch = {
      key,
      person: member,
      parent: path.at(-1),
      open,
      relativeCount: relatives.length,
      branches: [],
      remaining: 0,
      repeated: firstSeen.get(member.id),
    }
    if (!node.repeated) firstSeen.set(member.id, key)
    byGeneration[generation] ??= []
    byGeneration[generation].push(node)
    if (open) {
      const shown = relatives.slice(0, limits[key] ?? 6)
      node.remaining = relatives.length - shown.length
      node.branches = shown.map((child, i) => branch(child, key + '-' + i, generation + 1, [...path, member]))
    }
    return node
  }
  const root = branch(person, descendants ? 'kind' : 'ouder', 0, [])

  function chooseDirection(toChildren: boolean) {
    const updated = new URLSearchParams(params)
    updated.set('richting', toChildren ? 'nakomelingen' : 'voorouders')
    updated.delete('weergave')
    setParams(updated)
    setZoom(1)
    container.current?.scrollTo(0, 0)
  }
  function showPedigree(mode: string) {
    const updated = new URLSearchParams(params)
    updated.delete('richting')
    updated.set('weergave', mode)
    setParams(updated)
  }
  function fit() {
    if (!chart.current || !container.current) return
    setZoom(Math.max(0.35, Math.min(1, (container.current.clientWidth - 8) / chart.current.offsetWidth)))
    container.current.scrollTo(0, 0)
  }
  function toggle(node: Branch) {
    const card = document.getElementById(node.key)
    const previous = card?.getBoundingClientRect()
    setExpanded({ ...expanded, [node.key]: !node.open })
    if (!card || !previous || isList) return
    requestAnimationFrame(() => {
      const current = card.getBoundingClientRect()
      container.current?.scrollBy(current.left - previous.left, current.top - previous.top)
    })
  }
  function showMore(node: Branch) {
    return (
      <button
        className="pf-action pf-screen"
        onClick={() => setLimits({ ...limits, [node.key]: node.branches.length + 6 })}
      >
        {t.family.tree.showMore(Math.min(6, node.remaining))}
      </button>
    )
  }
  function renderPerson(node: Branch) {
    const p = node.person
    const title = fullName(p)
    const recenterParams = new URLSearchParams({ van: start })
    if (descendants) recenterParams.set('richting', 'nakomelingen')
    return (
      <div id={node.key} className={'pf-node' + (node.parent ? '' : ' pf-focus-node')} tabIndex={-1}>
        {node.parent && (
          <span className="pf-path">
            {t.family.relationOf(relation(node.parent, p), node.parent.first || fullName(node.parent))}
          </span>
        )}
        <Link to={profile(p) + '?van=' + encodeURIComponent(person.id)} className="pf-node-link">
          {settings.showPortraits && <Portrait person={p} />}
          <span>
            <strong>{title}</strong>
            <small>{lifespan(p)}</small>
          </span>
        </Link>
        {node.repeated && (
          <a className="pf-repeat" href={'#' + node.repeated}>
            {t.family.tree.alsoInBranch}
          </a>
        )}
        <div className="pf-node-tools pf-screen">
          {node.relativeCount > 0 && (
            <button
              className="pf-action"
              aria-expanded={node.open}
              onClick={() => toggle(node)}
              aria-label={
                descendants
                  ? t.family.tree.toggleChildrenLabel(node.open, title)
                  : t.family.tree.toggleParentsLabel(node.open, title)
              }
            >
              {node.open ? <Minus size={16} /> : <Plus size={16} />}
              {descendants ? t.family.tree.toggleChildren : t.family.tree.toggleParents}
            </button>
          )}
          {node.parent && (
            <Link
              className="pf-action"
              to={familyTree(p) + '?' + recenterParams}
              title={t.family.tree.recenterTitle(title)}
              aria-label={t.family.tree.recenterLabel(title)}
            >
              <Crosshair size={17} />
              {t.family.tree.recenter}
            </Link>
          )}
        </div>
      </div>
    )
  }
  function draw(node: Branch): React.ReactNode {
    return (
      <li key={node.key}>
        {renderPerson(node)}
        {!!node.branches.length && (
          <ul>
            {node.branches.map(draw)}
            {node.remaining > 0 && <li>{showMore(node)}</li>}
          </ul>
        )}
      </li>
    )
  }
  const generations = descendants ? t.family.tree.descendantGenerations : t.family.tree.ancestorGenerations
  return (
    <section className="pf-explorer">
      <div className="pf-toolbar pf-screen">
        <div className="pf-switch">
          <button aria-pressed={!descendants && !pedigree} onClick={() => chooseDirection(false)}>
            {t.family.tree.ancestors}
          </button>
          <button aria-pressed={descendants} onClick={() => chooseDirection(true)}>
            {t.family.tree.descendants}
          </button>
          <button
            aria-pressed={pedigree && view === 'kwartierstaat'}
            onClick={() => showPedigree('kwartierstaat')}
          >
            {t.family.tree.pedigree}
          </button>
          <button aria-pressed={pedigree && view === 'waaier'} onClick={() => showPedigree('waaier')}>
            {t.family.tree.fan}
          </button>
        </div>
        {!pedigree && (
          <div className="pf-tools">
            {!isList && (
              <>
                <button
                  className="pf-action"
                  onClick={() => setZoom(Math.max(0.35, zoom - 0.1))}
                  aria-label={t.family.tree.zoomOut}
                >
                  <Minus size={18} />
                </button>
                <button
                  className="pf-action"
                  onClick={() => setZoom(1)}
                  aria-label={t.family.tree.resetZoom(Math.round(zoom * 100) + '%')}
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  className="pf-action"
                  onClick={() => setZoom(Math.min(2, zoom + 0.1))}
                  aria-label={t.family.tree.zoomIn}
                >
                  <Plus size={18} />
                </button>
                <button className="pf-action" onClick={fit}>
                  <Maximize size={16} />
                  {t.family.tree.fit}
                </button>
              </>
            )}
            <button className="pf-action" onClick={() => setList(!isList)}>
              {isList ? (
                <>
                  <GitFork size={18} />
                  {t.family.tree.asChart}
                </>
              ) : (
                <>
                  <List size={18} />
                  {t.family.tree.asList}
                </>
              )}
            </button>
          </div>
        )}
      </div>
      {!pedigree && (
        <p className="pf-hint">
          {descendants
            ? t.family.tree.descendantsHint(fullName(person))
            : t.family.tree.ancestorsHint(fullName(person))}
        </p>
      )}
      {pedigree ? (
        <Pedigree
          person={person}
          graph={graph}
          fan={view === 'waaier'}
          initial={settings.initialGenerations}
        />
      ) : (
        <>
          {!root.relativeCount && (
            <p role="status">
              {descendants
                ? t.family.tree.noChildren(fullName(person))
                : t.family.tree.noParents(fullName(person))}
            </p>
          )}
          {!isList && (
            <div className="pf-canvas pf-screen">
              <div
                className="pf-viewport"
                ref={container}
                tabIndex={0}
                role="region"
                aria-label={t.family.tree.chartRegion}
              >
                <div className="pf-diagram" ref={chart} style={{ zoom }}>
                  <ul>{draw(root)}</ul>
                </div>
              </div>
            </div>
          )}
          <div className={isList ? '' : 'pf-print-only'}>
            {byGeneration.map((generation, index) => (
              <section key={index} className="pf-generation">
                <h2>{generations[index] ?? t.family.tree.generation(index + 1)}</h2>
                <div>
                  {generation.map((node) => (
                    <div key={node.key}>
                      {isList ? (
                        renderPerson(node)
                      ) : (
                        <p>
                          {node.parent &&
                            t.family.relationOf(relation(node.parent, node.person), fullName(node.parent)) +
                              ' · '}
                          {fullName(node.person)} {lifespan(node.person)}
                        </p>
                      )}
                      {node.remaining > 0 && isList && showMore(node)}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

export function Kinship({ person, graph }: ExplorerProps) {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(8)
  const [limit, setLimit] = useState(8)
  const target = graph.people.get(params.get('met') ?? '')
  const choosing = !target || target === person
  function reset() {
    const updated = new URLSearchParams(params)
    updated.delete('met')
    setParams(updated)
    setQuery('')
    setShown(8)
    setLimit(8)
  }
  const tokens = searchText(query).split(/\s+/)
  const suggestions: Person[] = []
  for (const candidate of graph.people.values()) {
    if (!choosing) break
    if (candidate === person) continue
    const name = searchText(
      [
        fullName(candidate),
        candidate.birth,
        candidate.birthPlace,
        candidate.death,
        ...(candidate.aliases ?? []),
      ].join(' '),
    )
    if (tokens.every((token) => name.includes(token))) suggestions.push(candidate)
    if (suggestions.length > shown) break
  }
  const chosen = useRef(false)
  function choose(candidate: Person) {
    chosen.current = true
    const updated = new URLSearchParams(params)
    updated.set('met', candidate.id)
    setParams(updated)
  }
  const path = target && !choosing ? graph.pathBetween(person, target, limit) : []
  const participants = new Set(path.map((p) => p.id))
  const evidence = [...new Set(path.flatMap(graph.sourcesOf))].filter(
    (source) =>
      new Set(source.participants.map((p) => p.personId).filter((id) => participants.has(id))).size > 1,
  )
  return (
    <section className="pf-kin">
      <h2>{t.family.kinship.title}</h2>
      {!target || choosing ? (
        <>
          <label htmlFor="pf-search">{t.family.kinship.choose(fullName(person))}</label>
          <div className="pf-kin-search">
            <Search size={20} />
            <input
              type="search"
              id="pf-search"
              placeholder={t.family.kinship.searchPlaceholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setShown(8)
              }}
            />
          </div>
          {!suggestions.length && <p role="status">{t.family.kinship.noResults}</p>}
          {suggestions.slice(0, shown).map((p) => (
            <button key={p.id} className="pf-person-link" onClick={() => choose(p)}>
              <Portrait person={p} />
              <span>
                <strong>{fullName(p)}</strong>
                <small>{[lifespan(p), p.birthPlace].filter(Boolean).join(' · ')}</small>
              </span>
              <ArrowRight size={18} />
            </button>
          ))}
          {suggestions.length > shown && (
            <button className="pf-action" onClick={() => setShown(shown + 8)}>
              {t.family.kinship.morePeople}
            </button>
          )}
        </>
      ) : (
        <>
          <div className="pf-toolbar">
            {/* The chosen name disappears with the search list, so focus moves to the answer. */}
            <p
              tabIndex={-1}
              ref={(answer) => {
                if (!answer || !chosen.current) return
                chosen.current = false
                answer.focus({ preventScroll: true })
              }}
            >
              {t.family.kinship.route(fullName(person), fullName(target), path.length - 1)}
            </p>
            <button className="pf-action pf-screen" onClick={reset}>
              {t.family.kinship.chooseOther}
            </button>
          </div>
          {path.length ? (
            <ol>
              {path.map((member, index) => (
                <li key={member.id}>
                  {index > 0 && (
                    <span>
                      {t.family.relationOf(relation(path[index - 1], member), fullName(path[index - 1]))}
                    </span>
                  )}
                  <PersonLink person={member} from={person} />
                </li>
              ))}
            </ol>
          ) : (
            <p role="status">{t.family.kinship.noPath(limit)}</p>
          )}
          {evidence.length > 0 && (
            <section>
              <h3>{t.family.kinship.sharedDocuments}</h3>
              {evidence.map((source) => (
                <Link
                  className="pf-action"
                  key={source.id}
                  to={'/bron/' + encodeURIComponent(source.id) + '?van=' + encodeURIComponent(person.id)}
                >
                  {source.title}
                  <ArrowRight size={17} />
                </Link>
              ))}
            </section>
          )}
          {!path.length && limit < 16 && (
            <button className="btn" onClick={() => setLimit(16)}>
              {t.family.kinship.searchFurther}
            </button>
          )}
        </>
      )}
    </section>
  )
}
