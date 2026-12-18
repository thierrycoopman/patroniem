import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { searchText, type Graph } from '../family/graph'
import { discovery } from '../locales/nl/visitor'
import type { Person, Tree } from '../model'
import { nl } from '../nl'
import { formatNumber } from '../shared/format'
import { Missing } from '../ui/Missing'
import { PageHead } from '../ui/PageHead'
import { usePageTitle } from '../ui/PageTitle'
import { usePreviewHref } from '../ui/preview'
import { SearchForm } from './SearchForm'
import { Results } from './Results'
import { personPlaces, useVisitorGraph } from './graph'

type DirectoryProps = { tree: Tree; workspace?: Graph; embedded?: boolean }

function parsePeriod(query: string) {
  const pattern = /(^|[\s,])(?:(\d{3,4})\s*[-–]\s*(\d{3,4})?|[-–]\s*(\d{3,4})|(\d{4}))(?=$|[\s,])/g
  const currentYear = new Date().getFullYear()
  for (const match of query.matchAll(pattern)) {
    const [, leading, first, last, until, exact] = match
    const years = [first, last, until, exact].filter(Boolean).map(Number)
    if (years.some((year) => year < 100 || year > currentYear)) continue
    const start = exact ? Number(exact) : first ? Number(first) : undefined
    const end = exact ? Number(exact) : last || until ? Number(last || until) : undefined
    const offset = match.index + leading.length
    const display =
      start !== undefined && end !== undefined
        ? start === end
          ? String(start)
          : Math.min(start, end) + '–' + Math.max(start, end)
        : start !== undefined
          ? discovery.bornFrom(start)
          : discovery.bornUntil(end!)
    return {
      start: start !== undefined && end !== undefined ? Math.min(start, end) : start,
      end: start !== undefined && end !== undefined ? Math.max(start, end) : end,
      display,
      query: (query.slice(0, offset) + query.slice(match.index + match[0].length))
        .replace(/\s{2,}/g, ' ')
        .trim(),
    }
  }
}

export function Search({ tree, workspace, embedded = false }: DirectoryProps) {
  const [params] = useSearchParams()
  const { pathname, search } = useLocation()
  const query = params.get('q') || ''
  const rawNear = params.get('jaar')
  const parsedNear = rawNear && /^\d+$/.test(rawNear) ? Number(rawNear) : 0
  const near = Number.isInteger(parsedNear) && parsedNear > 0 ? parsedNear : 0
  const relative = params.get('familie') || ''
  const place = params.get('plaats') || ''
  const deferredQuery = useDeferredValue(query)
  const deferredNear = useDeferredValue(near)
  const deferredRelative = useDeferredValue(relative)
  const deferredPlace = useDeferredValue(place)
  const period = useMemo(() => parsePeriod(deferredQuery), [deferredQuery])
  const graph = useVisitorGraph(tree, workspace)
  const results = useMemo(() => {
    const words = searchText(period?.query ?? deferredQuery)
      .split(/[\s,]+/)
      .filter(Boolean)
    const location = searchText(deferredPlace)
    const family = searchText(deferredRelative)
    const matches: Person[] = []
    for (const {
      person,
      text,
      places,
      relatives,
      birthYear: first,
      deathYear: last,
    } of graph.searchIndex.values()) {
      if (!words.every((word) => text.includes(word)) || !places.includes(location)) continue
      if (deferredNear && (first === undefined || Math.abs(first - deferredNear) > 5)) continue
      if (period) {
        const start = first ?? last
        const end = last ?? first
        if (
          start === undefined ||
          end === undefined ||
          (period.end !== undefined && start > period.end) ||
          (period.start !== undefined && end < period.start)
        )
          continue
      }
      if (!family || relatives.includes(family)) matches.push(person)
    }
    return matches
  }, [graph, period, deferredQuery, deferredNear, deferredRelative, deferredPlace])
  const clearPeriod = new URLSearchParams(params)
  if (period?.query) clearPeriod.set('q', period.query)
  else clearPeriod.delete('q')
  clearPeriod.delete('pagina')
  usePageTitle(discovery.searchPeople, tree.site.title, !embedded)

  return (
    <section className="directory">
      <PageHead title={discovery.searchPeople} level={embedded ? 2 : 1} />
      <SearchForm advanced />
      {period && (
        <p className="period">
          {discovery.lived(
            period.start !== undefined && period.end !== undefined
              ? period.display
              : period.start !== undefined
                ? period.start + '–…'
                : '…–' + period.end,
          )}{' '}
          · <Link to={{ pathname: '/zoeken', search: clearPeriod.toString() }}>{discovery.clearPeriod}</Link>
        </p>
      )}
      <Results
        key={pathname + search}
        people={results}
        graph={graph}
        embedded={embedded}
        showPortraits={tree.site.charts.showPortraits}
      />
    </section>
  )
}

const indexPageSize = 100
const groupFrom = 24

function IndexListing({
  base,
  title,
  groups,
  level,
}: {
  base: string
  title: string
  groups: Map<string, Person[]>
  level: 2 | 3
}) {
  const href = usePreviewHref()
  const [filter, setFilter] = useState('')
  const [selectedPage, setSelectedPage] = useState(1)
  const deferred = useDeferredValue(filter)
  const indexed = useMemo(
    () =>
      [...groups]
        .map(([key, people]) => ({
          key,
          label: key || discovery.unknown,
          normalized: searchText(key || discovery.unknown),
          count: people.length,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, 'nl')),
    [groups],
  )
  const matches = useMemo(() => {
    const query = searchText(deferred)
    return indexed.filter(({ normalized }) => normalized.includes(query))
  }, [indexed, deferred])
  const pageCount = Math.ceil(matches.length / indexPageSize)
  const page = Math.max(1, Math.min(selectedPage, pageCount))
  // A long index reads as a register: one group per first letter. A short one stays a single list.
  const letters = useMemo(() => {
    const shown = matches.slice((page - 1) * indexPageSize, page * indexPageSize)
    if (shown.length <= groupFrom) return shown.length ? [['', shown] as const] : []
    const byLetter = new Map<string, typeof shown>()
    for (const entry of shown) {
      const letter = entry.normalized[0]?.toLocaleUpperCase('nl') || '–'
      const group = byLetter.get(letter)
      if (group) group.push(entry)
      else byLetter.set(letter, [entry])
    }
    return [...byLetter]
  }, [matches, page])
  const Letter = level === 2 ? 'h2' : 'h3'

  return (
    <>
      <input
        className="indexfilter"
        aria-label={discovery.filter(title)}
        placeholder={discovery.filterPlaceholder(title)}
        value={filter}
        onChange={(event) => {
          setFilter(event.target.value)
          setSelectedPage(1)
        }}
      />
      {letters.map(([letter, entries]) => (
        <section key={letter} className="letter">
          {letters.length > 1 && <Letter>{letter}</Letter>}
          <div className="nameindex">
            {entries.map(({ key, label, count }) => (
              <Link key={key || '__unknown__'} to={href(base + encodeURIComponent(key || '__onbekend__'))}>
                {label}
                <span>{formatNumber(count)}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {!matches.length && <p>{discovery.noResults}</p>}
      {pageCount > 1 && (
        <div className="paging">
          <button
            type="button"
            className="btn"
            disabled={page === 1}
            onClick={() => setSelectedPage(page - 1)}
          >
            {discovery.previous}
          </button>
          {discovery.page(page, pageCount)}
          <button
            type="button"
            className="btn"
            disabled={page === pageCount}
            onClick={() => setSelectedPage(page + 1)}
          >
            {discovery.next}
          </button>
        </div>
      )}
    </>
  )
}

export function IndexView({ tree, workspace, embedded = false }: DirectoryProps) {
  const { pathname, search } = useLocation()
  const place = pathname.startsWith('/plaats')
  const { name } = useParams()
  const groupKey = name === '__onbekend__' ? '' : name
  const graph = useVisitorGraph(tree, workspace)
  const groups = useMemo(() => {
    const index = new Map<string, Person[]>()
    for (const person of graph.people.values()) {
      const keys = new Set(place ? personPlaces(person, graph) : [person.last || ''])
      for (const key of keys) {
        const people = index.get(key)
        if (people) people.push(person)
        else index.set(key, [person])
      }
    }
    return index
  }, [graph, place])
  const title = place ? nl.places : nl.people
  const label = groupKey === '' ? discovery.unknown : groupKey
  const missing = name !== undefined && !groups.has(groupKey!)
  usePageTitle(label || title, tree.site.title, !embedded && !missing)
  if (missing) return <Missing site={tree.site.title} embedded={embedded} />
  return (
    <section className="directory">
      <PageHead
        title={label || title}
        level={embedded ? 2 : 1}
        back={name ? { to: place ? '/plaatsen' : '/familienamen', label: title } : undefined}
      />
      {name !== undefined ? (
        <Results
          key={pathname + search}
          people={groups.get(groupKey!) || []}
          graph={graph}
          embedded={embedded}
          showPortraits={tree.site.charts.showPortraits}
        />
      ) : (
        <IndexListing
          key={title}
          base={place ? '/plaats/' : '/familienaam/'}
          title={title}
          groups={groups}
          level={embedded ? 3 : 2}
        />
      )}
    </section>
  )
}
