import Markdown from 'react-markdown'
import type { Story } from './model'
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

export function Article({ story }: { story: Story }) {
  return (
    <div className="article-copy">
      {(story.date || story.category) && (
        <small>
          {[story.category, story.date && story.date.split('-').reverse().join('-')]
            .filter(Boolean)
            .join(' · ')}
        </small>
      )}
      {story.format === 'markdown' ? (
        <Markdown skipHtml allowedElements={articleElements} unwrapDisallowed>
          {story.text}
        </Markdown>
      ) : (
        <p>{story.text}</p>
      )}
    </div>
  )
}
