import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ArrowRight, BookOpen, GitFork } from 'lucide-react'
import { fullName, lifespan, searchText } from '../family/graph'
import { discovery, visitor } from '../locales/nl/visitor'
import type { Person, Tree } from '../model'
import { nl } from '../nl'
import { isPublished } from '../shared/visibility'
import { familyTree } from '../ui/familyPaths'
import { usePreviewHref } from '../ui/preview'
import { Missing } from '../ui/Missing'
import { PageHead } from '../ui/PageHead'
import { usePageTitle } from '../ui/PageTitle'
import { PersonRow } from '../ui/PersonRow'
import { Results } from './Results'
import { useVisitorGraph } from './graph'

function useBranchMembers(tree: Tree) {
  const graph = useVisitorGraph(tree)
  const members = useMemo(() => {
    const groups = new Map<string, { person: Person; name: string; places: string }[]>()
    for (const entry of graph.searchIndex.values()) {
      for (const id of entry.person.branches ?? []) {
        const previous = groups.get(id)
        if (previous) previous.push(entry)
        else groups.set(id, [entry])
      }
    }
    return groups
  }, [graph])
  return { graph, members }
}

export function BranchCards({ tree, compact = false }: { tree: Tree; compact?: boolean }) {
  const href = usePreviewHref()
  const [filter, setFilter] = useState('')
  const deferred = useDeferredValue(filter)
  const words = useMemo(() => searchText(deferred).split(/\s+/).filter(Boolean), [deferred])
  const { graph, members } = useBranchMembers(tree)
  const indexed = useMemo(
    () =>
      (tree.site.branches ?? []).map((branch) => ({
        ...branch,
        search: searchText([branch.title, branch.place, branch.description].filter(Boolean).join(' ')),
      })),
    [tree.site.branches],
  )
  const cards = useMemo(
    () =>
      indexed.filter(
        (branch) =>
          words.every((word) => branch.search.includes(word)) ||
          members.get(branch.id)?.some(({ name }) => words.every((word) => name.includes(word))),
      ),
    [indexed, members, words],
  )
  return (
    <section className={compact ? 'shelf' : 'directory'}>
      {compact ? (
        <div className="section-title">
          <h2>{discovery.discoverBranch}</h2>
          <Link className="link" to={href('/takken')}>
            {discovery.branches(indexed.length)} <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
      ) : (
        <>
          <PageHead title={nl.branches} lead={discovery.branchSearchHelp} />
          <input
            className="indexfilter"
            aria-label={discovery.branchSearch}
            placeholder={discovery.branchPlaceholder}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </>
      )}
      <div className="branches">
        {cards.slice(0, compact ? 3 : cards.length).map((branch) => {
          const root = graph.people.get(branch.root ?? '')
          return (
            <Link key={branch.id} to={href('/takken/' + encodeURIComponent(branch.id))}>
              <span className="branch-label">{branch.title}</span>
              <strong>
                {branch.place ||
                  (root ? fullName(root) : branch.description?.split('. ')[0] || discovery.viewMembers)}
              </strong>
              {root && branch.place && (
                <span>{[fullName(root), lifespan(root)].filter(Boolean).join(' · ')}</span>
              )}
              <small>
                {visitor.countPeople(members.get(branch.id)?.length ?? 0)}
                <ArrowRight size={18} aria-hidden />
              </small>
            </Link>
          )
        })}
      </div>
      {!cards.length && <p>{discovery.noBranches}</p>}
    </section>
  )
}

export function Branches({ tree }: { tree: Tree }) {
  const href = usePreviewHref()
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const filter = params.get('naam') ?? ''
  const deferred = useDeferredValue(filter)
  const branch = tree.site.branches?.find((item) => item.id === id)
  const { graph, members } = useBranchMembers(tree)
  const people = useMemo(() => {
    const query = searchText(deferred)
    return (members.get(id ?? '') ?? [])
      .filter(({ name, places }) => [name, places].filter(Boolean).join(' ').includes(query))
      .map(({ person }) => person)
  }, [deferred, id, members])
  const heading = branch ? [branch.title, branch.place].filter(Boolean).join(' · ') : nl.branches
  usePageTitle(heading, tree.site.title, !id || !!branch)
  if (!id) return <BranchCards tree={tree} />
  if (!branch) return <Missing site={tree.site.title} />
  const root = graph.people.get(branch.root ?? '')
  const stories = tree.stories.filter((story) => isPublished(story) && story.branches?.includes(id))
  return (
    <section className="directory">
      <PageHead
        title={heading}
        lead={branch.description}
        back={{ to: '/takken', label: discovery.allBranches }}
      />
      {root && (
        <div className="branch-root">
          <PersonRow person={root} showPortrait={tree.site.charts.showPortraits} large />
          <Link className="btn primary" to={href(familyTree(root))}>
            <GitFork size={18} aria-hidden />
            {discovery.branchTree}
          </Link>
        </div>
      )}
      {stories.length > 0 && (
        <p className="chips">
          {stories.map((story) => (
            <Link className="btn" key={story.id} to={href('/verhaal/' + encodeURIComponent(story.id))}>
              <BookOpen size={18} aria-hidden />
              {story.title}
            </Link>
          ))}
        </p>
      )}
      <input
        className="indexfilter"
        aria-label={discovery.branchMemberSearch}
        placeholder={discovery.branchMemberPlaceholder}
        value={filter}
        onChange={(event) => {
          const next = new URLSearchParams(params)
          const value = event.target.value
          if (value) next.set('naam', value)
          else next.delete('naam')
          next.delete('pagina')
          setParams(next, { replace: true })
        }}
      />
      <Results key={id} people={people} graph={graph} showPortraits={tree.site.charts.showPortraits} />
    </section>
  )
}
