import { lazy, Suspense } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { fullName } from '../family/graph'
import { discovery } from '../locales/nl/visitor'
import type { Story, Tree } from '../model'
import { nl } from '../nl'
import { effectiveCollectionId } from '../shared/collections'
import { safeImageUrl } from '../shared/urls'
import { profile } from '../ui/familyPaths'
import { Missing } from '../ui/Missing'
import { usePageTitle } from '../ui/PageTitle'
import { Collection } from './Collection'
import { ContentBlocks } from './ContentBlocks'

const Article = lazy(() => import('../Article').then((module) => ({ default: module.Article })))

function StoryPage({ story, tree }: { story: Story; tree: Tree }) {
  const image = safeImageUrl(story.image)
  return (
    <article className="reading">
      <div className="article-trail">
        {tree.site.pages
          .filter((page) => page.blocks.some((block) => block.type === 'story' && block.ref === story.id))
          .map((page) => (
            <Link className="back" key={page.id} to={'/pagina/' + encodeURIComponent(page.id)}>
              ← {page.title}
            </Link>
          ))}
      </div>
      <h1>{story.title}</h1>
      {image && <img src={image} alt="" />}
      <Suspense fallback={<p role="status">{nl.waiting}</p>}>
        <Article story={story} tree={tree} />
      </Suspense>
      {tree.site.branches
        ?.filter((branch) => story.branches?.includes(branch.id))
        .map((branch) => (
          <Link className="btn" key={branch.id} to={'/takken/' + encodeURIComponent(branch.id)}>
            {[branch.title, branch.place].filter(Boolean).join(' · ')}
          </Link>
        ))}
      {tree.sources
        .filter((source) => story.relatedSources?.includes(source.id))
        .map((source) => (
          <Link key={source.id} className="btn" to={'/bron/' + encodeURIComponent(source.id)}>
            {source.title}
          </Link>
        ))}
      {tree.people
        .filter((person) => story.people.includes(person.id))
        .map((person) => (
          <Link key={person.id} className="btn" to={profile(person)}>
            {fullName(person)} <ArrowRight size={17} />
          </Link>
        ))}
    </article>
  )
}

export function Reading({ tree }: { tree: Tree }) {
  const { id } = useParams()
  const { pathname } = useLocation()
  const isStory = pathname.startsWith('/verhaal/')
  const isPage = pathname.startsWith('/pagina/')
  const story = isStory ? tree.stories.find((item) => item.id === id) : undefined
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
        <h1>{page.title}</h1>
        {page.introduction && <p className="introduction">{page.introduction}</p>}
        <ContentBlocks tree={tree} items={page.blocks} />
      </section>
    )
  }
  const groups = collection ? [collection] : tree.site.collections
  const available = new Set(
    tree.sources.map((source) => effectiveCollectionId(source, tree.site.collections)),
  )
  return (
    <section className="directory">
      <h1>{discovery.collections}</h1>
      {!groups.some((group) => available.has(group.id)) && <p>{discovery.emptyCollection}</p>}
      {groups.map((group) => (
        <Collection key={group.id} id={group.id} tree={tree} />
      ))}
    </section>
  )
}
