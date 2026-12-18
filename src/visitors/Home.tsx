import { storyCover } from './storyCover'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { ArrowRight, GitFork } from 'lucide-react'
import { fullName, lifespan } from '../family/graph'
import { discovery } from '../locales/nl/visitor'
import type { Tree } from '../model'
import { nl } from '../nl'
import { formatNumber } from '../shared/format'
import { safeImageUrl } from '../shared/urls'
import { isPublished } from '../shared/visibility'
import { familyTree, profile } from '../ui/familyPaths'
import { usePreviewHref } from '../ui/preview'
import { PageHead } from '../ui/PageHead'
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
  const href = usePreviewHref()
  const { site, stories } = tree
  const { graph, names, places } = useFigures(tree)
  const people = [...graph.people.values()].slice(0, 4)
  const root = people[0]
  const visibleStories = stories.filter(isPublished)
  const featured = visibleStories.find((story) => storyCover(story, tree))
  const photo = featured && storyCover(featured, tree)
  const shortcuts = [
    { label: nl.persons, to: '/zoeken', value: graph.people.size },
    { label: nl.people, to: '/familienamen', value: names },
    { label: nl.places, to: '/plaatsen', value: places },
    { label: discovery.sources, to: '/collecties', value: graph.sources.size },
  ]
  usePageTitle(undefined, site.title)
  return (
    <>
      <section className={'welcome' + (!photo ? ' plain' : '')}>
        <div className="intro">
          <p className="eyebrow">{site.title}</p>
          <h1>{site.home.find((block) => block.type === 'search')?.heading || discovery.who}</h1>
          {site.introduction && <p className="introduction">{site.introduction}</p>}
          <SearchForm
            extra={
              root && (
                <Link className="link" to={href(familyTree(root))}>
                  <GitFork size={18} aria-hidden />
                  {discovery.viewTree}
                </Link>
              )
            }
          />
        </div>
        {featured && photo && (
          <Link className="hero-photo" to={href('/verhaal/' + encodeURIComponent(featured.id))}>
            <img src={photo} alt="" />
            <span>
              {featured.title}
              <ArrowRight size={20} aria-hidden />
            </span>
          </Link>
        )}
      </section>
      <nav className="figures" aria-label={discovery.figures}>
        {shortcuts.map(({ label, to, value }) => (
          <Link key={to} to={href(to)}>
            <strong>{formatNumber(value)}</strong> <span>{label}</span>
          </Link>
        ))}
      </nav>
      {!!site.highlights?.length && <ContentBlocks tree={tree} items={site.highlights} />}
      {!!site.branches?.length && !site.highlights?.some((block) => block.type === 'branches') && (
        <BranchCards tree={tree} compact />
      )}
      {root && (
        <section className="shelf">
          <div className="section-title">
            <h2>
              {site.charts.showPortraits && safeImageUrl(root.photo) ? nl.portrait : discovery.fromTree}
            </h2>
            <Link className="link" to={href('/zoeken')}>
              {nl.all}
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <div className="portraits">
            {people.map((person) => (
              <Link className="person" key={person.id} to={href(profile(person))}>
                <Portrait person={person} className="avatar avatar-lg" show={site.charts.showPortraits} />
                <span>
                  <strong>{fullName(person)}</strong>
                  <small>{lifespan(person)}</small>
                </span>
              </Link>
            ))}
          </div>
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
  const href = usePreviewHref()
  const { graph, names, places, centuries } = useFigures(tree)
  const maximum = Math.max(1, ...centuries.values())
  usePageTitle(nl.statistics, tree.site.title)
  return (
    <section className="directory">
      <PageHead title={nl.statistics} lead={discovery.statsHelp} />
      <div className="figures">
        {(
          [
            ['/zoeken', nl.persons, graph.people.size],
            ['/familienamen', nl.people, names],
            ['/plaatsen', nl.places, places],
            ['/takken', nl.branches, tree.site.branches?.length ?? 0],
          ] as const
        ).map(([url, label, count]) => (
          <Link key={url} to={href(url)} className="figure-reverse">
            <span>{label}</span> <strong>{formatNumber(count)}</strong>
          </Link>
        ))}
      </div>
      {!!centuries.size && (
        <section className="shelf">
          <h2>{discovery.century}</h2>
          <ul className="centuries">
            {[...centuries]
              .sort(([a], [b]) => a - b)
              .map(([start, count]) => (
                <li key={start}>
                  <span>
                    {start} – {start + 99}
                  </span>
                  <span className="bar" aria-hidden="true">
                    <i style={{ inlineSize: (count / maximum) * 100 + '%' }} />
                  </span>
                  <strong>{formatNumber(count)}</strong>
                </li>
              ))}
          </ul>
        </section>
      )}
    </section>
  )
}
