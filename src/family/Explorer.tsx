import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Crosshair, GitFork, List, Maximize, Minus, Plus } from 'lucide-react'
import { charts, family } from '../locales/nl/visitor'
import type { Person, Site } from '../model'
import { formatNumber } from '../shared/format'
import { familyTree, profile } from '../ui/familyPaths'
import { Portrait } from '../ui/Portrait'
import { branchLayout, type Branch } from './branchLayout'
import { fullName, lifespan, relation, type Graph } from './graph'
import { Pedigree } from './Pedigree'
import './family.css'
import * as t from '../locales/index.ts'

export { Kinship } from './Kinship'

type ChartAnchor =
  | { kind: 'zoom'; ratio: number; left: number; top: number }
  | { kind: 'node'; id: string; left: number; top: number }
  | { kind: 'origin' }

export function BranchExplorer({
  person,
  graph,
  settings,
  embedded = false,
}: {
  person: Person
  graph: Graph
  settings: Site['charts']
  embedded?: boolean
}) {
  const scope = useId()
  const [params, setParams] = useSearchParams()
  const descendants = params.get('richting') === 'nakomelingen'
  const view = params.get('weergave')
  const pedigree = !descendants && (view === 'kwartierstaat' || view === 'waaier')
  const [isList, setList] = useState(
    () =>
      settings.mobile === 'list' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 700px)').matches,
  )
  useEffect(() => {
    if (settings.mobile !== 'list' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(max-width: 700px)')
    const listener = (event: MediaQueryListEvent) => setList(event.matches)
    query.addEventListener('change', listener)
    return () => query.removeEventListener('change', listener)
  }, [settings.mobile])
  const [zoom, setZoom] = useState(1)
  const zoomPercent = formatNumber(Math.round(zoom * 100)) + '%'
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [limits, setLimits] = useState<Record<string, number>>({})
  const [size, setSize] = useState({ width: 0, height: 0 })
  const container = useRef<HTMLDivElement>(null)
  const chart = useRef<HTMLDivElement>(null)
  const anchor = useRef<ChartAnchor | null>(null)
  const start = graph.people.get(params.get('van') ?? '')?.id || person.id
  const layout = useMemo(
    () =>
      branchLayout({
        person,
        graph,
        descendants,
        initialGenerations: settings.initialGenerations,
        expanded,
        limits,
      }),
    [person, graph, descendants, settings.initialGenerations, expanded, limits],
  )
  const isDiagram = !isList && !pedigree
  const relatives = descendants ? charts.children : charts.parents
  const Heading = embedded ? 'h3' : 'h2'

  useLayoutEffect(() => {
    const element = chart.current
    if (!isDiagram || !element) return
    const resize = new ResizeObserver(() => {
      const width = element.offsetWidth
      const height = element.offsetHeight
      setSize((previous) =>
        width === previous.width && height === previous.height ? previous : { width, height },
      )
    })
    resize.observe(element)
    return () => resize.disconnect()
  }, [isDiagram])

  useLayoutEffect(() => {
    if (!isDiagram) {
      anchor.current = null
      return
    }
    const viewport = container.current
    const change = anchor.current
    if (!viewport || !change) return
    const element = chart.current
    if (!element || element.offsetWidth !== size.width || element.offsetHeight !== size.height) return
    anchor.current = null
    if (change.kind === 'origin') viewport.scrollTo(0, 0)
    if (change.kind === 'zoom') {
      viewport.scrollTo(
        change.left * change.ratio - viewport.clientWidth / 2,
        change.top * change.ratio - viewport.clientHeight / 2,
      )
    }
    if (change.kind === 'node') {
      const current = document.getElementById(change.id)?.getBoundingClientRect()
      if (current) viewport.scrollBy(current.left - change.left, current.top - change.top)
    }
  }, [layout, zoom, isDiagram, size])

  function chooseDirection(toChildren: boolean) {
    const updated = new URLSearchParams(params)
    updated.set('richting', toChildren ? 'nakomelingen' : 'voorouders')
    updated.delete('weergave')
    container.current?.scrollTo(0, 0)
    anchor.current = { kind: 'origin' }
    setParams(updated)
    setZoom(1)
  }

  function showPedigree(mode: string) {
    const updated = new URLSearchParams(params)
    updated.delete('richting')
    updated.set('weergave', mode)
    setParams(updated)
  }

  function changeZoom(next: number, fit = false) {
    const viewport = container.current
    if (!viewport) return
    if (fit) {
      viewport.scrollTo(0, 0)
      anchor.current = next === zoom ? null : { kind: 'origin' }
    } else if (next !== zoom) {
      anchor.current = {
        kind: 'zoom',
        ratio: next / zoom,
        left: viewport.scrollLeft + viewport.clientWidth / 2,
        top: viewport.scrollTop + viewport.clientHeight / 2,
      }
    }
    setZoom(Math.round(next * 100) / 100)
  }

  function fit() {
    if (!chart.current || !container.current) return
    changeZoom(
      Math.max(0.35, Math.min(1, (container.current.clientWidth - 8) / chart.current.offsetWidth)),
      true,
    )
  }

  function keepAnchored(key: string) {
    if (!isDiagram) return
    const id = scope + '-' + key
    const card = document.getElementById(id)?.getBoundingClientRect()
    if (card) anchor.current = { kind: 'node', id, left: card.left, top: card.top }
  }

  function showMore(node: Branch) {
    return (
      <button
        type="button"
        className="link pf-screen"
        onClick={() => {
          keepAnchored(node.key)
          setLimits((previous) => ({
            ...previous,
            [node.key]: (previous[node.key] ?? node.branches.length) + 6,
          }))
        }}
      >
        {t.family.tree.showMore(Math.min(6, node.remaining))}
      </button>
    )
  }

  function renderPerson(node: Branch) {
    const member = node.person
    const name = fullName(member)
    const recenterParams = new URLSearchParams({ van: start })
    if (descendants) recenterParams.set('richting', 'nakomelingen')
    return (
      <div
        id={scope + '-' + node.key}
        className={'pf-node' + (node.parent ? '' : ' pf-focus-node')}
        tabIndex={-1}
      >
        {node.parent && (
          <span className="pf-path">
            {charts.memberRelation(
              relation(node.parent.person, member),
              node.parent.person.first || fullName(node.parent.person),
            )}
          </span>
        )}
        <Link to={profile(member) + '?van=' + encodeURIComponent(person.id)} className="pf-node-link">
          {settings.showPortraits && <Portrait person={member} />}
          <span>
            <strong>{name}</strong>
            <small>{lifespan(member)}</small>
          </span>
        </Link>
        {node.repeated && (
          <a className="pf-repeat" href={'#' + scope + '-' + node.repeated}>
            {charts.repeated}
          </a>
        )}
        {(!node.repeated && node.relativeCount > 0) || node.parent ? (
          <div className="pf-node-tools pf-screen">
            {!node.repeated && node.relativeCount > 0 && (
              <button
                type="button"
                className="link"
                aria-expanded={node.open}
                onClick={() => {
                  keepAnchored(node.key)
                  setExpanded((previous) => ({ ...previous, [node.key]: !node.open }))
                }}
                aria-label={charts.toggle(node.open, relatives, name)}
              >
                {node.open ? <Minus size={16} /> : <Plus size={16} />}
                {relatives}
              </button>
            )}
            {node.parent && (
              <Link
                className="link"
                to={familyTree(member) + '?' + recenterParams}
                aria-label={charts.recenterLabel(name)}
              >
                <Crosshair size={17} />
                {charts.recenter}
              </Link>
            )}
          </div>
        ) : null}
      </div>
    )
  }

  function draw(node: Branch): ReactNode {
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

  const titles = [
    charts.start,
    relatives,
    descendants ? charts.grandchildren : charts.grandparents,
    descendants ? charts.greatGrandchildren : charts.greatGrandparents,
  ]
  return (
    <section className="pf-explorer">
      <div className="pf-toolbar pf-screen">
        <div className="pf-switch">
          <button type="button" aria-pressed={!descendants && !pedigree} onClick={() => chooseDirection(false)}>
            {t.family.tree.ancestors}
          </button>
          <button type="button" aria-pressed={descendants} onClick={() => chooseDirection(true)}>
            {t.family.tree.descendants}
          </button>
          <button
            type="button"
            aria-pressed={pedigree && view === 'kwartierstaat'}
            onClick={() => showPedigree('kwartierstaat')}
          >
            {t.family.tree.pedigree}
          </button>
          <button type="button" aria-pressed={pedigree && view === 'waaier'} onClick={() => showPedigree('waaier')}>
            {t.family.tree.fan}
          </button>
        </div>
        {!pedigree && (
          <div className="pf-tools">
            {!isList && (
              <>
                <button
                  type="button"
                  className="link"
                  onClick={() => changeZoom(Math.max(0.35, zoom - 0.1))}
                  aria-label={charts.zoomOut}
                >
                  <Minus size={18} />
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => changeZoom(1)}
                  aria-label={zoomPercent + ' · ' + charts.resetZoom}
                >
                  {zoomPercent}
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => changeZoom(Math.min(2, zoom + 0.1))}
                  aria-label={charts.zoomIn}
                >
                  <Plus size={18} />
                </button>
                <button type="button" className="link" onClick={fit}>
                  <Maximize size={16} />
                  {t.family.tree.fit}
                </button>
              </>
            )}
            <button type="button" className="link" onClick={() => setList(!isList)}>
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
          embedded={embedded}
        />
      ) : (
        <>
          {!layout.root.relativeCount && <p>{charts.noRelatives(relatives, fullName(person))}</p>}
          {isDiagram && (
            <div className="pf-canvas pf-screen">
              <div
                className="pf-viewport"
                ref={container}
                tabIndex={0}
                role="region"
                aria-label={t.family.tree.chartRegion}
              >
                <div
                  className="pf-chart-space"
                  style={size.width ? { width: size.width * zoom, height: size.height * zoom } : undefined}
                >
                  <div className="pf-diagram" ref={chart} style={{ transform: 'scale(' + zoom + ')' }}>
                    <ul>{draw(layout.root)}</ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div className={isList ? '' : 'pf-print-only'}>
            {layout.generations.map((generation, index) => (
              <section key={index} className="pf-generation">
                <Heading>{titles[index] ?? charts.generation(index + 1)}</Heading>
                <div>
                  {generation.map((node) => (
                    <div key={node.key}>
                      {isList ? (
                        renderPerson(node)
                      ) : (
                        <p className="pf-entry">
                          <strong>{fullName(node.person)}</strong>
                          <span>
                            {[
                              lifespan(node.person),
                              ...new Set([node.person.birthPlace, node.person.deathPlace]),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          <small>
                            {[
                              node.parent &&
                                charts.memberRelation(
                                  relation(node.parent.person, node.person),
                                  fullName(node.parent.person),
                                ),
                              graph.sourcesOf(node.person).length > 0 &&
                                family.sourceCount(graph.sourcesOf(node.person).length),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </small>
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
