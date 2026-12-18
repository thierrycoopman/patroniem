import { storyCover } from './storyCover'
import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { blocks } from '../blocks'
import { fullName, lifespan } from '../family/graph'
import { discovery, visitor } from '../locales/nl/visitor'
import type { Block, Story, Tree } from '../model'
import { nl } from '../nl'
import { safeImageUrl } from '../shared/urls'
import { isPublished } from '../shared/visibility'
import { kinship, profile } from '../ui/familyPaths'
import { usePreviewHref } from '../ui/preview'
import { BranchCards } from './Branches'
import { Collection } from './Collection'
import { personPlaces, useVisitorGraph } from './graph'
import { SearchForm } from './SearchForm'

const BranchExplorer = lazy(() =>
  import('../family/Explorer').then((module) => ({ default: module.BranchExplorer })),
)

function storyTeaser(story: Story) {
  const text =
    story.format === 'markdown'
      ? story.text
          .replace(/^```[^\n]*\n[^]*?^```.*$/gm, '')
          .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/^\s{0,3}(?:[#>*+-]+|\d+\.)\s+/gm, '')
          .replace(/[\x60*_~]/g, '')
      : story.text
  const teaser = text.replace(/\s+/g, ' ').trim()
  const points = Array.from(teaser)
  return points.length > 150 ? points.slice(0, 150).join('').replace(/\s+\S*$/, '') + '…' : teaser
}

export function ContentBlocks({ tree, items }: { tree: Tree; items: Block[] }) {
  const href = usePreviewHref()
  const graph = useVisitorGraph(tree)
  return (
    <div
      className={
        'content-blocks' +
        (items.length > 1 && items.every((item) => item.type === 'story' || item.type === 'page')
          ? ' story-index'
          : '')
      }
    >
      {items.map(({ type, ref }, index) => {
        function link(url: string, title: string, detail?: string, image?: string) {
          const photo = safeImageUrl(image)
          return (
            <Link className="content-link" key={index} to={href(url)}>
              {photo && <img loading="lazy" src={photo} alt="" />}
              <span>
                <strong>{title}</strong>
                {detail && <small>{detail}</small>}
              </span>
              <ArrowRight size={19} />
            </Link>
          )
        }

        if (type === 'text')
          return (
            <p key={index} className="introduction">
              {ref}
            </p>
          )
        if (type === 'quote') return <blockquote key={index}>{ref}</blockquote>
        if (type === 'collection') return <Collection key={index} tree={tree} id={ref} />
        if (type === 'branches') return <BranchCards key={index} tree={tree} compact />
        if (type === 'search') return <SearchForm key={index} />
        if (type === 'latest') {
          const articles = tree.stories
            .filter((story) => isPublished(story) && (!ref || story.category === ref))
            .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
            .slice(0, 4)
          return articles.length ? (
            <div key={index}>
              <h2>{ref || discovery.recent}</h2>
              {articles.map((story) => (
                <p key={story.id}>
                  <Link to={href('/verhaal/' + encodeURIComponent(story.id))}>{story.title}</Link>
                </p>
              ))}
            </div>
          ) : null
        }
        if (type === 'statistics') {
          const places = new Set([...graph.people.values()].flatMap((person) => personPlaces(person, graph)))
          return link(
            '/statistieken',
            discovery.familyFigures,
            visitor.countPeople(graph.people.size) + ' · ' + discovery.locationCount(places.size),
          )
        }
        if (type === 'places') return link('/plaatsen', nl.places)
        if (type === 'names') return link('/familienamen', nl.people)
        if (type === 'page') {
          const page = tree.site.pages.find((item) => item.id === ref)
          return page && link('/pagina/' + encodeURIComponent(page.id), page.title, page.introduction)
        }
        if (type === 'branch') {
          const branch = tree.site.branches?.find((item) => item.id === ref)
          return branch && link('/takken/' + encodeURIComponent(branch.id), branch.title, branch.place)
        }
        if (type === 'source') {
          const source = graph.sources.get(ref)
          return (
            source && link('/bron/' + encodeURIComponent(ref), source.title, source.citation, source.image)
          )
        }
        if (type === 'story') {
          const story = tree.stories.find((item) => item.id === ref && isPublished(item))
          return (
            story &&
            link(
              '/verhaal/' + encodeURIComponent(ref),
              story.title,
              storyTeaser(story),
              storyCover(story, tree),
            )
          )
        }
        const person = graph.people.get(ref)
        if (!person) return null
        if (type === 'tree') {
          return (
            <section className="pf-family" key={index}>
              <h2>{fullName(person)}</h2>
              <Suspense fallback={<p role="status">{nl.waiting}</p>}>
                <BranchExplorer embedded graph={graph} person={person} settings={tree.site.charts} />
              </Suspense>
            </section>
          )
        }
        const path =
          type === 'kinship' ? kinship(person) : profile(person) + (type === 'timeline' ? '/levensloop' : '')
        const unknown = discovery.unknown.toLocaleLowerCase('nl')
        const detail =
          type === 'family'
            ? discovery.partners +
              ': ' +
              (graph.partnersOf(person).map(fullName).join(', ') || unknown) +
              ' · ' +
              discovery.children +
              ': ' +
              (graph.childrenOf(person).map(fullName).join(', ') || unknown)
            : lifespan(person)
        return link(
          path,
          blocks[type as keyof typeof blocks] + ' · ' + fullName(person),
          detail,
          tree.site.charts.showPortraits ? person.photo : undefined,
        )
      })}
    </div>
  )
}
