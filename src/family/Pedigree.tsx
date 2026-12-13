import * as t from '../locales/index.ts'
import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Printer } from 'lucide-react'
import { charts, family } from '../locales/nl/visitor'
import type { Person } from '../model'
import { formatNumber } from '../shared/format'
import { profile } from '../ui/familyPaths'
import { ancestors, fullName, lifespan, relation, type Ancestor, type Graph } from './graph'

const titles = [
  charts.start,
  charts.parents,
  charts.grandparents,
  charts.greatGrandparents,
  charts.secondGreatGrandparents,
]
const innerRadius = 108
const band = 128

function point(angle: number, radius: number) {
  return [Math.cos(angle) * radius, -Math.sin(angle) * radius].join(' ')
}

function Fan({ rows, generations, origin }: { rows: Ancestor[]; generations: number; origin: Person }) {
  const scope = useId()
  const outer = innerRadius + (generations - 1) * band + 8
  const [selected, setSelected] = useState(1)
  const focus = rows.find((row) => row.number === selected) ?? rows[0]
  if (!focus) return null
  const linkTo = (person: Person) => profile(person) + '?van=' + encodeURIComponent(origin.id)
  return (
    <div className="pf-fan">
      <svg
        viewBox={[-outer, -outer, outer * 2, outer + 24].join(' ')}
        role="group"
        aria-label={t.family.pedigree.fanLabel}
      >
        {rows.map(({ number, generation, person }) => {
          const count = 2 ** (generation - 1)
          const start = Math.PI * (1 - (number - count) / count)
          const end = start - Math.PI / count
          const mid = (start + end) / 2
          const outerEdge = innerRadius + (generation - 1) * band
          const inner = generation === 1 ? 0 : outerEdge - band
          const radius = (inner + outerEdge) / 2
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
          const label = fullName(person)
          // The first person has the whole half circle, so the name gets the width of its chord.
          const span =
            generation === 1
              ? 2 * Math.sqrt(outerEdge ** 2 - radius ** 2) - 20
              : 2 * (radius - 22) * Math.sin(Math.PI / (2 * count)) - 10
          const outerRing = generation === 5
          const limit = Math.max(4, Math.min(19, Math.floor(span / (outerRing ? 8 : 10))))
          const characters = Array.from(label)
          const short = characters.length > limit ? characters.slice(0, limit - 1).join('') + '…' : label
          const dates = lifespan(person)
          const shownDates = dates.length <= limit + 2 ? dates : ''
          const position = formatNumber(number)
          const visibleName = [position, short, shownDates].filter(Boolean).join(' ')
          const accessibleName = [visibleName, short !== label && label, !shownDates && dates]
            .filter(Boolean)
            .join(' · ')
          const clip = scope + '-wedge-' + number
          return (
            <Link
              key={number}
              to={linkTo(person)}
              onFocus={() => setSelected(number)}
              onMouseEnter={() => setSelected(number)}
              className={'pf-wedge pf-ring-' + generation + (number === focus.number ? ' pf-active' : '')}
              aria-label={accessibleName}
            >
              <title>{[formatNumber(number), label, dates].filter(Boolean).join(' · ')}</title>
              <path d={arc} />
              <defs>
                <clipPath id={clip}>
                  <path d={arc} />
                </clipPath>
              </defs>
              <g clipPath={'url(#' + clip + ')'}>
                <text
                  transform={'translate(' + point(mid, radius) + ') rotate(' + angle + ')'}
                  textAnchor="middle"
                >
                  <tspan x="0" dy={outerRing ? '-12' : '-17'}>
                    {position}
                  </tspan>{' '}
                  <tspan x="0" dy={outerRing ? '18' : '22'} fontWeight="600">
                    {short}
                  </tspan>{' '}
                  <tspan x="0" dy={outerRing ? '16' : '20'}>
                    {shownDates}
                  </tspan>
                </text>
              </g>
            </Link>
          )
        })}
      </svg>
      <p>
        {formatNumber(focus.number)}. <Link to={linkTo(focus.person)}>{fullName(focus.person)}</Link>{' '}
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
  embedded = false,
}: {
  person: Person
  graph: Graph
  fan: boolean
  initial: number
  embedded?: boolean
}) {
  const [depth, setDepth] = useState(Math.max(2, Math.min(5, initial)))
  const scope = useId()
  const prefix = 'kwartier-' + (embedded ? scope + '-' : '')
  const { rows, hasUnnumbered } = useMemo(() => ancestors(graph, person, depth), [graph, person, depth])
  const Heading = embedded ? 'h3' : 'h2'
  const Subheading = embedded ? 'h4' : 'h3'
  return (
    <section className="pf-pedigree">
      <div className="pf-toolbar">
        <Heading>{charts.title(fan ? charts.pedigreeFan : charts.pedigree, fullName(person))}</Heading>
        <div className="pf-tools pf-screen">
          <label>
            {t.family.pedigree.depth}{' '}
            <select value={depth} onChange={(event) => setDepth(Number(event.target.value))}>
              {[2, 3, 4, 5].map((level) => (
                <option value={level} key={level}>
                  {formatNumber(level)}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="link" onClick={() => window.print()}>
            <Printer size={16} />
            {fan ? t.family.pedigree.printFan : t.family.pedigree.printChart}
          </button>
        </div>
      </div>
      <p>{charts.numbering}</p>
      {hasUnnumbered && <p>{charts.unnumbered}</p>}
      {fan && <Fan rows={rows} generations={depth} origin={person} />}
      {titles.map((title, index) => {
        const generation = rows.filter((row) => row.generation === index + 1)
        if (!generation.length) return null
        return (
          <section key={title}>
            <Subheading>{title}</Subheading>
            <ol>
              {generation.map(({ number, person: member, child, repeated }) => {
                const evidence = graph.sourcesOf(member)
                return (
                  <li key={number} value={number} id={prefix + number} tabIndex={-1}>
                    <div>
                      <span>
                        <Link to={profile(member) + '?van=' + encodeURIComponent(person.id)}>
                          {fullName(member)}
                        </Link>
                        {child && (
                          <small>{charts.memberRelation(relation(child, member), fullName(child))}</small>
                        )}
                        {repeated && <a href={'#' + prefix + repeated}>{charts.repeatedNumber(repeated)}</a>}
                      </span>
                      <span>
                        {(member.birth || member.birthPlace) && (
                          <small>
                            {[family.born, member.birth, member.birthPlace].filter(Boolean).join(' ')}
                          </small>
                        )}
                        {(member.death || member.deathPlace) && (
                          <small>
                            {[family.deceased, member.death, member.deathPlace].filter(Boolean).join(' ')}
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
      })}
    </section>
  )
}
