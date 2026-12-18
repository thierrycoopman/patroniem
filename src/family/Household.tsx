import { Link } from 'react-router'
import { ArrowRight, BookOpen, ChevronRight } from 'lucide-react'
import * as t from '../locales/index.ts'
import type { Person, Tree } from '../model'
import { safeImageUrl } from '../shared/urls'
import { isPublished } from '../shared/visibility'
import { profile, storyUrl } from '../ui/familyPaths'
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
        <Heading>{t.family.household.about(person.first || fullName(person))}</Heading>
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
                <dt>{t.family.household.born}</dt>
                <dd>
                  {person.birth}
                  {person.birthPlace && (
                    <>
                      {' '}
                      {person.birth && t.family.household.atPlace + ' '}
                      <Place name={person.birthPlace} />
                    </>
                  )}
                </dd>
              </>
            )}
            {(person.death || person.deathPlace) && (
              <>
                <dt>{t.family.household.died}</dt>
                <dd>
                  {person.death}
                  {person.deathPlace && (
                    <>
                      {' '}
                      {person.death && t.family.household.atPlace + ' '}
                      <Place name={person.deathPlace} />
                    </>
                  )}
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
        )}
        {!(
          person.bio ||
          person.birth ||
          person.birthPlace ||
          person.death ||
          person.deathPlace ||
          person.occupation ||
          person.aliases?.length
        ) && <p>{t.family.household.nothingKnown}</p>}
        <Link className="link pf-screen" to={profile(person) + '/levensloop'}>
          {t.family.household.wholeTimeline} <ArrowRight size={18} aria-hidden />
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
              <Heading>{t.family.household.parents}</Heading>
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
              <Heading>{t.family.household.siblings}</Heading>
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
          <Heading>
            {adults.length
              ? t.family.household.familyWith(adults.map(fullName))
              : t.family.household.children}
          </Heading>
          {adults.map((adult) => (
            <PersonLink
              key={adult.id}
              person={adult}
              from={person}
              showPortrait={tree.site.charts.showPortraits}
              role={partners.includes(adult) ? t.family.relation.partner : t.family.household.otherParent}
            />
          ))}
          {adults.length > 0 && children.length > 0 && (
            <Subheading className="pf-sub">{t.family.household.children}</Subheading>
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
          <Heading>{t.common.stories}</Heading>
          <div className="rows">
            {stories.map((story) => (
              <Link key={story.id} to={storyUrl(story.id)} className="person">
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
          <Heading>{t.common.sources}</Heading>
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
      <Heading>{t.common.sources}</Heading>
      {!sources.length && <p>{t.family.sources.empty}</p>}
      <div className="rows">
        {sources.map((source) => (
          <SourceLink source={source} person={person} key={source.id} />
        ))}
      </div>
    </section>
  )
}
