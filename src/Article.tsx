import { ArrowUpRight, ArrowRight } from 'lucide-react'
import Markdown from 'react-markdown'
import type { Placement, Story, Tree } from './model'
import { Link } from 'react-router'
import { Fragment } from 'react'
import { paragraphs } from './shared/paragraphs'
import { safeImageUrl } from './shared/urls'
import { isPublished } from './shared/visibility'
import { sourceUrl, storyUrl } from './ui/familyPaths'
import { usePreviewHref } from './ui/preview'
const articleElements = [
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'em',
  'strong',
  'del',
  'ul',
  'ol',
  'li',
  'code',
  'pre',
  'hr',
  'br',
]

function Insert({ entry, tree }: { entry: Placement; tree: Tree }) {
  const href = usePreviewHref()
  if (entry.type === 'story') {
    const target = tree.stories.find((s) => s.id === entry.ref && isPublished(s))
    return (
      target && (
        <Link className="article-reference" to={href(storyUrl(target.id))}>
          {target.title}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      )
    )
  }
  const source = tree.sources.find((s) => s.id === entry.ref && isPublished(s))
  const detail = entry.detail
    ? tree.sources.find((s) => s.id === entry.detail && isPublished(s))
    : source
  if (!source || !detail) return null
  const file = detail.files?.find((f) => !f.view.endsWith('.pdf'))
  const image = safeImageUrl(file ? '/api/media/' + file.view : detail.image) ?? safeImageUrl(source.image)
  const caption =
    detail !== source
      ? file?.caption.trim() || detail.title
      : source.files?.find((f) => !f.view.endsWith('.pdf'))?.caption.trim() || source.title
  return (
    <figure className="article-media">
      <Link to={href(sourceUrl(detail.id))}>
        {image && <img loading="lazy" decoding="async" src={image} alt="" />}
        <span>
          {caption} <ArrowUpRight size={16} aria-hidden="true" />
        </span>
      </Link>
    </figure>
  )
}

export function Article({ story, tree }: { story: Story; tree: Tree }) {
  const parts = paragraphs(story.text)
  const groups = new Map<number, Placement[]>()
  for (const entry of story.placements ?? []) {
    const at = Math.min(entry.after, parts.length)
    const entries = groups.get(at) ?? []
    entries.push(entry)
    groups.set(at, entries)
  }
  if (!groups.has(parts.length)) groups.set(parts.length, [])
  const stops = [...groups.keys()].sort((a, b) => a - b)
  return (
    <div className="article-copy">
      {(story.date || story.category) && (
        <small className="article-meta">
          {[
            story.category,
            story.date && /^\d{4}-\d{2}-\d{2}$/.test(story.date)
              ? story.date.split('-').reverse().join('-')
              : story.date,
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      )}
      {stops.map((end, index) => {
        const body = parts.slice(stops[index - 1] ?? 0, end).join('\n\n')
        const entries = groups.get(end) ?? []
        return (
          <Fragment key={end}>
            {body &&
              (story.format === 'markdown' ? (
                <Markdown
                  components={{ h1: ({ children }) => <h2>{children}</h2> }}
                  skipHtml
                  allowedElements={articleElements}
                  unwrapDisallowed
                >
                  {body}
                </Markdown>
              ) : (
                parts.slice(stops[index - 1] ?? 0, end).map((text, i) => <p key={i}>{text}</p>)
              ))}
            {entries.length > 0 && (
              <div className="article-inserts">
                {entries.map((entry, i) => (
                  <Insert key={i} entry={entry} tree={tree} />
                ))}
              </div>
            )}
          </Fragment>
        )
      })}
    </div>
  )
}
