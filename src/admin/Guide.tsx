import { adminCopy as copy } from '../locales/nl/admin'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowRight, Printer } from 'lucide-react'
import { SearchBox } from './fields'
import { simplify } from '../shared/format'
import * as t from '../locales/index.ts'
import { guideLessons } from '../locales/nl/admin'

export function Guide() {
  const { id } = useParams()
  const [query, set] = useState('')
  const selected = guideLessons.find((l) => l[0] === id)
  const results = guideLessons.filter((l) => simplify(l.flat(2).join(' ')).includes(simplify(query)))
  return (
    <div className="guide">
      <div className="ad-heading">
        <h2>{copy.guide}</h2>
        <button className="btn" onClick={() => window.print()}>
          <Printer size={18} />
          {selected ? copy.printTopic : copy.printAll}
        </button>
      </div>
      {!selected && (
        <div className="guide-menu">
          <p>{copy.guideChoose}</p>
          <SearchBox label={copy.guideSearch} value={query} change={set} />
          {results.map(([slug, title, summary]) => (
            <Link className="ad-record" key={slug} to={'/beheer/handleiding/' + slug}>
              <span>
                <strong>{title}</strong>
                <small>{summary}</small>
              </span>
              <ArrowRight />
            </Link>
          ))}
          {!results.length && (
            <p>
              {copy.guideEmpty}{' '}
              <button className="ad-link" onClick={() => set('')}>
                {copy.showTopics}
              </button>
            </p>
          )}
        </div>
      )}
      {(selected ? [selected] : guideLessons).map(([slug, title, summary, path, steps, tip]) => (
        <article key={slug} className={selected ? '' : 'print-only'}>
          <Link to="/beheer/handleiding">{copy.backToTopics}</Link>
          <h3>{title}</h3>
          <p>{summary}</p>
          <ol>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="ad-note">{tip}</p>
          <Link className="btn primary" to={'/beheer/' + path}>
            {copy.goTo}
            {sectionsName(path)} <ArrowRight size={18} />
          </Link>
        </article>
      ))}
      {!selected && (
        <section className="guide-words">
          <h3>{t.guide.glossaryHeading}</h3>
          <dl>
            {t.guide.glossary.map(([word, meaning]) => (
              <div key={word}>
                <dt>{word}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  )
}
function sectionsName(path: string) {
  return (
    (
      {
        'verhalen/nieuw': copy.writeStory,
        werkplaats: copy.theWorkshop,
        media: copy.theMediaLibrary,
      } as Record<string, string>
    )[path] ||
    path ||
    copy.theOverview
  )
}
