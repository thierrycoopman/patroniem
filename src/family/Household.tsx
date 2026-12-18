import { Link } from 'react-router'
import { ArrowRight, BookOpen, ChevronRight } from 'lucide-react'
import { discovery, family } from '../locales/nl/visitor'
import type { Person, Tree } from '../model'
import { nl } from '../nl'
import { safeImageUrl } from '../shared/urls'
import { isPublished } from '../shared/visibility'
import { profile } from '../ui/familyPaths'
import { PeopleList, PersonLink, Place } from './common'
import { SourceLink } from './Evidence'
import { fullName, type Graph } from './graph'

type HouseholdProps = { person: Person; graph: Graph; tree: Tree; embedded: boolean }

export function Household({ person, graph, tree, embedded }: HouseholdProps) {
  const parents = graph.parentsOf(person)
  const siblings = graph.siblingsOf(person)
  const families = graph.households(person)
  const partners = graph.partnersOf(person)
  const stories = tree.stories.filter((story) => isPublished(story) && story.people.includes(person.id))
  const sources = graph.sourcesOf(person)
  const Heading = embedded ? 'h3' : 'h2'
  const Subheading = embedded ? 'h4' : 'h3'
  const photo = tree.site.charts.showPortraits ? safeImageUrl(person.photo) : undefined
  const kin = parents.length > 0 || siblings.length > 0
  return (
    <div className={'pf-household' + (kin || photo ? ' with-rail' : '')}>
      <section className="pf-about">
        <Heading>{family.about(person.first || fullName(person))}</Heading>
        {person.bio && <p className="pf-bio">{person.bio}</p>}
        {(person.birth ||
          person.birthPlace ||
          person.death ||
          person.deathPlace ||
          person.occupation ||
          !!person.aliases?.length) && (
          <dl className="pf-facts">
            {(person.birth || person.birthPlace) && (
              <>
                <dt>{family.born}</dt>
                <dd>
                  {person.birth}
                  {person.birthPlace && (
                    <>
                      {' '}
                      {person.birth && family.atPlace + ' '}
                      <Place name={person.birthPlace} />
                    </>
                  )}
                </dd>
              </>
            )}
            {(person.death || person.deathPlace) && (
              <>
                <dt>{family.deceased}</dt>
                <dd>
                  {person.death}
                  {person.deathPlace && (
                    <>
                      {' '}
                      {person.death && family.atPlace + ' '}
                      <Place name={person.deathPlace} />
                    </>
                  )}
                </dd>
              </>
            )}
            {person.occupation && (
              <>
                <dt>{family.occupation}</dt>
                <dd>{person.occupation}</dd>
              </>
            )}
            {!!person.aliases?.length && (
              <>
                <dt>{family.alias}</dt>
                <dd>{person.aliases.join(', ')}</dd>
              </>
            )}
          </dl>
        )}
        {!(
          person.bio ||
          person.birth ||
          person.birthPlace ||
          person.death ||
          person.deathPlace ||
          person.occupation ||
          person.aliases?.length
        ) && <p>{family.noFacts}</p>}
        <Link className="link pf-screen" to={profile(person) + '/levensloop'}>
          {family.fullTimeline} <ArrowRight size={18} aria-hidden />
        </Link>
      </section>
      {(kin || photo) && (
        <aside className="pf-rail">
          {photo && (
            <figure className="pf-photo pf-screen">
              <img src={photo} alt="" />
            </figure>
          )}
          {parents.length > 0 && (
            <section>
              <Heading>{discovery.parents}</Heading>
              <PeopleList
                members={parents}
                from={person}
                graph={graph}
                showPortraits={tree.site.charts.showPortraits}
              />
            </section>
          )}
          {siblings.length > 0 && (
            <section>
              <Heading>{family.siblings}</Heading>
              <PeopleList
                members={siblings}
                from={person}
                graph={graph}
                showPortraits={tree.site.charts.showPortraits}
              />
            </section>
          )}
        </aside>
      )}
      {families.map(({ adults, children }) => (
        <section key={JSON.stringify(adults.map((member) => member.id))} className="pf-partnership">
          <Heading>{adults.length ? family.householdWith(adults.map(fullName)) : discovery.children}</Heading>
          {adults.map((adult) => (
            <PersonLink
              key={adult.id}
              person={adult}
              from={person}
              showPortrait={tree.site.charts.showPortraits}
              role={partners.includes(adult) ? discovery.partner : family.coParent}
            />
          ))}
          {adults.length > 0 && children.length > 0 && (
            <Subheading className="pf-sub">{discovery.children}</Subheading>
          )}
          <PeopleList
            members={children}
            from={person}
            graph={graph}
            showPortraits={tree.site.charts.showPortraits}
          />
        </section>
      ))}
      {!!stories.length && (
        <section>
          <Heading>{nl.stories}</Heading>
          <div className="rows">
            {stories.map((story) => (
              <Link key={story.id} to={'/verhaal/' + encodeURIComponent(story.id)} className="person">
                <BookOpen size={22} aria-hidden />
                <span>
                  <strong>{story.title}</strong>
                </span>
                <ChevronRight size={18} aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}
      {!!sources.length && (
        <section>
          <Heading>{discovery.sources}</Heading>
          <div className="rows">
            {sources.map((source) => (
              <SourceLink key={source.id} source={source} person={person} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function Sources({ person, graph, embedded }: Omit<HouseholdProps, 'tree'>) {
  const sources = graph.sourcesOf(person)
  const Heading = embedded ? 'h3' : 'h2'
  return (
    <section className="pf-sources">
      <Heading>{discovery.sources}</Heading>
      {!sources.length && <p>{family.noSources}</p>}
      <div className="rows">
        {sources.map((source) => (
          <SourceLink source={source} person={person} key={source.id} />
        ))}
      </div>
    </section>
  )
}
