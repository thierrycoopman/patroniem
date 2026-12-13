import { storyCover } from './storyCover'
import { useMemo } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  FileText,
  GitFork,
  MapPin,
  Users,
} from 'lucide-react'
import { fullName, lifespan } from '../family/graph'
import { discovery } from '../locales/nl/visitor'
import type { Tree } from '../model'
import { nl } from '../nl'
import { formatNumber } from '../shared/format'
import { safeImageUrl } from '../shared/urls'
import { familyTree, profile } from '../ui/familyPaths'
import { usePageTitle } from '../ui/PageTitle'
import { Portrait } from '../ui/Portrait'
import { BranchCards } from './Branches'
import { Collection } from './Collection'
import { ContentBlocks } from './ContentBlocks'
import { personPlaces, useVisitorGraph } from './graph'
import { SearchForm } from './SearchForm'

function useFigures(tree: Tree) {
  const graph = useVisitorGraph(tree)
  const figures = useMemo(() => {
    const surnames = new Set<string>()
    const places = new Set<string>()
    const centuries = new Map<number, number>()
    for (const { person, birthYear } of graph.searchIndex.values()) {
      surnames.add(person.last)
      for (const place of personPlaces(person, graph)) places.add(place)
      if (birthYear) {
        const century = Math.floor(birthYear / 100) * 100
        centuries.set(century, (centuries.get(century) ?? 0) + 1)
      }
    }
    return { names: surnames.size, places: places.size, centuries }
  }, [graph])
  return { graph, ...figures }
}

export function Home({ tree }: { tree: Tree }) {
  const { site, stories } = tree
  const { graph, names, places } = useFigures(tree)
  const people = [...graph.people.values()].slice(0, 4)
  const root = people[0]
  const featured = stories.find((story) => storyCover(story, tree))
  const photo = featured && storyCover(featured, tree)
  const shortcuts = [
    { label: nl.persons, to: '/zoeken', icon: Users, value: graph.people.size },
    { label: nl.people, to: '/familienamen', icon: BookOpen, value: names },
    { label: nl.places, to: '/plaatsen', icon: MapPin, value: places },
    { label: discovery.sources, to: '/collecties', icon: FileText, value: graph.sources.size },
  ]
  usePageTitle(undefined, site.title)
  return (
    <>
      <section className={'welcome' + (!photo ? ' plain' : '')}>
        <div className="intro">
          <p className="eyebrow">{site.title}</p>
          <h1>{site.home.find((block) => block.type === 'search')?.heading || discovery.who}</h1>
          {site.introduction && <p className="introduction">{site.introduction}</p>}
          <SearchForm />
        </div>
        {featured && photo && (
          <Link className="hero-photo" to={'/verhaal/' + encodeURIComponent(featured.id)}>
            <img src={photo} alt="" />
            <span>
              {featured.title}
              <ArrowUpRight size={20} />
            </span>
          </Link>
        )}
      </section>
      <div className="shortcuts">
        {shortcuts.map(({ label, to, icon: Icon, value }) => (
          <Link key={to} to={to}>
            <Icon strokeWidth={1.5} />
            <div>
              <strong>{formatNumber(value)}</strong> {label}
            </div>
            <ChevronRight size={17} />
          </Link>
        ))}
      </div>
      {!!site.highlights?.length && <ContentBlocks tree={tree} items={site.highlights} />}
      {!!site.branches?.length && !site.highlights?.some((block) => block.type === 'branches') && (
        <BranchCards tree={tree} compact />
      )}
      <div className="branch-root">
        <Link to="/statistieken">{discovery.stats} →</Link>
      </div>
      {root && (
        <section className="shelf">
          <div className="section-title">
            <h2>
              {site.charts.showPortraits && safeImageUrl(root.photo) ? nl.portrait : discovery.fromTree}
            </h2>
            <Link to="/zoeken">
              {nl.all}
              <ArrowRight size={17} />
            </Link>
          </div>
          <div className="portraits">
            {people.map((person) => (
              <Link key={person.id} to={profile(person)}>
                <Portrait person={person} className="portrait" show={site.charts.showPortraits} />
                <div>
                  <strong>{fullName(person)}</strong>
                  <small>{lifespan(person)}</small>
                </div>
              </Link>
            ))}
          </div>
          <Link className="btn" to={familyTree(root)}>
            <GitFork size={19} />
            {discovery.viewTree}
          </Link>
        </section>
      )}
      {site.home.map(
        (block) =>
          block.type === 'collection' && (
            <Collection key={block.collection} tree={tree} id={block.collection} />
          ),
      )}
    </>
  )
}

export function Statistics({ tree }: { tree: Tree }) {
  const { graph, names, places, centuries } = useFigures(tree)
  const maximum = Math.max(1, ...centuries.values())
  usePageTitle(nl.statistics, tree.site.title)
  return (
    <section className="directory">
      <h1>{nl.statistics}</h1>
      <p>{discovery.statsHelp}</p>
      <div className="nameindex">
        {(
          [
            ['/zoeken', nl.persons, graph.people.size],
            ['/familienamen', nl.people, names],
            ['/plaatsen', nl.places, places],
            ['/takken', nl.branches, tree.site.branches?.length ?? 0],
          ] as const
        ).map(([url, label, count]) => (
          <Link key={url} to={url}>
            {label}
            <span>{formatNumber(count)}</span>
          </Link>
        ))}
      </div>
      {!!centuries.size && <h2>{discovery.century}</h2>}
      {[...centuries]
        .sort(([a], [b]) => a - b)
        .map(([start, count]) => (
          <p className="century" key={start}>
            <span>
              {start} – {start + 99}
            </span>
            <meter min={0} max={maximum} value={count} aria-label={discovery.centuryLabel(start)} />
            {formatNumber(count)}
          </p>
        ))}
    </section>
  )
}
