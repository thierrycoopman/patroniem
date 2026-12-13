import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { FileText } from 'lucide-react'
import { discoveries as copy } from '../locales/nl/discoveries'
import { family } from '../locales/nl/visitor'
import type { Person } from '../model'
import { safeImageUrl } from '../shared/urls'
import { profile } from '../ui/familyPaths'
import { familyTime, participants, type life } from './discoveries'
import { sourcePath } from './Evidence'
import { fullName, type Graph } from './graph'
import './discoveries.css'

function status(span: ReturnType<typeof life>, year: number) {
  if (!span) return copy.uncertain
  if (span.birth > year) return copy.before
  if (span.death < year) return copy.after
  if (span.birth === year && span.death !== year) return family.born
  if (span.death === year && span.birth !== year) return family.deceased
  return copy.alive
}

export function FamilyTime({ graph, person }: { graph: Graph; person: Person }) {
  const data = useMemo(() => familyTime(graph, person), [graph, person])
  const { hash } = useLocation()
  const anchor = useRef<HTMLDetailsElement>(null)
  const target = data?.moments.find((moment) => hash === '#familietijd-' + moment.index)
  const initial = target ?? data?.moments.find((moment) => moment.source) ?? data?.moments[0]
  const [selection, setSelection] = useState({
    year: initial?.year ?? data?.span.birth,
    index: initial?.index,
  })
  const [limit, setLimit] = useState(10)
  useEffect(() => {
    if (!target || !anchor.current) return
    anchor.current.open = true
    anchor.current.querySelector('summary')?.focus({ preventScroll: true })
    anchor.current.scrollIntoView({ block: 'start' })
  }, [target])
  if (!data) return null
  const { moments, rows, span, start, end } = data
  const year = selection.year ?? span.birth
  const current = moments.find((moment) => moment.index === selection.index && moment.year === year)
  const source = current?.source
  const image = safeImageUrl(source?.image)
  const roles = source && participants(graph, source)
  const position = (value: number) => ((value - start) / Math.max(end - start, 1)) * 100 + '%'
  const shown = rows.filter(
    ({ person: member }, index) => index < limit || member === person || roles?.has(member),
  )
  const count = shown.filter((row) => row.span && row.span.birth <= year && year <= row.span.death).length

  return (
    <details className="pf-discovery pf-time pf-screen" ref={anchor}>
      <summary>{copy.time}</summary>
      {moments.length ? <p>{copy.timeHint}</p> : span.birth !== span.death && <p>{copy.yearHint}</p>}
      {moments.length > 0 && moments.length <= 4 && (
        <div className="pf-switch pf-moments" role="group" aria-label={copy.event}>
          {moments.map((moment) => (
            <button
              type="button"
              aria-pressed={current === moment}
              key={moment.index}
              onClick={() => setSelection({ year: moment.year, index: moment.index })}
            >
              {moment.year} · {moment.event.type}
            </button>
          ))}
        </div>
      )}
      {moments.length > 4 && (
        <label className="pf-choice">
          {copy.event}
          <select
            value={current?.index ?? ''}
            onChange={(event) => {
              const chosen = moments.find((moment) => String(moment.index) === event.target.value)
              setSelection({ year: chosen?.year ?? year, index: chosen?.index })
            }}
          >
            <option value="">{copy.yearOnly}</option>
            {moments.map(({ event, index }) => (
              <option key={index} value={index}>
                {[event.date, event.type, event.place].filter(Boolean).join(' · ')}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="pf-year">
        <strong>{year}</strong>
        {span.birth !== span.death && (
          <input
            type="range"
            min={span.birth}
            max={span.death}
            aria-label={copy.timeLabel(fullName(person))}
            value={year}
            onChange={(event) => setSelection({ year: event.target.valueAsNumber, index: undefined })}
          />
        )}
      </div>
      {source && (
        <div className="pf-time-source">
          {image && <img src={image} alt="" loading="lazy" />}
          <div>
            <Link to={sourcePath(source, person, current.index) + '&tijd=1'}>
              <FileText size={18} aria-hidden />
              {source.title}
            </Link>
            <p>{copy.roleHint}</p>
          </div>
        </div>
      )}
      <div className="pf-life-axis" aria-hidden="true">
        <span>{copy.family}</span>
        <span>{start}</span>
        <span>{end}</span>
        <span>{copy.inYear(year)}</span>
      </div>
      <div role="list" aria-label={copy.inYear(year)}>
        {shown.map(({ person: member, span: dates }) => {
          const active = dates && dates.birth <= year && year <= dates.death
          const labels = roles?.get(member)
          return (
            <div
              key={member.id}
              role="listitem"
              className="pf-life"
              data-active={!!active}
              data-named={!!labels}
            >
              <Link to={profile(member) + '?van=' + encodeURIComponent(person.id)}>
                <strong>{fullName(member)}</strong>
                <small>
                  {dates
                    ? dates.birth + ' – ' + dates.death
                    : [member.birth || '?', member.death || '?'].join(' – ')}
                </small>
              </Link>
              <div className="pf-track" aria-hidden="true">
                {dates && (
                  <span
                    style={{
                      left: position(dates.birth),
                      right: 'calc(100% - ' + position(dates.death) + ')',
                    }}
                  />
                )}
                <i style={{ left: position(year) }} />
              </div>
              <div>
                {(!active || !labels) && status(dates, year)}
                {labels && (
                  <strong>
                    <span className="sr-only">{copy.sourceRole} </span>
                    {[...labels].join(' · ') || copy.named}
                  </strong>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <p role="status">{copy.yearSummary(year, count)}</p>
      {shown.length < rows.length && (
        <button className="btn" type="button" onClick={() => setLimit(limit + 10)}>
          {copy.more}
        </button>
      )}
    </details>
  )
}
