import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowRight, FileText } from 'lucide-react'
import * as t from '../locales/index.ts'
import type { Person } from '../model'
import { profile } from '../ui/familyPaths'
import { FamilyTime } from './FamilyTime'
import { Place } from './common'
import { Evidence, sourcePath } from './Evidence'
import { timelineOrder, type Graph } from './graph'

export function Timeline({
  person,
  graph,
  embedded,
  showPortraits = true,
}: {
  person: Person
  graph: Graph
  embedded: boolean
  showPortraits?: boolean
}) {
  const [open, setOpen] = useState<number>()
  const { hash } = useLocation()
  const entries = useMemo(() => {
    const visible = person.events
      .map((event, index) => ({ event, index }))
      .filter(({ event }) => !event.sourceId || graph.sources.has(event.sourceId))
    if (
      (person.birth || person.birthPlace) &&
      !visible.some(({ event }) => /^(geboorte|geboren|birt)$/i.test(event.type))
    ) {
      visible.unshift({
        event: { type: t.family.timeline.birth, date: person.birth, place: person.birthPlace },
        index: -1,
      })
    }
    if (
      (person.death || person.deathPlace) &&
      !visible.some(({ event }) => /^(overlijden|overleden|deat)$/i.test(event.type))
    ) {
      visible.push({
        event: { type: t.family.timeline.death, date: person.death, place: person.deathPlace },
        index: -2,
      })
    }
    return visible.sort(timelineOrder)
  }, [person, graph.sources])
  const selectedId = open !== undefined ? person.events[open]?.sourceId : undefined
  const selected = selectedId ? graph.sources.get(selectedId) : undefined
  const Heading = embedded ? 'h3' : 'h2'
  const EventHeading = embedded ? 'h4' : 'h3'
  useEffect(() => {
    if (!/^#feit--?\d+$/.test(hash)) return
    const node = document.getElementById(hash.slice(1))
    node?.focus({ preventScroll: true })
    node?.scrollIntoView({ block: 'center' })
  }, [hash, person.id])
  return (
    <div className={'pf-timeline' + (selected ? ' pf-with-source' : '')}>
      <section>
        <Heading>{t.family.tabs.timeline}</Heading>
        <FamilyTime key={person.id} graph={graph} person={person} />
        {!entries.length ? (
          <p>{t.family.timeline.empty}</p>
        ) : (
          <ol>
            {entries.map(({ index, event }) => {
              const source = event.sourceId ? graph.sources.get(event.sourceId) : undefined
              return (
                <li key={index} id={'feit-' + index} tabIndex={-1}>
                  <Link className="pf-event-date" to={profile(person) + '/levensloop#feit-' + index}>
                    {event.date || t.family.timeline.dateUnknown}
                  </Link>
                  <EventHeading>{event.type}</EventHeading>
                  {event.place && <Place name={event.place} />}
                  {event.description && <p>{event.description}</p>}
                  {source && (
                    <>
                      <button
                        type="button"
                        className="link pf-wide pf-screen"
                        aria-expanded={open === index}
                        onClick={() => setOpen(open === index ? undefined : index)}
                      >
                        <FileText size={17} />
                        {open === index ? t.family.timeline.closeDocument : source.title}
                      </button>
                      <Link className="link pf-small" to={sourcePath(source, person, index)}>
                        <FileText size={17} /> {source.title}
                      </Link>
                    </>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </section>
      {selected && (
        <aside className="pf-source-pane pf-wide pf-screen" aria-label={t.family.timeline.openDocument}>
          <Heading>{selected.title}</Heading>
          <Link className="link" to={sourcePath(selected, person, open)}>
            {t.family.timeline.openOnOwnPage} <ArrowRight size={17} />
          </Link>
          <Evidence
            focus={person}
            key={selected.id}
            source={selected}
            graph={graph}
            showPortraits={showPortraits}
            headingLevel={embedded ? 4 : 3}
          />
        </aside>
      )}
    </div>
  )
}
