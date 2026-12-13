import { useState } from 'react'
import { Link } from 'react-router'
import { Printer } from 'lucide-react'
import type { Person } from '../model'
import { ancestors, fullName, lifespan, relation, type Ancestor, type Graph } from './graph'
import { profile } from './common'

const titles = ['Vertrekpunt', 'Ouders', 'Grootouders', 'Overgrootouders', 'Betovergrootouders']
const innerRadius = 104
const band = 116

function point(angle: number, radius: number) {
  return [Math.cos(angle) * radius, -Math.sin(angle) * radius].join(' ')
}

function Fan({ rows, generations }: { rows: Ancestor[]; generations: number }) {
  const outer = innerRadius + (generations - 1) * band + 6
  const [selected, setSelected] = useState(1)
  const focus = rows.find((row) => row.number === selected) ?? rows[0]
  return (
    <div className="pf-fan pf-screen">
      <svg
        viewBox={[-outer, -outer, outer * 2, outer + 22].join(' ')}
        role="group"
        aria-label="Kwartierwaaier. Open een naam om de persoon te bekijken. Onder de waaier staat de volledige lijst."
      >
        {rows.map(({ number, generation, person }) => {
          const count = 2 ** (generation - 1)
          const start = Math.PI * (1 - (number - count) / count)
          const end = start - Math.PI / count
          const mid = (start + end) / 2
          const outerEdge = innerRadius + (generation - 1) * band
          const inner = generation === 1 ? 0 : outerEdge - band
          const arc = [
            'M',
            point(start, outerEdge),
            'A',
            outerEdge,
            outerEdge,
            0,
            0,
            1,
            point(end, outerEdge),
            'L',
            point(end, inner),
            'A',
            inner,
            inner,
            0,
            0,
            0,
            point(start, inner),
            'Z',
          ].join(' ')
          const angle = 90 - (mid * 180) / Math.PI
          const maxLength = generation === 5 ? 9 : 16
          const label = fullName(person)
          const short = label.length > maxLength ? label.slice(0, maxLength - 1) + '…' : label
          return (
            <Link
              key={number}
              to={profile(person) + '?van=' + encodeURIComponent(rows[0].person.id)}
              onFocus={() => setSelected(number)}
              onMouseEnter={() => setSelected(number)}
              className={'pf-wedge pf-ring-' + generation + (number === focus.number ? ' pf-active' : '')}
              aria-label={number + '. ' + label + ' ' + lifespan(person)}
            >
              <title>
                {number}. {label} {lifespan(person)}
              </title>
              <path d={arc} />
              <text
                transform={'translate(' + point(mid, (inner + outerEdge) / 2) + ') rotate(' + angle + ')'}
                textAnchor="middle"
              >
                <tspan x="0" dy="-16">
                  {number}
                </tspan>
                <tspan x="0" dy="22" fontWeight="600">
                  {short}
                </tspan>
                <tspan x="0" dy="20">
                  {lifespan(person).length <= 14 ? lifespan(person) : ''}
                </tspan>
              </text>
            </Link>
          )
        })}
      </svg>
      <p>
        {focus.number}. <Link to={profile(focus.person)}>{fullName(focus.person)}</Link>{' '}
        {lifespan(focus.person)}
      </p>
    </div>
  )
}

export function Pedigree({
  person,
  graph,
  fan,
  initial,
}: {
  person: Person
  graph: Graph
  fan: boolean
  initial: number
}) {
  const [depth, setDepth] = useState(Math.max(2, Math.min(5, initial)))
  const { rows, hasUnnumbered } = ancestors(graph, person, depth)
  return (
    <section className="pf-pedigree">
      <div className="pf-toolbar">
        <h2>
          {fan ? 'Kwartierwaaier' : 'Kwartierstaat'} van {fullName(person)}
        </h2>
        <div className="pf-tools pf-screen">
          <label>
            Aantal generaties{' '}
            <select value={depth} onChange={(event) => setDepth(Number(event.target.value))}>
              {[2, 3, 4, 5].map((level) => (
                <option value={level} key={level}>
                  {level}
                </option>
              ))}
            </select>
          </label>
          <button className="pf-action" onClick={() => window.print()}>
            <Printer size={16} />
            {fan ? 'Kwartierwaaier afdrukken' : 'Kwartierstaat afdrukken'}
          </button>
        </div>
      </div>
      <p className="pf-hint">
        Een kwartierstaat toont alle voorouders van één persoon, generatie per generatie. {fullName(person)}{' '}
        is nummer 1. Een vader krijgt het dubbele nummer van zijn kind, een moeder het dubbele plus één. Zo is
        2 de vader, 3 de moeder en 4 de grootvader langs vaderskant (Kekulé-nummering).
      </p>
      {hasUnnumbered && (
        <p className="pf-hint">
          Niet alle ouders passen in deze nummering, bijvoorbeeld als het geslacht onbekend is. Kies
          ‘Voorouders’ om iedereen te zien.
        </p>
      )}
      {fan && <Fan rows={rows} generations={depth} />}
      {titles.map((title, index) => {
        const generation = rows.filter((row) => row.generation === index + 1)
        return (
          generation.length > 0 && (
            <section key={title}>
              <h3>{title}</h3>
              <ol>
                {generation.map(({ number, person: member, child, repeated }) => {
                  const evidence = graph.sourcesOf(member)
                  return (
                    <li key={number} value={number} id={'kwartier-' + number}>
                      <div>
                        <span>
                          <Link to={profile(member) + '?van=' + encodeURIComponent(person.id)}>
                            {fullName(member)}
                          </Link>
                          {child && (
                            <small>
                              {relation(child, member)} van {fullName(child)}
                            </small>
                          )}
                          {repeated && (
                            <a href={'#kwartier-' + repeated}>Dezelfde persoon als nummer {repeated}</a>
                          )}
                        </span>
                        <span>
                          {(member.birth || member.birthPlace) && (
                            <small>
                              Geboren {member.birth} {member.birthPlace}
                            </small>
                          )}
                          {(member.death || member.deathPlace) && (
                            <small>
                              Overleden {member.death} {member.deathPlace}
                            </small>
                          )}
                          {evidence.map((source) => (
                            <small key={source.id}>
                              <Link
                                to={
                                  '/bron/' +
                                  encodeURIComponent(source.id) +
                                  '?van=' +
                                  encodeURIComponent(member.id)
                                }
                              >
                                {source.title}
                              </Link>
                            </small>
                          ))}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        )
      })}
    </section>
  )
}
