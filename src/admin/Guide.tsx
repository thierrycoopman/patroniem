import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowRight, Printer } from 'lucide-react'
import { SearchBox, simplify } from './fields'
import { t } from '../locale/index.ts'

// Slug in the address, catalogue entry and the administration screen the lesson leads to.
const outline = [
  ['begin', 'firstVisit', ''],
  ['verhalen', 'stories', 'verhalen/nieuw'],
  ['media', 'media', 'media'],
  ['pagina', 'page', 'website'],
  ['website', 'website', 'website'],
  ['personen', 'people', 'personen'],
  ['takken', 'branches', 'website'],
  ['publiceren', 'publish', 'publiceren'],
  ['herstellen', 'restore', 'geschiedenis'],
  ['inlezen', 'import', 'inlezen'],
  ['reservekopie', 'backup', 'reservekopie'],
  ['meldingen', 'reports', 'meldingen'],
] as const
const lessons = outline.map(([slug, key, path]) => {
  const { title, summary, steps, tip } = t.guide.lessons[key]
  return [slug, title, summary, path, steps, tip] as const
})
const glossary = t.guide.glossary

export function Guide() {
  const { id } = useParams()
  const [query, set] = useState('')
  const selected = lessons.find((l) => l[0] === id)
  const results = lessons.filter((l) => simplify(l.flat(2).join(' ')).includes(simplify(query)))
  return (
    <div className="guide">
      <div className="ad-heading">
        <h2>{t.guide.heading}</h2>
        <button className="btn" onClick={() => window.print()}>
          <Printer size={18} />
          {selected ? t.guide.printLesson : t.guide.printAll}
        </button>
      </div>
      {!selected && (
        <div className="guide-menu">
          <p>{t.guide.intro}</p>
          <SearchBox label={t.guide.searchLabel} value={query} change={set} />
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
              {t.guide.noResults}{' '}
              <button className="ad-link" onClick={() => set('')}>
                {t.guide.showAll}
              </button>
            </p>
          )}
        </div>
      )}
      {(selected ? [selected] : lessons).map(([slug, title, summary, path, steps, tip]) => (
        <article key={slug} className={selected ? '' : 'print-only'}>
          <Link to="/beheer/handleiding">{t.guide.backToAll}</Link>
          <h3>{title}</h3>
          <p>{summary}</p>
          <ol>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="ad-note">{tip}</p>
          <Link className="btn primary" to={'/beheer/' + path}>
            {t.guide.goTo(sectionsName(path))} <ArrowRight size={18} />
          </Link>
        </article>
      ))}
      {!selected && (
        <section className="guide-words">
          <h3>{t.guide.glossaryHeading}</h3>
          <dl>
            {glossary.map(([word, meaning]) => (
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
  const names = t.guide.sections
  return (
    (
      {
        '': names.overview,
        'verhalen/nieuw': names.writeStory,
        inlezen: names.import,
        media: names.media,
        website: names.website,
        personen: names.people,
        publiceren: names.publish,
        geschiedenis: names.history,
        reservekopie: names.backup,
        meldingen: names.reports,
      } as Record<string, string>
    )[path] ?? path
  )
}
