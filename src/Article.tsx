import Markdown from 'react-markdown'
import type { Placement, Story, Tree } from './model'
import { Link } from 'react-router'
import { Fragment } from 'react'
import { paragraphs } from './shared/paragraphs'
import { safeImageUrl } from './shared/urls'
const articleElements = [
  'p',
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
  if (entry.type === 'story') {
    const target = tree.stories.find((s) => s.id === entry.ref)
    return (
      target && (
        <Link className="content-link" to={'/verhaal/' + encodeURIComponent(target.id)}>
          {target.title}
        </Link>
      )
    )
  }
  const source = tree.sources.find((s) => s.id === entry.ref)
  const detail = entry.detail ? tree.sources.find((s) => s.id === entry.detail) : source
  if (!source || !detail) return null
  const file = source.files?.find((f) => !f.view.endsWith('.pdf'))
  const image = safeImageUrl(file ? '/api/media/' + file.view : source.image)
  return (
    <figure className="article-media">
      <Link to={'/bron/' + encodeURIComponent(detail.id)}>
        {image && <img loading="lazy" src={image} alt="" />}
        <span>{file?.caption.trim() || source.title}</span>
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
        <small>
          {[story.category, story.date && story.date.split('-').reverse().join('-')]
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
                <Markdown skipHtml allowedElements={articleElements} unwrapDisallowed>
                  {body}
                </Markdown>
              ) : (
                <p>{body}</p>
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
