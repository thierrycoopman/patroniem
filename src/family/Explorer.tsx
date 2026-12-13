import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowRight, Crosshair, GitFork, List, Maximize, Minus, Plus, Search } from 'lucide-react'
import type { Person, Site } from '../model'
import { fullName, lifespan, relation, searchText, type Graph } from './graph'
import { familyTree, PersonLink, Portrait, profile } from './common'
import { Pedigree } from './Pedigree'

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
        Nog {Math.min(6, node.remaining)} tonen
      </button>
    )
  }
  function renderPerson(node: Branch) {
    const p = node.person
    const title = fullName(p)
    const relatives = descendants ? 'kinderen' : 'ouders'
    const recenterParams = new URLSearchParams({ van: start })
    if (descendants) recenterParams.set('richting', 'nakomelingen')
    return (
      <div id={node.key} className={'pf-node' + (node.parent ? '' : ' pf-focus-node')} tabIndex={-1}>
        {node.parent && (
          <span className="pf-path">
            {relation(node.parent, p)} van {node.parent.first || fullName(node.parent)}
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
            Ook in deze tak
          </a>
        )}
        <div className="pf-node-tools pf-screen">
          {node.relativeCount > 0 && (
            <button
              className="pf-action"
              aria-expanded={node.open}
              onClick={() => toggle(node)}
              aria-label={(node.open ? 'Verberg ' : 'Toon ') + relatives + ' van ' + title}
            >
              {node.open ? <Minus size={16} /> : <Plus size={16} />}
              {descendants ? 'Kinderen' : 'Ouders'}
            </button>
          )}
          {node.parent && (
            <Link
              className="pf-action"
              to={familyTree(p) + '?' + recenterParams}
              title={'Teken de stamboom opnieuw vanaf ' + title}
              aria-label={'Maak ' + title + ' het vertrekpunt'}
            >
              <Crosshair size={17} />
              Hier beginnen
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
  const generations = [
    'Vertrekpunt',
    descendants ? 'Kinderen' : 'Ouders',
    descendants ? 'Kleinkinderen' : 'Grootouders',
    descendants ? 'Achterkleinkinderen' : 'Overgrootouders',
  ]
  return (
    <section className="pf-explorer">
      <div className="pf-toolbar pf-screen">
        <div className="pf-switch">
          <button aria-pressed={!descendants && !pedigree} onClick={() => chooseDirection(false)}>
            Voorouders
          </button>
          <button aria-pressed={descendants} onClick={() => chooseDirection(true)}>
            Nakomelingen
          </button>
          <button
            aria-pressed={pedigree && view === 'kwartierstaat'}
            onClick={() => showPedigree('kwartierstaat')}
          >
            Kwartierstaat
          </button>
          <button aria-pressed={pedigree && view === 'waaier'} onClick={() => showPedigree('waaier')}>
            Waaier
          </button>
        </div>
        {!pedigree && (
          <div className="pf-tools">
            {!isList && (
              <>
                <button
                  className="pf-action"
                  onClick={() => setZoom(Math.max(0.35, zoom - 0.1))}
                  aria-label="Uitzoomen"
                >
                  <Minus size={18} />
                </button>
                <button className="pf-action" onClick={() => setZoom(1)} aria-label="Oorspronkelijke grootte">
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  className="pf-action"
                  onClick={() => setZoom(Math.min(2, zoom + 0.1))}
                  aria-label="Inzoomen"
                >
                  <Plus size={18} />
                </button>
                <button className="pf-action" onClick={fit}>
                  <Maximize size={16} />
                  Alles in beeld
                </button>
              </>
            )}
            <button className="pf-action" onClick={() => setList(!isList)}>
              {isList ? (
                <>
                  <GitFork size={18} />
                  Als schema
                </>
              ) : (
                <>
                  <List size={18} />
                  Als lijst
                </>
              )}
            </button>
          </div>
        )}
      </div>
      {!pedigree && (
        <p className="pf-hint">
          {descendants
            ? 'De kinderen, kleinkinderen en verdere nakomelingen van ' + fullName(person) + '.'
            : 'De ouders, grootouders en verdere voorouders van ' + fullName(person) + '.'}{' '}
          Kies een naam om die persoon te bekijken. Met + en − toont of verbergt u een generatie.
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
              Van {fullName(person)} zijn op deze website geen {descendants ? 'kinderen' : 'ouders'} bekend.
            </p>
          )}
          {!isList && (
            <div className="pf-canvas pf-screen">
              <div
                className="pf-viewport"
                ref={container}
                tabIndex={0}
                role="region"
                aria-label="Stamboomschema. Schuif om meer te zien."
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
                <h3>{generations[index] ?? 'Generatie ' + (index + 1)}</h3>
                <div>
                  {generation.map((node) => (
                    <div key={node.key}>
                      {isList ? (
                        renderPerson(node)
                      ) : (
                        <p>
                          {node.parent &&
                            relation(node.parent, node.person) + ' van ' + fullName(node.parent) + ' · '}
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
  function choose(candidate: Person) {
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
      <h2>Hoe zijn ze verwant?</h2>
      {!target || choosing ? (
        <>
          <label htmlFor="pf-search">
            Kies een tweede persoon. U ziet dan stap voor stap hoe die verwant is met {fullName(person)}.
          </label>
          <div className="pf-kin-search">
            <Search size={20} />
            <input
              type="search"
              id="pf-search"
              placeholder="Naam, plaats of jaar"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setShown(8)
              }}
            />
          </div>
          {!suggestions.length && (
            <p role="status">Niemand gevonden. Probeer een andere schrijfwijze of alleen de familienaam.</p>
          )}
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
              Meer personen tonen
            </button>
          )}
        </>
      ) : (
        <>
          <div className="pf-toolbar">
            <p>
              Van {fullName(person)} naar {fullName(target)}
              {path.length > 1 && ' in ' + (path.length - 1) + (path.length === 2 ? ' stap' : ' stappen')}
            </p>
            <button className="pf-action pf-screen" onClick={reset}>
              Iemand anders kiezen
            </button>
          </div>
          {path.length ? (
            <ol>
              {path.map((member, index) => (
                <li key={member.id}>
                  {index > 0 && (
                    <span>
                      {relation(path[index - 1], member)} van {fullName(path[index - 1])}
                    </span>
                  )}
                  <PersonLink person={member} from={person} />
                </li>
              ))}
            </ol>
          ) : (
            <p role="status">
              Binnen {limit} stappen vonden we geen verband tussen deze twee personen. Dat betekent niet dat
              ze geen familie zijn: misschien ontbreekt een schakel in de stamboom.
            </p>
          )}
          {evidence.length > 0 && (
            <section>
              <h3>Documenten waarin ze samen voorkomen</h3>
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
              Verder zoeken (tot 16 stappen)
            </button>
          )}
        </>
      )}
    </section>
  )
}
