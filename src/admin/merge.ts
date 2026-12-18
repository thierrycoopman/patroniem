import type { ImportSnapshot, Person, Source, Tree } from '../model.ts'
import { importText as text } from '../locales/nl/admin.ts'
import { canonicalEqual } from '../shared/equality.ts'
import { simplify } from '../shared/format.ts'
import { ancestryCycle } from '../shared/validate.ts'

export type Key = keyof typeof text.fields
export type Hints = Record<string, string[]>
export type Baseline = ImportSnapshot
export interface Review {
  person: Person
  prior?: Person
  choices: Person[]
  matched: Set<string>
  family: FamilyComparison
}
export interface Batch {
  name: string
  digest: string
  input: Pick<Tree, 'people' | 'sources'>
  prior?: Baseline
  reviews: Review[]
  confirmed: Map<string, string>
  hints?: Hints
}
export interface Decision {
  id: string
  take: Key[]
}
type FamilyComparison = { incoming: FamilyNames; previous?: FamilyNames; local: Map<string, FamilyNames> }
export type FamilyNames = { parents: string[]; partners: string[]; children: string[] }
const individualName = ({ first, last }: Person) => [first, last].filter(Boolean).join(' ')

function familyNames(people: Person[]) {
  const names = new Map(people.map((person) => [person.id, individualName(person)]))
  const children = new Map<string, string[]>()
  for (const person of people) {
    for (const id of person.parents) {
      const group = children.get(id) ?? []
      group.push(names.get(person.id) || person.id)
      children.set(id, group)
    }
  }
  const lookup = (ids: string[]) => ids.map((id) => names.get(id) || id)
  return (person: Person): FamilyNames => ({
    parents: lookup(person.parents),
    partners: lookup(person.partners),
    children: children.get(person.id) ?? [],
  })
}

const keyOf = (p: Person) => simplify(individualName(p)).trim()

export function prepare(
  tree: Tree,
  input: Batch['input'],
  digest: string,
  name: string,
  prior?: Baseline,
  hints?: Hints,
) {
  const local = new Map(tree.people.map((p) => [p.id, p]))
  const baseline = new Map(prior?.people.map((p) => [p.id, p]))
  // An external number is only a comparison hint within one source lineage.
  const hintTargets = new Map<string, Set<Person>>()
  if (prior?.hints && hints) {
    for (const [sourceId, keys] of Object.entries(prior.hints)) {
      const target = Object.hasOwn(prior.matches, sourceId) ? local.get(prior.matches[sourceId]) : undefined
      if (!target) continue
      for (const key of keys) {
        const group = hintTargets.get(key) ?? new Set<Person>()
        group.add(target)
        hintTargets.set(key, group)
      }
    }
  }
  const names = new Map<string, Person[]>()
  for (const p of tree.people) {
    const key = keyOf(p)
    const group = names.get(key) ?? []
    group.push(p)
    names.set(key, group)
  }
  const previousFamily = prior && familyNames(prior.people)
  const incomingFamily = familyNames(input.people)
  const localFamily = familyNames(tree.people)
  const confirmed = new Map<string, string>()
  const reviews: Review[] = []
  for (const person of input.people) {
    const previous = baseline.get(person.id)
    const priorMatch =
      prior && Object.hasOwn(prior.matches, person.id) ? local.get(prior.matches[person.id]) : undefined
    if (previous && priorMatch && canonicalEqual(person, previous)) {
      confirmed.set(person.id, priorMatch.id)
      continue
    }
    const matched = new Set<string>()
    const byHint = new Set<Person>()
    for (const hint of hints?.[person.id] ?? []) {
      const targets = hintTargets.get(hint)
      // Common reference numbers can represent an entire family.
      if (!targets || targets.size > 10) continue
      for (const candidate of targets) {
        matched.add(candidate.id)
        byHint.add(candidate)
      }
    }
    const choices = [...new Set([...byHint, ...(names.get(keyOf(person)) ?? [])])]
    if (priorMatch && !choices.includes(priorMatch)) choices.unshift(priorMatch)
    if (choices.length)
      reviews.push({
        person,
        prior: previous,
        choices,
        matched,
        family: {
          incoming: incomingFamily(person),
          previous: previous && previousFamily?.(previous),
          local: new Map(choices.map((candidate) => [candidate.id, localFamily(candidate)])),
        },
      })
    else confirmed.set(person.id, 'p-' + crypto.randomUUID())
  }
  return { input, digest, name, prior, confirmed, reviews, hints }
}

function evidenceKey(source: Source) {
  return JSON.stringify([
    source.title,
    source.date,
    source.place,
    source.citation,
    source.text,
    source.participants,
  ])
}

function eventKey(event: Person['events'][number]) {
  const normalized = (value?: string) =>
    value?.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('nl') ?? ''
  return JSON.stringify([
    normalized(event.type),
    normalized(event.date),
    normalized(event.place),
    event.sourceId ?? '',
    normalized(event.description),
  ])
}

export function merge(tree: Tree, batch: Batch, decisions: Map<string, Decision>): Tree {
  const { input, prior, digest, name } = batch
  const mapping = new Map(batch.confirmed)
  for (const [incoming, choice] of decisions) mapping.set(incoming, choice.id)
  if (new Set(mapping.values()).size !== mapping.size) throw Error(text.duplicatePerson)
  const local = new Map(tree.people.map((p) => [p.id, p]))
  const prefix = 'bron-' + digest + '-'
  const translate = (ids: string[]) => ids.map((id) => mapping.get(id)).filter((id): id is string => !!id)
  const sources: Source[] = []
  const sourceIds = new Map<string, string>()
  const existing = new Map(tree.sources.map((source) => [evidenceKey(source), source.id]))
  for (const [index, source] of input.sources.entries()) {
    const participants = source.participants.flatMap((p) => {
      const personId = mapping.get(p.personId)
      return personId ? [{ ...p, personId }] : []
    })
    const incoming = { ...source, id: prefix + (index + 1), approved: false, participants }
    const currentId = existing.get(evidenceKey(incoming))
    sourceIds.set(source.id, currentId ?? incoming.id)
    if (!currentId) {
      sources.push(incoming)
      existing.set(evidenceKey(incoming), incoming.id)
    }
  }
  const baseline = new Map(prior?.people.map((p) => [p.id, p]))
  for (const p of input.people) {
    const id = mapping.get(p.id)!
    const old = local.get(id)
    if (
      old &&
      batch.confirmed.has(p.id) &&
      (p.status !== 'living' || (old.status === 'living' && !old.death))
    )
      continue
    const next = old ? { ...old, private: true } : { ...p, id, private: true }
    for (const key of decisions.get(p.id)?.take ?? []) Object.assign(next, { [key]: p[key] })
    if (old?.status === 'living' || p.status === 'living') {
      next.status = 'living'
      next.death = ''
      next.deathPlace = ''
    } else if (old && old.status !== p.status) next.status = 'unknown'
    if (p.withdrawn) next.withdrawn = true
    next.parents = [...new Set([...(old?.parents ?? []), ...translate(p.parents)])]
    next.partners = [...new Set([...(old?.partners ?? []), ...translate(p.partners)])]
    next.aliases = [...new Set([...(old?.aliases ?? []), ...(p.aliases ?? [])])]
    const previous = new Set(baseline.get(p.id)?.events.map(eventKey))
    const events = new Map((old?.events ?? []).map((event) => [eventKey(event), event]))
    for (const incoming of p.events) {
      if (old && previous.has(eventKey(incoming))) continue
      const event = {
        ...incoming,
        sourceId: incoming.sourceId ? sourceIds.get(incoming.sourceId) : undefined,
      }
      const key = eventKey(event)
      if (!events.has(key)) events.set(key, event)
    }
    next.events = [...events.values()]
    local.set(id, next)
  }
  const people = [...local.values()]
  for (const person of people) {
    for (const id of person.partners) {
      const partner = local.get(id)
      if (partner && !partner.partners.includes(person.id))
        local.set(id, { ...partner, partners: [...partner.partners, person.id] })
    }
  }
  for (const person of local.values()) {
    const parents = new Set(person.parents)
    if (
      person.partners.some(
        (id) => id === person.id || parents.has(id) || local.get(id)?.parents.includes(person.id),
      )
    )
      throw Error(text.relationshipConflict)
  }
  if (ancestryCycle([...local.values()])) throw Error(text.ancestryCycle)
  const snapshot: Baseline = {
    name,
    digest,
    people: input.people,
    matches: Object.fromEntries(mapping),
    hints: batch.hints,
  }
  const imports = [...(tree.imports ?? []), snapshot]
  const seen = new Set<string>()
  for (let index = imports.length - 1; index >= 0; index--) {
    const entry = imports[index]
    if (seen.has(entry.name)) imports[index] = { name: entry.name, digest: entry.digest }
    seen.add(entry.name)
  }
  return { ...tree, people: [...local.values()], sources: [...tree.sources, ...sources], imports }
}
