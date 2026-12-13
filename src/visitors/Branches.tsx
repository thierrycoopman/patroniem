import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ArrowRight, GitFork } from 'lucide-react'
import { fullName, lifespan, searchText } from '../family/graph'
import { discovery, visitor } from '../locales/nl/visitor'
import type { Person, Tree } from '../model'
import { nl } from '../nl'
import { familyTree, profile } from '../ui/familyPaths'
import { Missing } from '../ui/Missing'
import { usePageTitle } from '../ui/PageTitle'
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
  const [filter, setFilter] = useState('')
  const deferred = useDeferredValue(filter)
  const query = searchText(deferred)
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
          branch.search.includes(query) || members.get(branch.id)?.some(({ name }) => name.includes(query)),
      ),
    [indexed, members, query],
  )
  return (
    <section className="shelf">
      {compact ? (
        <div className="section-title">
          <h2>{discovery.discoverBranch}</h2>
          <Link to="/takken">
            {discovery.branches(indexed.length)} <ArrowRight size={17} />
          </Link>
        </div>
      ) : (
        <>
          <h1>{nl.branches}</h1>
          <p>{discovery.branchSearchHelp}</p>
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
            <Link key={branch.id} to={'/takken/' + encodeURIComponent(branch.id)}>
              <span className="branch-label">
                <GitFork size={19} />
                {branch.title}
                <ArrowRight size={18} />
              </span>
              <strong>
                {branch.place ||
                  (root ? fullName(root) : branch.description?.split('. ')[0] || discovery.viewMembers)}
              </strong>
              {root && branch.place && (
                <span>{[fullName(root), lifespan(root)].filter(Boolean).join(' · ')}</span>
              )}
              <small>{visitor.countPeople(members.get(branch.id)?.length ?? 0)}</small>
            </Link>
          )
        })}
      </div>
      {!cards.length && <p>{discovery.noBranches}</p>}
    </section>
  )
}

export function Branches({ tree }: { tree: Tree }) {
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
  return (
    <section className="directory">
      <Link to="/takken">← {discovery.allBranches}</Link>
      <h1>{heading}</h1>
      {branch.description && <p className="introduction">{branch.description}</p>}
      {root && (
        <div className="branch-root">
          <Link to={profile(root)}>{[fullName(root), lifespan(root)].filter(Boolean).join(' · ')}</Link>
          <Link className="btn primary" to={familyTree(root)}>
            <GitFork size={18} />
            {discovery.branchTree}
          </Link>
        </div>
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
      {tree.stories
        .filter((story) => story.branches?.includes(id))
        .map((story) => (
          <Link className="btn" key={story.id} to={'/verhaal/' + encodeURIComponent(story.id)}>
            {story.title}
          </Link>
        ))}
      <Results key={id} people={people} graph={graph} />
    </section>
  )
}
