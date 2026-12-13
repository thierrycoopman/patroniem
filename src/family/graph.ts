import type { Person, Source, Tree } from '../model'
import { family } from '../locale/nl/family.ts'

export function fullName(person: Person) {
  return [person.first, person.last].filter(Boolean).join(' ') || family.nameUnknown
}

export function year(date: string) {
  return date.match(/\b\d{3,4}\b/)?.[0]
}

function shortDate(date: string) {
  const match = year(date)
  if (!match) return date || '?'
  if (/^(ca\.?|rond|abt|circa)/i.test(date)) return family.circa(match)
  if (/^(voor|vóór|na |bef|aft|tussen|bet)/i.test(date)) return date
  return match
}

export function lifespan(person: Person) {
  return person.birth || person.death ? shortDate(person.birth) + ' – ' + shortDate(person.death) : ''
}

export function searchText(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('nl').trim()
}

export function relation(from: Person, to: Person) {
  if (from.parents.includes(to.id)) return family.relation.parent[to.sex]
  if (to.parents.includes(from.id)) return family.relation.child[to.sex]
  return family.relation.partner
}

export function indexTree(tree: Tree, scope: 'public' | 'private-workspace' = 'public') {
  const people = new Map(
    tree.people
      .filter((p) => scope === 'private-workspace' || (p.status === 'deceased' && !p.private))
      .map((p) => [p.id, p]),
  )
  const sources = new Map(
    tree.sources.filter((s) => scope === 'private-workspace' || s.approved).map((s) => [s.id, s]),
  )
  const evidence = new Map<string, Set<Source>>()
  function linkSource(id: string, source: Source) {
    if (!people.has(id)) return
    if (!evidence.has(id)) evidence.set(id, new Set())
    evidence.get(id)!.add(source)
  }
  for (const source of sources.values()) {
    for (const participant of source.participants) linkSource(participant.personId, source)
  }
  function sourcesOf(p: Person) {
    return [...(evidence.get(p.id) ?? [])]
  }
  const children = new Map<string, Person[]>()
  const couples = new Map<string, Set<string>>()
  function linkPartner(id: string, partner: string) {
    if (!couples.has(id)) couples.set(id, new Set())
    couples.get(id)!.add(partner)
  }
  for (const p of people.values()) {
    for (const event of p.events) {
      const source = event.sourceId ? sources.get(event.sourceId) : undefined
      if (source) linkSource(p.id, source)
    }
    for (const id of new Set(p.parents)) {
      if (id === p.id || !people.has(id)) continue
      if (!children.has(id)) children.set(id, [])
      children.get(id)!.push(p)
    }
    for (const id of p.partners) {
      if (id === p.id || !people.has(id)) continue
      linkPartner(p.id, id)
      linkPartner(id, p.id)
    }
  }
  function birthOrder(a: Person, b: Person) {
    return Number(year(a.birth) ?? Infinity) - Number(year(b.birth) ?? Infinity)
  }
  for (const group of children.values()) group.sort(birthOrder)
  function resolve(ids: Iterable<string>) {
    return Array.from(new Set(ids))
      .map((id) => people.get(id))
      .filter((p): p is Person => !!p)
  }
  const parentsOf = (p: Person) => resolve(p.parents).filter((parent) => parent.id !== p.id)
  const childrenOf = (p: Person) => children.get(p.id) ?? []
  const partnersOf = (p: Person) => resolve(couples.get(p.id) ?? [])
  function siblingsOf(p: Person) {
    const siblings = new Set(parentsOf(p).flatMap(childrenOf))
    siblings.delete(p)
    return [...siblings].sort(birthOrder)
  }
  function households(p: Person) {
    const groups = new Map<string, { adults: Person[]; children: Person[] }>()
    for (const partner of partnersOf(p))
      groups.set(JSON.stringify([partner.id]), { adults: [partner], children: [] })
    for (const child of childrenOf(p)) {
      const adults = parentsOf(child).filter((parent) => parent.id !== p.id)
      const key = JSON.stringify(adults.map((a) => a.id).sort())
      if (!groups.has(key)) groups.set(key, { adults, children: [] })
      groups.get(key)!.children.push(child)
    }
    return [...groups.values()]
  }
  function pathBetween(start: Person, target: Person, limit: number) {
    const previous = new Map<Person, Person | undefined>([[start, undefined]])
    let level = [start]
    for (let depth = 1; depth <= limit && level.length; depth++) {
      const next: Person[] = []
      for (const node of level) {
        for (const neighbor of [...parentsOf(node), ...childrenOf(node), ...partnersOf(node)]) {
          if (previous.has(neighbor)) continue
          previous.set(neighbor, node)
          if (neighbor === target) {
            const path = [neighbor]
            for (let p = previous.get(neighbor); p; p = previous.get(p)) path.unshift(p)
            return path
          }
          next.push(neighbor)
        }
      }
      level = next
    }
    return []
  }
  return {
    people,
    sources,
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
  const rows: Ancestor[] = []
  let hasUnnumbered = false
  function visit(current: Person, number: number, generation: number, path: Person[]) {
    rows.push({ person: current, number, generation, child: path.at(-1) })
    if (generation >= generations) return
    const parents = graph.parentsOf(current)
    for (const parent of parents) {
      if (parent.sex === 'U' || parents.some((other) => other !== parent && other.sex === parent.sex)) {
        hasUnnumbered = true
        continue
      }
      if (!path.includes(parent)) {
        visit(parent, number * 2 + (parent.sex === 'F' ? 1 : 0), generation + 1, [...path, current])
      }
    }
  }
  visit(person, 1, 1, [])
  rows.sort((a, b) => a.number - b.number)
  // Prefer the lowest position when pedigree collapse spans several generations.
  const seen = new Map<Person, number>()
  for (const row of rows) {
    row.repeated = seen.get(row.person)
    if (!row.repeated) seen.set(row.person, row.number)
  }
  return { rows, hasUnnumbered }
}
