import Markdown from 'react-markdown'
import type { Story } from './model'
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
        <Markdown skipHtml disallowedElements={['img', 'a']} unwrapDisallowed>
          {story.text}
        </Markdown>
      ) : (
        <p>{story.text}</p>
      )}
    </div>
  )
}
