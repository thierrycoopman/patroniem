import type { Person, Source } from '../model.ts'
import { calendarYear, type Graph } from './graph.ts'

// A citation on an event can point to a whole register. Only explicit links supply roles.
export function participants(graph: Graph, source: Source) {
  const roles = new Map<Person, Set<string>>()
  if (graph.isPrivate || graph.sources.get(source.id) !== source) return roles
  for (const { personId, role } of source.participants) {
    const member = graph.people.get(personId)
    if (!member) continue
    const labels = roles.get(member) ?? new Set<string>()
    if (role.trim()) labels.add(role)
    roles.set(member, labels)
  }
  return roles
}

export function relatedSources(graph: Graph, source: Source) {
  const people = participants(graph, source)
  const candidates = new Set<Source>()
  for (const person of people.keys()) {
    for (const other of graph.sourcesOf(person)) if (other !== source) candidates.add(other)
  }
  // Prefer a record with more people in common. A repeated role counts only once per person.
  return Array.from(candidates, (other) => {
    const shared = new Set(
      other.participants
        .map((p) => p.personId)
        .filter((id) => {
          const member = graph.people.get(id)
          return member && people.has(member)
        }),
    )
    return { other, count: shared.size }
  })
    .filter((match) => match.count)
    .sort((a, b) => b.count - a.count)
    .map((match) => match.other)
}

export function life(person: Person) {
  const birth = calendarYear(person.birth)
  const death = calendarYear(person.death)
  if (!birth || !death || death < birth) return
  return { birth, death }
}

export function familyTime(graph: Graph, focus: Person) {
  if (graph.isPrivate || graph.people.get(focus.id) !== focus) return
  const span = life(focus)
  if (!span) return
  const children = graph.childrenOf(focus)
  const grandchildren = new Set(children.flatMap(graph.childrenOf))
  const members = new Set([
    focus,
    ...graph.parentsOf(focus),
    ...graph.partnersOf(focus),
    ...children,
    ...graph.siblingsOf(focus),
    ...grandchildren,
  ])
  const moments = focus.events
    .flatMap((event, index) => {
      const year = calendarYear(event.date)
      const source = event.sourceId ? graph.sources.get(event.sourceId) : undefined
      if (!year || year < span.birth || year > span.death || (event.sourceId && !source)) return []
      if (source) for (const member of participants(graph, source).keys()) members.add(member)
      return [{ event, index, year, source }]
    })
    .sort((a, b) => a.year - b.year)
  const rows = Array.from(members, (person) => ({ person, span: life(person) }))
  if (!rows.some((row) => row.person !== focus && row.span)) return
  let start = span.birth
  let end = span.death
  for (const row of rows) {
    if (!row.span) continue
    start = Math.min(start, row.span.birth)
    end = Math.max(end, row.span.death)
  }
  rows.sort((a, b) => (a.span?.birth ?? Infinity) - (b.span?.birth ?? Infinity))
  return { rows, moments, span, start, end }
}
