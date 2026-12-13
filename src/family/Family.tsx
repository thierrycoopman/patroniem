import { Suggestion } from '../Corrections'
import { t } from '../locale/index.ts'
import { rich } from '../locale/rich.tsx'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  FileText,
  GitFork,
  MapPin,
  Route,
  Users,
} from 'lucide-react'
import type { Person, Source, Tree } from '../model'
import { fullName, indexTree, lifespan, year, type Graph } from './graph'
import { familyTree, kinship, PageActions, PeopleList, PersonLink, Portrait, profile } from './common'
import { BranchExplorer, Kinship } from './Explorer'
import './family.css'

interface PersonView {
  person: Person
  graph: Graph
}

function Place({ name }: { name: string }) {
  return <Link to={'/plaats/' + encodeURIComponent(name)}>{name}</Link>
}

function sourcePath(source: Source, person: Person, event?: number) {
  const params = new URLSearchParams({ van: person.id })
  if (event !== undefined) params.set('feit', String(event))
  return '/bron/' + encodeURIComponent(source.id) + '?' + params
}

function SourceLink({ source, person, event }: { source: Source; person: Person; event?: number }) {
  return (
    <Link className="pf-document" to={sourcePath(source, person, event)}>
      <FileText size={22} />
      <span>
        <strong>{source.title}</strong>
        <small>{[source.date, source.place, source.citation].filter(Boolean).join(' · ')}</small>
      </span>
      <ArrowRight size={18} />
    </Link>
  )
}

function Evidence({ source, graph, top }: { source: Source; graph: Graph; top?: boolean }) {
  const Heading = top ? 'h2' : 'h3'
  const [enlarged, setEnlarged] = useState(false)
  const [imageError, setImageError] = useState(false)
  return (
    <>
      {source.image && !imageError && (
        <figure className="pf-scan">
          <button
            className="pf-action pf-screen"
            onClick={() => setEnlarged(!enlarged)}
            aria-pressed={enlarged}
          >
            {enlarged ? t.family.source.shrinkImage : t.family.source.enlargeImage}
          </button>
          <div tabIndex={0} role="region" aria-label={t.family.source.imageRegion}>
            <img
              src={source.image}
              className={enlarged ? 'pf-enlarged' : undefined}
              alt={source.title}
              onError={() => setImageError(true)}
            />
          </div>
        </figure>
      )}
      {source.files?.map((file, i) =>
        file.view.endsWith('.pdf') ? (
          <a key={i} className="btn" href={'/api/media/' + file.view} download>
            {t.family.source.downloadPdf(file.caption || source.title)}
          </a>
        ) : (
          <figure key={i}>
            {source.image !== '/api/media/' + file.view && (
              <img
                loading="lazy"
                src={'/api/media/' + file.view}
                alt={file.caption || source.title}
                style={{ maxWidth: '100%' }}
              />
            )}
            <figcaption>{file.caption}</figcaption>
          </figure>
        ),
      )}
      {imageError && <p>{t.family.source.imageUnavailable}</p>}
      {source.text && (
        <div className="pf-transcription">
          <Heading>{t.family.source.transcription}</Heading>
          <small>{t.family.source.transcriptionHint}</small>
          <p>{source.text}</p>
        </div>
      )}
      {source.citation && (
        <div className="pf-citation">
          <h3>{t.family.source.citation}</h3>
          <small>{t.family.source.citationHint}</small>
          <p>{source.citation}</p>
        </div>
      )}
      {source.participants.some((entry) => graph.people.has(entry.personId)) && (
        <section>
          <h3>{t.family.source.participants}</h3>
          {source.participants.map(({ personId, role }, i) => {
            const member = graph.people.get(personId)
            return member && <PersonLink key={i} person={member} role={role} />
          })}
        </section>
      )}
    </>
  )
}

function SourcePage({
  source,
  graph,
  from,
  offline,
}: {
  source: Source
  graph: Graph
  from?: Person
  offline: boolean
}) {
  const [params] = useSearchParams()
  const position = params.get('feit')
  const event = from && position !== null ? from.events[Number(position)] : undefined
  const isMatch = event?.sourceId === source.id
  const back = from ? profile(from) + (isMatch ? '/levensloop#feit-' + position : '/bronnen') : '/zoeken'
  return (
    <article className="pf-family pf-source">
      <div className="pf-toolbar pf-screen">
        <Link to={back} className="pf-action">
          <ArrowLeft size={17} />
          {from
            ? isMatch
              ? t.family.backToEvent(event.type.toLowerCase(), fullName(from))
              : t.family.backTo(fullName(from))
            : t.common.findPeople}
        </Link>
        <PageActions offline={offline} />
      </div>
      <h1>{source.title}</h1>
      <div className="pf-meta">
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
      <Evidence source={source} graph={graph} top />
    </article>
  )
}

function Timeline({ person, graph }: PersonView) {
  const [open, setOpen] = useState<number>()
  const location = useLocation()
  const entries = person.events.map((event, index) => ({ event, index }))
  if (
    (person.birth || person.birthPlace) &&
    !entries.some(({ event }) => /^(geboorte|geboren|birt)$/i.test(event.type))
  ) {
    entries.unshift({
      event: { type: t.family.timeline.birth, date: person.birth, place: person.birthPlace },
      index: -1,
    })
  }
  if (
    (person.death || person.deathPlace) &&
    !entries.some(({ event }) => /^(overlijden|overleden|deat)$/i.test(event.type))
  ) {
    entries.push({
      event: { type: t.family.timeline.death, date: person.death, place: person.deathPlace },
      index: -2,
    })
  }
  entries.sort((a, b) => Number(year(a.event.date) ?? Infinity) - Number(year(b.event.date) ?? Infinity))
  const selectedId = open !== undefined ? person.events[open]?.sourceId : undefined
  const selected = selectedId ? graph.sources.get(selectedId) : undefined
  useEffect(() => {
    if (!location.hash.startsWith('#feit-')) return
    const node = document.getElementById(location.hash.slice(1))
    node?.focus()
    node?.scrollIntoView({ block: 'center' })
  }, [location.hash])
  return (
    <div className={'pf-timeline' + (selected ? ' pf-with-source' : '')}>
      <section>
        <h2>{t.family.timeline.title}</h2>
        <p className="pf-hint">{t.family.timeline.hint}</p>
        {!entries.length && <p>{t.family.timeline.empty}</p>}
        <ol>
          {entries.map(({ index, event }) => {
            const source = event.sourceId ? graph.sources.get(event.sourceId) : undefined
            return (
              <li key={index} id={'feit-' + index} tabIndex={-1}>
                <Link className="pf-event-date" to={profile(person) + '/levensloop#feit-' + index}>
                  {event.date || t.family.timeline.dateUnknown}
                </Link>
                <h3>{event.type}</h3>
                {event.place && <Place name={event.place} />}
                {event.description && <p>{event.description}</p>}
                {source && (
                  <>
                    <button
                      className="pf-action pf-wide pf-screen"
                      aria-expanded={open === index}
                      onClick={() => setOpen(open === index ? undefined : index)}
                    >
                      <FileText size={17} />
                      {open === index
                        ? t.family.timeline.closeDocument
                        : t.family.timeline.viewDocument(source.title)}
                    </button>
                    <Link className="pf-action pf-small" to={sourcePath(source, person, index)}>
                      <FileText size={17} />
                      {source.title}
                    </Link>
                  </>
                )}
              </li>
            )
          })}
        </ol>
      </section>
      {selected && (
        <aside className="pf-source-pane pf-wide pf-screen" aria-label={t.family.timeline.openDocument}>
          {/* Focus moves here when a document opens, so a keyboard or screen-reader user lands on it. */}
          <h2 key={selected.id} tabIndex={-1} ref={(heading) => heading?.focus({ preventScroll: true })}>
            {selected.title}
          </h2>
          <Link className="pf-action" to={sourcePath(selected, person, open)}>
            {t.family.timeline.openOnOwnPage} <ArrowRight size={17} />
          </Link>
          <Evidence key={selected.id} source={selected} graph={graph} />
        </aside>
      )}
    </div>
  )
}

function Household({ person, graph, tree }: PersonView & { tree: Tree }) {
  const parents = graph.parentsOf(person)
  const siblings = graph.siblingsOf(person)
  const families = graph.households(person)
  const partners = graph.partnersOf(person)
  const stories = tree.stories.filter((story) => story.approved && story.people.includes(person.id))
  const sources = graph.sourcesOf(person)
  return (
    <div className="pf-household">
      <div>
        {(parents.length > 0 || siblings.length > 0) && (
          <section>
            {parents.length > 0 && (
              <>
                <h2>{t.family.household.parents}</h2>
                <PeopleList members={parents} from={person} />
              </>
            )}
            {siblings.length > 0 && (
              <>
                <h2>{t.family.household.siblings}</h2>
                <PeopleList members={siblings} from={person} />
              </>
            )}
          </section>
        )}
        <Link className="btn primary pf-screen" to={familyTree(person)}>
          <GitFork size={18} /> {t.common.viewTree}
        </Link>
      </div>
      <div>
        <section>
          <h2>{t.family.household.about(person.first || fullName(person))}</h2>
          {person.bio && <p className="pf-bio">{person.bio}</p>}
          <dl className="pf-facts">
            {(person.birth || person.birthPlace) && (
              <>
                <dt>{t.family.household.born}</dt>
                <dd>
                  {person.birthPlace
                    ? rich(t.family.household.dateInPlace, {
                        date: person.birth,
                        place: <Place name={person.birthPlace} />,
                      })
                    : person.birth}
                </dd>
              </>
            )}
            {(person.death || person.deathPlace) && (
              <>
                <dt>{t.family.household.died}</dt>
                <dd>
                  {person.deathPlace
                    ? rich(t.family.household.dateInPlace, {
                        date: person.death,
                        place: <Place name={person.deathPlace} />,
                      })
                    : person.death}
                </dd>
              </>
            )}
            {person.occupation && (
              <>
                <dt>{t.family.household.occupation}</dt>
                <dd>{person.occupation}</dd>
              </>
            )}
            {!!person.aliases?.length && (
              <>
                <dt>{t.family.household.aliases}</dt>
                <dd>{person.aliases.join(', ')}</dd>
              </>
            )}
          </dl>
          {!(
            person.bio ||
            person.birth ||
            person.birthPlace ||
            person.death ||
            person.deathPlace ||
            person.occupation ||
            person.aliases?.length
          ) && <p>{t.family.household.nothingKnown}</p>}
          <Link className="pf-action pf-screen" to={profile(person) + '/levensloop'}>
            {t.family.household.wholeTimeline} <ArrowRight size={17} />
          </Link>
        </section>
        {families.map(({ adults, children }) => (
          <section key={JSON.stringify(adults.map((p) => p.id))} className="pf-partnership">
            <h2>
              {adults.length
                ? t.family.household.familyWith(adults.map(fullName))
                : t.family.household.children}
            </h2>
            {adults.map((adult) => (
              <PersonLink
                key={adult.id}
                person={adult}
                from={person}
                role={partners.includes(adult) ? t.family.relation.partner : t.family.household.otherParent}
              />
            ))}
            {adults.length > 0 && children.length > 0 && <h3>{t.family.household.children}</h3>}
            <PeopleList members={children} from={person} />
          </section>
        ))}
        {!!stories.length && (
          <section>
            <h2>{t.common.stories}</h2>
            {stories.map((story) => (
              <Link key={story.id} to={'/verhaal/' + encodeURIComponent(story.id)} className="pf-action">
                <BookOpen size={18} />
                {story.title}
              </Link>
            ))}
          </section>
        )}
        {!!sources.length && (
          <section>
            <h2>{t.common.sources}</h2>
            <p className="pf-hint">{t.family.household.sourcesHint}</p>
            {sources.map((source) => (
              <SourceLink key={source.id} source={source} person={person} />
            ))}
          </section>
        )}
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="pf-family pf-missing">
      <h1>{t.common.missing}</h1>
      <p>{t.common.missingWhy}</p>
      <Link className="btn primary" to="/zoeken">
        {t.common.findPeople}
      </Link>
    </div>
  )
}

export default function Family({ tree, workspace }: { tree: Tree; workspace?: Graph }) {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const graph = useMemo(() => workspace ?? indexTree(tree), [tree, workspace])
  const person = graph.people.get(id)
  const from = graph.people.get(params.get('van') ?? '')
  if (pathname.startsWith('/bron/')) {
    const source = graph.sources.get(id)
    return source ? (
      <SourcePage offline={!!workspace} source={source} graph={graph} from={from} key={id} />
    ) : (
      <NotFound />
    )
  }
  if (!person) return <NotFound />
  const root = profile(person)
  const sections = [
    {
      path: root,
      label: t.family.tabs.household,
      icon: Users,
      view: <Household person={person} graph={graph} tree={tree} />,
    },
    {
      path: root + '/levensloop',
      label: t.family.tabs.timeline,
      icon: CalendarDays,
      view: <Timeline person={person} graph={graph} />,
    },
    {
      path: familyTree(person),
      label: t.common.tree,
      icon: GitFork,
      view: <BranchExplorer person={person} graph={graph} settings={tree.site.charts} />,
    },
    {
      path: kinship(person),
      label: t.family.tabs.kinship,
      icon: Route,
      view: <Kinship person={person} graph={graph} />,
    },
    {
      path: root + '/bronnen',
      label: t.common.sources,
      icon: BookOpen,
      view: <Sources person={person} graph={graph} />,
    },
  ]
  const active = sections.find((s) => s.path === pathname.replace(/\/$/, ''))
  if (!active) return <NotFound />
  const chart = { kwartierstaat: t.family.tree.pedigree, waaier: t.family.tree.fan }[
    params.get('weergave') ?? ''
  ]
  const direction = params.get('richting') === 'nakomelingen' && t.family.tree.descendants
  const pageTitle = t.family.tabs.pageTitle(
    [
      active.path === familyTree(person) && (chart || direction),
      active !== sections[0] && active.label,
      fullName(person),
    ].filter((part): part is string => !!part),
  )
  const back = from ? (pathname.startsWith('/stamboom/') ? familyTree(from) : profile(from)) : '/zoeken'
  return (
    <article className="pf-family" key={id}>
      <div className="pf-toolbar pf-screen">
        <Link to={back} className="pf-action">
          <ArrowLeft size={17} />
          {from ? t.family.backTo(fullName(from)) : t.common.findPeople}
        </Link>
        <PageActions offline={!!workspace} />
      </div>
      <header className="pf-heading">
        <Portrait person={person} />
        <div>
          <h1 data-title={pageTitle}>{fullName(person)}</h1>
          {tree.site.branches
            ?.filter((b) => person.branches?.includes(b.id))
            .map((b) => (
              <Link key={b.id} className="pf-action" to={'/takken/' + b.id}>
                {b.title} {b.place}
              </Link>
            ))}
          <div className="pf-meta">
            {lifespan(person) && (
              <span>
                <CalendarDays size={18} />
                {lifespan(person)}
              </span>
            )}
            {person.birthPlace && (
              <span>
                <MapPin size={18} />
                <Place name={person.birthPlace} />
              </span>
            )}
          </div>
        </div>
      </header>
      <nav className="pf-tabs pf-screen" aria-label={t.family.tabs.label}>
        {sections.map(({ path, label, icon: Icon }) => (
          <Link
            key={path}
            to={path + (from ? '?van=' + encodeURIComponent(from.id) : '')}
            aria-current={active.path === path ? 'page' : undefined}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
      </nav>
      {active.view}
      {!workspace && <Suggestion person={person} />}
    </article>
  )
}

function Sources({ person, graph }: PersonView) {
  const sources = graph.sourcesOf(person)
  return (
    <section className="pf-sources">
      <h2>{t.common.sources}</h2>
      <p className="pf-hint">{t.family.sources.hint}</p>
      {!sources.length && <p>{t.family.sources.empty}</p>}
      {sources.map((source) => (
        <SourceLink source={source} person={person} key={source.id} />
      ))}
    </section>
  )
}
