import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, CalendarDays, ChevronRight, FileText, MapPin } from 'lucide-react'
import * as t from '../locales/index.ts'
import type { Person, Source } from '../model'
import { safeImageUrl, safeMediaKey } from '../shared/urls'
import { profile, sourceUrl } from '../ui/familyPaths'
import { fullName, type Graph } from './graph'
import { PageActions, PersonLink, Place } from './common'
import { SourceDiscoveries } from './SourceDiscoveries'

export function sourcePath(source: Source, person: Person, event?: number) {
  return sourceUrl(source.id, person.id, event)
}

export function SourceLink({ source, person, event }: { source: Source; person: Person; event?: number }) {
  return (
    <Link className="person pf-document" to={sourcePath(source, person, event)}>
      <FileText size={22} aria-hidden />
      <span>
        <strong>{source.title}</strong>
        <small>{[source.date, source.place, source.citation].filter(Boolean).join(' · ')}</small>
      </span>
      <ChevronRight size={18} aria-hidden />
    </Link>
  )
}

export function Evidence({
  source,
  graph,
  focus,
  showPortraits = true,
  headingLevel = 3,
}: {
  source: Source
  graph: Graph
  focus?: Person
  showPortraits?: boolean
  headingLevel?: 2 | 3 | 4
}) {
  const [enlarged, setEnlarged] = useState(false)
  const [failedUrl, setFailedUrl] = useState<string>()
  const [failedFiles, setFailedFiles] = useState<ReadonlySet<string>>(() => new Set())
  const image = safeImageUrl(source.image)
  const Heading = headingLevel === 2 ? 'h2' : headingLevel === 3 ? 'h3' : 'h4'
  return (
    <>
      {image && failedUrl !== image && (
        <figure className="pf-scan">
          <button
            type="button"
            className="link pf-screen"
            onClick={() => setEnlarged(!enlarged)}
            aria-pressed={enlarged}
          >
            {enlarged ? t.family.source.shrinkImage : t.family.source.enlargeImage}
          </button>
          <div tabIndex={0} role="region" aria-label={t.family.source.imageRegion}>
            <img
              src={image}
              className={enlarged ? 'pf-enlarged' : undefined}
              alt={source.title}
              onError={() => setFailedUrl(image)}
            />
          </div>
        </figure>
      )}
      {source.files?.map((file, index) => {
        const url = '/api/media/' + file.view
        const media = safeMediaKey(url)
        if (!media) return null
        if (media.endsWith('.pdf')) {
          return (
            <a key={index} className="btn" href={url} download>
              {t.family.source.downloadPdf(file.caption || source.title)}
            </a>
          )
        }
        if (image === url) return file.caption ? <p key={file.view}>{file.caption}</p> : null
        if (failedFiles.has(url)) return <p key={file.view}>{t.family.source.imageUnavailable}</p>
        return (
          <figure key={file.view} className="pf-file">
            <img
              loading="lazy"
              src={url}
              alt={file.caption || source.title}
              onError={() => setFailedFiles((prev) => new Set(prev).add(url))}
            />
            {file.caption && <figcaption>{file.caption}</figcaption>}
          </figure>
        )
      })}
      {image && failedUrl === image && <p>{t.family.source.imageUnavailable}</p>}
      {source.text && (
        <div className="pf-transcription">
          <Heading>{t.family.source.transcription}</Heading>
          <p>{source.text}</p>
        </div>
      )}
      {source.citation && (
        <div className="pf-citation">
          <Heading>{t.family.source.citation}</Heading>
          <p>{source.citation}</p>
        </div>
      )}
      {source.participants.some((entry) => graph.people.has(entry.personId)) && (
        <section className="pf-mentioned">
          <Heading>{t.family.source.participants}</Heading>
          {source.participants.map(({ personId, role }, index) => {
            const member = graph.people.get(personId)
            return (
              member && (
                <PersonLink
                  key={`${personId}:${role}:${index}`}
                  person={member}
                  role={role}
                  showPortrait={showPortraits}
                />
              )
            )
          })}
        </section>
      )}
      <SourceDiscoveries
        key={source.id}
        source={source}
        graph={graph}
        focus={focus}
        showPortraits={showPortraits}
      />
    </>
  )
}

export function SourcePage({
  source,
  graph,
  from,
  offline,
  embedded,
  showPortraits = true,
}: {
  source: Source
  graph: Graph
  from?: Person
  offline: boolean
  embedded: boolean
  showPortraits?: boolean
}) {
  const [params] = useSearchParams()
  const position = params.get('feit')
  const event = from && position && /^\d+$/.test(position) ? from.events[Number(position)] : undefined
  const isMatch = event?.sourceId === source.id
  const anchor = params.get('tijd') === '1' ? '#familietijd-' : '#feit-'
  const back = from
    ? profile(from) + (isMatch ? '/levensloop' + anchor + Number(position) : '/bronnen')
    : '/zoeken'
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <article className="pf-family pf-source">
      <div className="pf-toolbar pf-screen">
        <Link to={back} className="back">
          <ArrowLeft size={18} aria-hidden />
          {from
            ? event && isMatch
              ? t.family.backToEvent(event.type.toLocaleLowerCase('nl'), fullName(from))
              : t.family.backTo(fullName(from))
            : t.common.findPeople}
        </Link>
        <PageActions offline={offline} />
      </div>
      <Heading>{source.title}</Heading>
      <div className="pf-meta pf-source-meta">
        {source.date && (
          <span>
            <CalendarDays size={18} /> {source.date}
          </span>
        )}
        {source.place && (
          <span>
            <MapPin size={18} /> <Place name={source.place} />
          </span>
        )}
      </div>
      <div className="pf-source-body">
        <Evidence
          source={source}
          graph={graph}
          focus={from}
          showPortraits={showPortraits}
          headingLevel={embedded ? 3 : 2}
        />
      </div>
    </article>
  )
}
