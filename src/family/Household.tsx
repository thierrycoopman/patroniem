import { Link } from 'react-router'
import { ArrowRight, BookOpen, GitFork } from 'lucide-react'
import { discovery, family } from '../locales/nl/visitor'
import type { Person, Tree } from '../model'
import { nl } from '../nl'
import { familyTree, profile } from '../ui/familyPaths'
import { PeopleList, PersonLink, Place } from './common'
import { SourceLink } from './Evidence'
import { fullName, type Graph } from './graph'

type HouseholdProps = { person: Person; graph: Graph; tree: Tree; embedded: boolean }

export function Household({ person, graph, tree, embedded }: HouseholdProps) {
  const parents = graph.parentsOf(person)
  const siblings = graph.siblingsOf(person)
  const families = graph.households(person)
  const partners = graph.partnersOf(person)
  const stories = tree.stories.filter(
    (story) => story.approved && !story.withdrawn && story.people.includes(person.id),
  )
  const sources = graph.sourcesOf(person)
  const Heading = embedded ? 'h3' : 'h2'
  const Subheading = embedded ? 'h4' : 'h3'
  return (
    <div className="pf-household">
      <div>
        {(parents.length > 0 || siblings.length > 0) && (
          <section>
            {parents.length > 0 && (
              <>
                <Heading>{discovery.parents}</Heading>
                <PeopleList members={parents} from={person} graph={graph} />
              </>
            )}
            {siblings.length > 0 && (
              <>
                <Heading>{family.siblings}</Heading>
                <PeopleList members={siblings} from={person} graph={graph} />
              </>
            )}
          </section>
        )}
        <Link className="btn primary pf-screen" to={familyTree(person)}>
          <GitFork size={18} /> {family.viewTree}
        </Link>
      </div>
      <div>
        <section>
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
          <Link className="pf-action pf-screen" to={profile(person) + '/levensloop'}>
            {family.fullTimeline} <ArrowRight size={17} />
          </Link>
        </section>
        {families.map(({ adults, children }) => (
          <section key={JSON.stringify(adults.map((member) => member.id))} className="pf-partnership">
            <Heading>
              {adults.length ? family.householdWith(adults.map(fullName)) : discovery.children}
            </Heading>
            {adults.map((adult) => (
              <PersonLink
                key={adult.id}
                person={adult}
                from={person}
                role={partners.includes(adult) ? discovery.partner : family.coParent}
              />
            ))}
            {adults.length > 0 && children.length > 0 && <Subheading>{discovery.children}</Subheading>}
            <PeopleList members={children} from={person} graph={graph} />
          </section>
        ))}
        {!!stories.length && (
          <section>
            <Heading>{nl.stories}</Heading>
            {stories.map((story) => (
              <Link key={story.id} to={'/verhaal/' + encodeURIComponent(story.id)} className="pf-action">
                <BookOpen size={18} /> {story.title}
              </Link>
            ))}
          </section>
        )}
        {!!sources.length && (
          <section>
            <Heading>{discovery.sources}</Heading>
            {sources.map((source) => (
              <SourceLink key={source.id} source={source} person={person} />
            ))}
          </section>
        )}
      </div>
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
      {sources.map((source) => (
        <SourceLink source={source} person={person} key={source.id} />
      ))}
    </section>
  )
}
