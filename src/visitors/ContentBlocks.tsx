import { lazy, Suspense, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { blocks, type BlockType } from '../blocks'
import { fullName, lifespan, type Graph } from '../family/graph'
import * as t from '../locales/index.ts'
import type { Block, Story, Tree } from '../model'
import { safeImageUrl } from '../shared/urls'
import { isPublished } from '../shared/visibility'
import { branchUrl, kinship, pageUrl, profile, sourceUrl, storyUrl } from '../ui/familyPaths'
import { usePreviewHref } from '../ui/preview'
import { BranchCards } from './Branches'
import { Collection } from './Collection'
import { personPlaces, useVisitorGraph } from './graph'
import { SearchForm } from './SearchForm'
import { storyCover } from './storyCover'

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
  return points.length > 150
    ? points
        .slice(0, 150)
        .join('')
        .replace(/\s+\S*$/, '') + '…'
    : teaser
}

type RenderContext = {
  tree: Tree
  graph: Graph
  ref: string
  type: BlockType
  index: number
  href: (path: string) => string
  link: (url: string, title: string, detail?: string, image?: string) => ReactNode
}

function renderPersonLink({ type, ref, graph, tree, link }: RenderContext) {
  const person = graph.people.get(ref)
  if (!person) return null
  const path =
    type === 'kinship' ? kinship(person) : profile(person) + (type === 'timeline' ? '/levensloop' : '')
  const unknown = t.site.index.unknownName.toLocaleLowerCase('nl')
  const detail =
    type === 'family'
      ? t.site.content.partners +
        ': ' +
        (graph.partnersOf(person).map(fullName).join(', ') || unknown) +
        ' · ' +
        t.family.household.children +
        ': ' +
        (graph.childrenOf(person).map(fullName).join(', ') || unknown)
      : lifespan(person)
  return link(
    path,
    blocks[type] + ' · ' + fullName(person),
    detail,
    tree.site.charts.showPortraits ? person.photo : undefined,
  )
}

const blockRenderers: Record<BlockType, (context: RenderContext) => ReactNode> = {
  text: ({ ref, index }) => (
    <p key={index} className="introduction">
      {ref}
    </p>
  ),
  quote: ({ ref, index }) => <blockquote key={index}>{ref}</blockquote>,
  collection: ({ tree, ref, index }) => <Collection key={index} tree={tree} id={ref} />,
  branches: ({ tree, index }) => <BranchCards key={index} tree={tree} compact />,
  search: ({ index }) => <SearchForm key={index} />,
  latest: ({ tree, ref, index, href }) => {
    const articles = tree.stories
      .filter((story) => isPublished(story) && (!ref || story.category === ref))
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
      .slice(0, 4)
    return articles.length ? (
      <div key={index}>
        <h2>{ref || t.site.content.latestStories}</h2>
        {articles.map((story) => (
          <p key={story.id}>
            <Link to={href(storyUrl(story.id))}>{story.title}</Link>
          </p>
        ))}
      </div>
    ) : null
  },
  statistics: ({ graph, link }) => {
    const places = new Set([...graph.people.values()].flatMap((person) => personPlaces(person, graph)))
    return link(
      '/statistieken',
      t.site.content.statisticsTitle,
      t.site.results.people(graph.people.size) + ' · ' + t.site.content.locationCount(places.size),
    )
  },
  places: ({ link }) => link('/plaatsen', t.common.places),
  names: ({ link }) => link('/familienamen', t.common.people),
  page: ({ tree, ref, link }) => {
    const page = tree.site.pages.find((item) => item.id === ref)
    return page && link(pageUrl(page.id), page.title, page.introduction)
  },
  branch: ({ tree, ref, link }) => {
    const branch = tree.site.branches?.find((item) => item.id === ref)
    return branch && link(branchUrl(branch.id), branch.title, branch.place)
  },
  source: ({ graph, ref, link }) => {
    const source = graph.sources.get(ref)
    return source && link(sourceUrl(ref), source.title, source.citation, source.image)
  },
  story: ({ tree, ref, link }) => {
    const story = tree.stories.find((item) => item.id === ref && isPublished(item))
    return story && link(storyUrl(ref), story.title, storyTeaser(story), storyCover(story, tree))
  },
  tree: ({ graph, ref, tree, index }) => {
    const person = graph.people.get(ref)
    if (!person) return null
    return (
      <section className="pf-family" key={index}>
        <h2>{fullName(person)}</h2>
        <Suspense fallback={<p role="status">{t.common.waiting}</p>}>
          <BranchExplorer embedded graph={graph} person={person} settings={tree.site.charts} />
        </Suspense>
      </section>
    )
  },
  person: renderPersonLink,
  family: renderPersonLink,
  timeline: renderPersonLink,
  kinship: renderPersonLink,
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
        const blockType = type as BlockType
        const link = (url: string, title: string, detail?: string, image?: string) => {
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
        return blockRenderers[blockType]?.({ tree, graph, ref, type: blockType, index, href, link }) ?? null
      })}
    </div>
  )
}
