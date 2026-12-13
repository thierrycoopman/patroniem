import type { Person, Source, Tree } from '../model'
import { simplify } from '../shared/format.ts'
import { family } from '../locales/nl/family.ts'

export function fullName(person: Person) {
  return [person.first, person.last].filter(Boolean).join(' ') || family.nameUnknown
}

function yearMatch(date: string) {
  return date.match(/\b\d{4}\b/) ?? date.match(/\b\d{3}\b/)
}

export function year(date: string) {
  return yearMatch(date)?.[0]
}

function shortDate(date: string) {
  const match = year(date)
  if (!match) return date || '?'
  if (/^\s*(ca\b\.?|rond\b|abt\b|circa\b)/i.test(date)) return 'ca. ' + match
  if (/^\s*(voor|vóór|na|bef|aft|tussen|bet)\b/i.test(date)) return date
  return match
}

export function lifespan(person: Person) {
  return person.birth || person.death ? shortDate(person.birth) + ' – ' + shortDate(person.death) : ''
}

export const searchText = simplify

export function relation(from: Person, to: Person) {
  if (from.parents.includes(to.id)) return family.relation.parent[to.sex] ?? family.relation.parent.U
  if (to.parents.includes(from.id)) return family.relation.child[to.sex] ?? family.relation.child.U
  return family.relation.partner
}

const monthNames = [
  ['jan', 'januari', 'january'],
  ['feb', 'februari', 'february'],
  ['mar', 'mrt', 'maart', 'march'],
  ['apr', 'april'],
  ['may', 'mei'],
  ['jun', 'juni', 'june'],
  ['jul', 'juli', 'july'],
  ['aug', 'augustus', 'august'],
  ['sep', 'sept', 'september'],
  ['oct', 'okt', 'oktober', 'october'],
  ['nov', 'november'],
  ['dec', 'december'],
]
const months = new Map(monthNames.flatMap((names, i) => names.map((name) => [name, i + 1] as const)))

// A sort key can use a year from a range. A lifeline needs an unqualified calendar year.
export function calendarYear(date: string) {
  const value = date.trim().toLowerCase()
  const numeric = value.match(/^(\d{3,4})(?:-(\d\d)(?:-(\d\d))?)?$/)
  const named = value.match(/^(?:(\d{1,2})\s+)?([a-z]+)\.?\s+(\d{3,4})$/)
  const year = Number(numeric?.[1] ?? named?.[3])
  const month = named ? months.get(named[2]) : Number(numeric?.[2] ?? 1)
  const day = Number(numeric?.[3] ?? named?.[1] ?? 1)
  if (!year || !month || month > 12 || !day || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return
  return year
}

function dateParts(date: string) {
  const match = yearMatch(date)
  if (!match) return
  const year = Number(match[0])
  const position = match.index!
  const iso = date.slice(position + match[0].length).match(/^-(\d{2})(?:-(\d{2}))?\b/)
  const before = date.slice(0, position)
  const numeric = iso ? null : before.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.]$/)
  const named = iso || numeric ? null : before.match(/\b(?:(\d{1,2})\s+)?([a-z]+)\.?\s+$/i)
  const month = Number(iso?.[1] ?? numeric?.[2] ?? months.get(named?.[2].toLowerCase() ?? '') ?? 0)
  const day = Number(iso?.[2] ?? numeric?.[1] ?? named?.[1] ?? 0)
  const order = year * 512 + (month >= 1 && month <= 12 ? month * 32 + (day <= 31 ? day : 0) : 0)
  return { year, order }
}

const undated = Number.MAX_SAFE_INTEGER - 1

type TimelineEntry = { event: { date: string }; index: number }

function timelineDate({ event, index }: TimelineEntry) {
  return dateParts(event.date)?.order ?? (index === -1 ? -1 : index === -2 ? undated + 1 : undated)
}

/** Index -1 denotes a synthetic birth and -2 a synthetic death. */
export function timelineOrder(a: TimelineEntry, b: TimelineEntry) {
  return timelineDate(a) - timelineDate(b)
}

interface SearchEntry {
  person: Person
  name: string
  text: string
  places: string
  relatives: string
  birthYear?: number
  deathYear?: number
}

export function indexTree(tree: Tree, scope: 'public' | 'private-workspace' = 'public') {
  const isPrivate = scope === 'private-workspace'
  const people = new Map<string, Person>()
  const blockedSources = new Set<string>()
  for (const person of tree.people) {
    if (isPrivate || (person.status === 'deceased' && person.private === false && !person.withdrawn)) {
      people.set(person.id, person)
    } else {
      for (const event of person.events) if (event.sourceId) blockedSources.add(event.sourceId)
    }
  }

  const sources = new Map(
    tree.sources
      .filter(
        (source) =>
          isPrivate ||
          (source.approved &&
            !source.withdrawn &&
            !blockedSources.has(source.id) &&
            source.participants.every(({ personId }) => people.has(personId))),
      )
      .map((source) => [source.id, source]),
  )
  const evidence = new Map<string, Set<Source>>()
  function linkSource(id: string, source: Source) {
    if (!people.has(id)) return
    const entries = evidence.get(id)
    if (entries) entries.add(source)
    else evidence.set(id, new Set([source]))
  }
  for (const source of sources.values()) {
    for (const participant of source.participants) linkSource(participant.personId, source)
  }
  function sourcesOf(person: Person) {
    return [...(evidence.get(person.id) ?? [])]
  }

  const parents = new Map<string, Person[]>()
  const children = new Map<string, Person[]>()
  const couples = new Map<string, Set<Person>>()
  function linkPartner(person: Person, partner: Person) {
    const group = couples.get(person.id)
    if (group) group.add(partner)
    else couples.set(person.id, new Set([partner]))
  }
  for (const person of people.values()) {
    const visibleParents = new Set<Person>()
    for (const id of person.parents) {
      const parent = people.get(id)
      if (!parent || parent === person || visibleParents.has(parent)) continue
      visibleParents.add(parent)
      const group = children.get(id)
      if (group) group.push(person)
      else children.set(id, [person])
    }
    if (visibleParents.size) parents.set(person.id, [...visibleParents])
    for (const id of person.partners) {
      const partner = people.get(id)
      if (!partner || partner === person) continue
      linkPartner(person, partner)
      linkPartner(partner, person)
    }
  }
  const partners = new Map([...couples].map(([id, members]) => [id, [...members]]))
  const parentsOf = (person: Person) => parents.get(person.id) ?? []
  const childrenOf = (person: Person) => children.get(person.id) ?? []
  const partnersOf = (person: Person) => partners.get(person.id) ?? []
  const adjacency = [parents, children, partners]

  const birthdayOrder = new Map<string, number>()
  const searchIndex = new Map<string, SearchEntry>()
  for (const person of people.values()) {
    const birth = dateParts(person.birth)
    const name = searchText(fullName(person))
    const locations = [person.birthPlace, person.deathPlace]
    for (const event of person.events) {
      const source = event.sourceId ? sources.get(event.sourceId) : undefined
      if (source) linkSource(person.id, source)
      if (isPrivate || !event.sourceId || source) locations.push(event.place)
    }
    const places = searchText(locations.filter(Boolean).join(' '))
    const details = searchText(
      [person.id, ...(person.aliases ?? []), person.occupation, person.birth, person.death]
        .filter(Boolean)
        .join(' '),
    )
    if (birth) birthdayOrder.set(person.id, birth.order)
    searchIndex.set(person.id, {
      person,
      name,
      text: [name, details, places].filter(Boolean).join(' '),
      places,
      relatives: searchText([...parentsOf(person), ...partnersOf(person)].map(fullName).join(' ')),
      birthYear: birth?.year,
      deathYear: dateParts(person.death)?.year,
    })
  }
  function birthOrder(a: Person, b: Person) {
    return (birthdayOrder.get(a.id) ?? undated) - (birthdayOrder.get(b.id) ?? undated)
  }
  for (const group of children.values()) group.sort(birthOrder)

  function siblingsOf(person: Person) {
    const siblings = new Set(parentsOf(person).flatMap(childrenOf))
    siblings.delete(people.get(person.id) ?? person)
    return [...siblings].sort(birthOrder)
  }
  function households(person: Person) {
    const groups = new Map<string, { adults: Person[]; children: Person[] }>()
    for (const partner of partnersOf(person))
      groups.set(JSON.stringify([partner.id]), { adults: [partner], children: [] })
    for (const child of childrenOf(person)) {
      const adults = parentsOf(child).filter((parent) => parent.id !== person.id)
      const key = JSON.stringify(adults.map((adult) => adult.id).sort())
      const group = groups.get(key)
      if (group) group.children.push(child)
      else groups.set(key, { adults, children: [child] })
    }
    return [...groups.values()]
  }

  function pathBetween(start: Person, target: Person, limit: number) {
    const first = people.get(start.id)
    const last = people.get(target.id)
    if (!first || !last) return []
    if (first === last) return [first]

    const from = { frontier: [first], previous: new Map<Person, Person | undefined>([[first, undefined]]) }
    const to = { frontier: [last], previous: new Map<Person, Person | undefined>([[last, undefined]]) }
    for (let steps = 1; steps <= limit && from.frontier.length && to.frontier.length; steps++) {
      const forward = from.frontier.length <= to.frontier.length
      const active = forward ? from : to
      const opposite = forward ? to : from
      const next: Person[] = []
      // Expand a whole breadth-first layer so the sum of the explored depths bounds the shortest path.
      for (const person of active.frontier) {
        for (const links of adjacency) {
          const neighbors = links.get(person.id)
          if (!neighbors) continue
          for (const neighbor of neighbors) {
            if (active.previous.has(neighbor)) continue
            active.previous.set(neighbor, person)
            if (opposite.previous.has(neighbor)) {
              const path: Person[] = []
              for (let step: Person | undefined = neighbor; step; step = from.previous.get(step))
                path.push(step)
              path.reverse()
              for (let step = to.previous.get(neighbor); step; step = to.previous.get(step)) path.push(step)
              return path
            }
            next.push(neighbor)
          }
        }
      }
      active.frontier = next
    }
    return []
  }
  return {
    isPrivate,
    people,
    sources,
    searchIndex,
    sourcesOf,
    parentsOf,
    childrenOf,
    partnersOf,
    siblingsOf,
    households,
    pathBetween,
  }
}

export type Graph = ReturnType<typeof indexTree>

export interface Ancestor {
  person: Person
  number: number
  generation: number
  child?: Person
  repeated?: number
}

// Ahnentafel numbers describe positions. One person can occupy several positions.
export function ancestors(graph: Graph, person: Person, generations: number) {
  const root = graph.people.get(person.id)
  if (!root) return { rows: [], hasUnnumbered: false }

  // The last position in generation 53 is Number.MAX_SAFE_INTEGER.
  const limit = Math.max(1, Math.min(53, Math.floor(generations) || 1))
  const rows: Ancestor[] = [{ person: root, number: 1, generation: 1 }]
  const positions = new Map<number, string>([[1, root.id]])
  const firstPosition = new Map<string, number>()
  let hasUnnumbered = false

  // Breadth-first traversal in numerical order gives each repeated person the lowest position.
  for (const row of rows) {
    const repeated = firstPosition.get(row.person.id)
    if (repeated !== undefined) {
      row.repeated = repeated
      continue
    }
    firstPosition.set(row.person.id, row.number)
    if (row.generation >= limit) continue
    const parents = graph.parentsOf(row.person)
    const fathers = parents.filter(({ sex }) => sex === 'M')
    const mothers = parents.filter(({ sex }) => sex === 'F')
    if (fathers.length + mothers.length !== parents.length || fathers.length > 1 || mothers.length > 1)
      hasUnnumbered = true

    function visit(parent: Person, number: number) {
      for (let position = row.number; position >= 1; position = Math.floor(position / 2)) {
        if (positions.get(position) === parent.id) return
      }
      rows.push({ person: parent, number, generation: row.generation + 1, child: row.person })
      positions.set(number, parent.id)
    }
    if (fathers.length === 1) visit(fathers[0], row.number * 2)
    if (mothers.length === 1) visit(mothers[0], row.number * 2 + 1)
  }

  return { rows, hasUnnumbered }
}
