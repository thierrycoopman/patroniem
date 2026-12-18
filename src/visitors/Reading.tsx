import { lazy, Suspense } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, FileText, GitFork, Printer } from 'lucide-react'
import * as t from '../locales/index.ts'
import { discovery } from '../locales/nl/visitor'
import type { Story, Tree } from '../model'
import { nl } from '../nl'
import { effectiveCollectionId } from '../shared/collections'
import { safeImageUrl } from '../shared/urls'
import { isPublished } from '../shared/visibility'
import { usePreviewHref } from '../ui/preview'
import { Missing } from '../ui/Missing'
import { PageHead } from '../ui/PageHead'
import { usePageTitle } from '../ui/PageTitle'
import { PersonRow } from '../ui/PersonRow'
import { Collection } from './Collection'
import { ContentBlocks } from './ContentBlocks'
import { useVisitorGraph } from './graph'

const Article = lazy(() => import('../Article').then((module) => ({ default: module.Article })))

function StoryPage({ story, tree }: { story: Story; tree: Tree }) {
  const href = usePreviewHref()
  const graph = useVisitorGraph(tree)
  const image = safeImageUrl(story.image)
  const pages = tree.site.pages.filter((page) =>
    page.blocks.some((block) => block.type === 'story' && block.ref === story.id),
  )
  const people = story.people.flatMap((id) => {
    const person = graph.people.get(id)
    return person ? [person] : []
  })
  const sources = (story.relatedSources ?? []).flatMap((id) => {
    const source = graph.sources.get(id)
    return source ? [source] : []
  })
  const branches = tree.site.branches?.filter((branch) => story.branches?.includes(branch.id)) ?? []
  const related = people.length + sources.length + branches.length > 0
  return (
    <article className={'reading' + (related ? ' with-rail' : '')}>
      <div className="reading-main">
        <div className="article-trail">
          {pages.map((page) => (
            <Link className="back" key={page.id} to={href('/pagina/' + encodeURIComponent(page.id))}>
              <ArrowLeft size={18} aria-hidden />
              {page.title}
            </Link>
          ))}
          <button type="button" className="link" onClick={() => window.print()}>
            <Printer size={17} aria-hidden />
            {t.common.print}
          </button>
        </div>
        <h1>{story.title}</h1>
        {image && <img src={image} alt="" />}
        <Suspense fallback={<p role="status">{nl.waiting}</p>}>
          <Article story={story} tree={tree} />
        </Suspense>
      </div>
      {related && (
        <aside className="story-rail" aria-labelledby="in-dit-verhaal">
          <h2 id="in-dit-verhaal">{discovery.inStory}</h2>
          {people.length > 0 && (
            <div className="rows">
              {people.map((person) => (
                <PersonRow key={person.id} person={person} showPortrait={tree.site.charts.showPortraits} />
              ))}
            </div>
          )}
          {sources.map((source) => (
            <Link key={source.id} className="link" to={href('/bron/' + encodeURIComponent(source.id))}>
              <FileText size={18} aria-hidden />
              {source.title}
            </Link>
          ))}
          {branches.map((branch) => (
            <Link className="link" key={branch.id} to={href('/takken/' + encodeURIComponent(branch.id))}>
              <GitFork size={18} aria-hidden />
              {[branch.title, branch.place].filter(Boolean).join(' · ')}
            </Link>
          ))}
        </aside>
      )}
    </article>
  )
}

export function Reading({ tree }: { tree: Tree }) {
  const { id } = useParams()
  const { pathname } = useLocation()
  const graph = useVisitorGraph(tree)
  const isStory = pathname.startsWith('/verhaal/')
  const isPage = pathname.startsWith('/pagina/')
  const story = isStory ? tree.stories.find((item) => item.id === id && isPublished(item)) : undefined
  const page = isPage ? tree.site.pages.find((item) => item.id === id) : undefined
  const collection =
    !isStory && !isPage && id ? tree.site.collections.find((item) => item.id === id) : undefined
  const missing = (isStory && !story) || (isPage && !page) || (!isStory && !isPage && !!id && !collection)
  usePageTitle(
    story?.title || page?.title || collection?.title || discovery.collections,
    tree.site.title,
    !missing,
  )

  if (missing) return <Missing site={tree.site.title} />
  if (story) return <StoryPage story={story} tree={tree} />
  if (page) {
    return (
      <section className="directory">
        <PageHead title={page.title} lead={page.introduction} />
        <ContentBlocks tree={tree} items={page.blocks} />
      </section>
    )
  }
  const groups = collection ? [collection] : tree.site.collections
  const available = new Set(
    [...graph.sources.values()].map((source) => effectiveCollectionId(source, tree.site.collections)),
  )
  return (
    <section className="directory">
      <PageHead
        title={collection?.title ? collection.title : discovery.collections}
        back={collection ? { to: '/collecties', label: discovery.collections } : undefined}
      />
      {!groups.some((group) => available.has(group.id)) && <p>{discovery.emptyCollection}</p>}
      {groups.map((group) => (
        <Collection key={group.id} id={group.id} tree={tree} titled={!collection} />
      ))}
    </section>
  )
}
