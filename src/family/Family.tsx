import * as t from '../locales/index.ts'
import { lazy, Suspense } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, BookOpen, CalendarDays, GitFork, MapPin, Route, Users } from 'lucide-react'
import { Suggestion } from '../Corrections'
import { discovery, family } from '../locales/nl/visitor'
import type { Tree } from '../model'
import { nl } from '../nl'
import { familyTree, kinship, profile } from '../ui/familyPaths'
import { usePreviewHref } from '../ui/preview'
import { Missing } from '../ui/Missing'
import { usePageTitle } from '../ui/PageTitle'
import { Portrait } from '../ui/Portrait'
import { useVisitorGraph } from '../visitors/graph'
import { PageActions, Place } from './common'
import { SourcePage } from './Evidence'
import { fullName, lifespan, type Graph } from './graph'
import { Household, Sources } from './Household'
import { Timeline } from './Timeline'
import './family.css'

const BranchExplorer = lazy(() => import('./Explorer').then((module) => ({ default: module.BranchExplorer })))
const Kinship = lazy(() => import('./Kinship').then((module) => ({ default: module.Kinship })))

export default function Family({
  tree,
  workspace,
  embedded = false,
}: {
  tree: Tree
  workspace?: Graph
  embedded?: boolean
}) {
  const { id = '', '*': splat = '' } = useParams()
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const graph = useVisitorGraph(tree, workspace)
  const person = graph.people.get(id)
  const from = graph.people.get(params.get('van') ?? '')
  const sourceRoute = pathname.startsWith('/bron/')
  const treeRoute = pathname.startsWith('/stamboom/')
  const kinshipRoute = pathname.startsWith('/verwantschap/')
  const source = sourceRoute ? graph.sources.get(id) : undefined
  const subpage = splat.replace(/\/+$/, '')
  const section = treeRoute ? 'tree' : kinshipRoute ? 'kinship' : subpage
  const bySection = {
    '': family.household,
    levensloop: family.timeline,
    tree: nl.tree,
    kinship: family.kinship,
    bronnen: discovery.sources,
  }
  const activeSection = sourceRoute
    ? undefined
    : Object.hasOwn(bySection, section)
      ? bySection[section as keyof typeof bySection]
      : undefined
  const href = usePreviewHref()
  const view = params.get('weergave')
  const descendants = params.get('richting') === 'nakomelingen'
  const chartTitle =
    descendants
      ? t.family.tree.descendants
      : view === 'kwartierstaat'
        ? t.family.tree.pedigree
        : view === 'waaier'
          ? t.family.tree.fan
          : undefined
  usePageTitle(
    source?.title ||
      (person && activeSection
        ? [fullName(person), (treeRoute && chartTitle) || activeSection].join(' · ')
        : undefined),
    tree.site.title,
    !embedded && (sourceRoute ? !!source : !!person && !!activeSection),
  )
  if (sourceRoute) {
    return source ? (
      <SourcePage
        offline={!!workspace}
        embedded={embedded}
        source={source}
        graph={graph}
        from={from}
        showPortraits={tree.site.charts.showPortraits}
        key={id}
      />
    ) : (
      <Missing site={tree.site.title} embedded={embedded} />
    )
  }
  if (!person || !activeSection) return <Missing site={tree.site.title} embedded={embedded} />
  const root = profile(person)
  const sections = [
    { id: '', path: root, label: family.household, icon: Users },
    { id: 'levensloop', path: root + '/levensloop', label: family.timeline, icon: CalendarDays },
    { id: 'tree', path: familyTree(person), label: nl.tree, icon: GitFork },
    { id: 'kinship', path: kinship(person), label: family.kinship, icon: Route },
    { id: 'bronnen', path: root + '/bronnen', label: discovery.sources, icon: BookOpen },
  ]
  const back = from ? (treeRoute ? familyTree(from) : profile(from)) : '/zoeken'
  const Heading = embedded ? 'h2' : 'h1'

  return (
    <article className="pf-family" key={id}>
      <div className="pf-toolbar pf-screen">
        <Link to={href(back)} className="back">
          <ArrowLeft size={18} aria-hidden />
          {from ? t.family.backTo(fullName(from)) : t.common.findPeople}
        </Link>
        <PageActions offline={!!workspace} />
      </div>
      <header className="pf-heading">
        <Portrait person={person} show={tree.site.charts.showPortraits} className="avatar avatar-lg" />
        <div>
          <Heading>{fullName(person)}</Heading>
          <div className="pf-meta">
            {lifespan(person) && (
              <span>
                <CalendarDays size={18} aria-hidden />
                {lifespan(person)}
              </span>
            )}
            {person.birthPlace && (
              <span>
                <MapPin size={18} aria-hidden />
                <Place name={person.birthPlace} />
              </span>
            )}
            {tree.site.branches
              ?.filter((branch) => person.branches?.includes(branch.id))
              .map((branch) => (
                <span key={branch.id}>
                  <GitFork size={18} aria-hidden />
                  <Link to={href('/takken/' + encodeURIComponent(branch.id))}>
                    {[branch.title, branch.place].filter(Boolean).join(' · ')}
                  </Link>
                </span>
              ))}
          </div>
        </div>
      </header>
      <nav className="pf-tabs pf-screen" aria-label={family.tabs}>
        {sections.map(({ id, path, label, icon: Icon }) => (
          <Link
            key={path}
            to={href(path + (from ? '?van=' + encodeURIComponent(from.id) : ''))}
            aria-current={section === id ? 'page' : undefined}
          >
            <Icon size={18} aria-hidden /> {label}
          </Link>
        ))}
      </nav>
      <Suspense fallback={<p role="status">{nl.waiting}</p>}>
        {section === '' && <Household person={person} graph={graph} tree={tree} embedded={embedded} />}
        {section === 'levensloop' && (
          <Timeline
            person={person}
            graph={graph}
            embedded={embedded}
            showPortraits={tree.site.charts.showPortraits}
          />
        )}
        {section === 'tree' && (
          <BranchExplorer person={person} graph={graph} settings={tree.site.charts} embedded={embedded} />
        )}
        {section === 'kinship' && (
          <Kinship
            person={person}
            graph={graph}
            embedded={embedded}
            showPortraits={tree.site.charts.showPortraits}
          />
        )}
        {section === 'bronnen' && <Sources person={person} graph={graph} embedded={embedded} />}
      </Suspense>
      {!workspace && <Suggestion person={person} />}
    </article>
  )
}
