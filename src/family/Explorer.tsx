import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Crosshair, GitFork, List, Maximize, Minus, Plus } from 'lucide-react'
import * as t from '../locales/index.ts'
import type { Person, Site } from '../model'
import { formatNumber } from '../shared/format'
import { familyTree, profile } from '../ui/familyPaths'
import { Portrait } from '../ui/Portrait'
import { branchLayout, type Branch } from './branchLayout'
import { fullName, lifespan, relation, type Graph } from './graph'
import { Pedigree } from './Pedigree'
import { useDiagramViewport } from './useDiagramViewport'
import './family.css'

export { Kinship } from './Kinship'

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
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [limits, setLimits] = useState<Record<string, number>>({})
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
  const {
    isList,
    setList,
    isDiagram,
    zoom,
    size,
    container,
    chart,
    changeZoom,
    fit,
    resetOrigin,
    keepAnchored,
  } = useDiagramViewport({ mobileMode: settings.mobile, pedigree, scope, layout })
  const zoomPercent = formatNumber(Math.round(zoom * 100)) + '%'
  const relatives = descendants ? t.family.household.children : t.family.household.parents
  const Heading = embedded ? 'h3' : 'h2'

  function chooseDirection(toChildren: boolean) {
    const updated = new URLSearchParams(params)
    updated.set('richting', toChildren ? 'nakomelingen' : 'voorouders')
    updated.delete('weergave')
    resetOrigin()
    setParams(updated)
  }

  function showPedigree(mode: string) {
    const updated = new URLSearchParams(params)
    updated.delete('richting')
    updated.set('weergave', mode)
    setParams(updated)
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
            {t.family.relationOf(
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
            {t.family.tree.alsoInBranch}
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
                aria-label={t.family.tree.toggleLabel(node.open, relatives, name)}
              >
                {node.open ? <Minus size={16} /> : <Plus size={16} />}
                {relatives}
              </button>
            )}
            {node.parent && (
              <Link
                className="link"
                to={familyTree(member) + '?' + recenterParams}
                aria-label={t.family.tree.recenterLabel(name)}
              >
                <Crosshair size={17} />
                {t.family.tree.recenter}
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

  const titles = descendants ? t.family.tree.descendantGenerations : t.family.tree.ancestorGenerations
  return (
    <section className="pf-explorer">
      <div className="pf-toolbar pf-screen">
        <div className="pf-switch">
          <button
            type="button"
            aria-pressed={!descendants && !pedigree}
            onClick={() => chooseDirection(false)}
          >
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
          <button
            type="button"
            aria-pressed={pedigree && view === 'waaier'}
            onClick={() => showPedigree('waaier')}
          >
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
                  aria-label={t.family.tree.zoomOut}
                >
                  <Minus size={18} />
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => changeZoom(1)}
                  aria-label={t.family.tree.resetZoom(zoomPercent)}
                >
                  {zoomPercent}
                </button>
                <button
                  type="button"
                  className="link"
                  onClick={() => changeZoom(Math.min(2, zoom + 0.1))}
                  aria-label={t.family.tree.zoomIn}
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
          {!layout.root.relativeCount && <p>{t.family.tree.noRelatives(relatives, fullName(person))}</p>}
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
                <Heading>{titles[index] ?? t.family.tree.generation(index + 1)}</Heading>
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
                                t.family.relationOf(
                                  relation(node.parent.person, node.person),
                                  fullName(node.parent.person),
                                ),
                              graph.sourcesOf(node.person).length > 0 &&
                                t.family.sources.count(graph.sourcesOf(node.person).length),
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
