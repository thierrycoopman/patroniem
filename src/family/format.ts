import { family } from '../locales/nl/family.ts'
import type { Person } from '../model'
import { simplify } from '../shared/format.ts'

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
  const parsedYear = Number(numeric?.[1] ?? named?.[3])
  const month = named ? months.get(named[2]) : Number(numeric?.[2] ?? 1)
  const day = Number(numeric?.[3] ?? named?.[1] ?? 1)
  if (
    !parsedYear ||
    !month ||
    month > 12 ||
    !day ||
    day > new Date(Date.UTC(parsedYear, month, 0)).getUTCDate()
  )
    return
  return parsedYear
}

export function dateParts(date: string) {
  const match = yearMatch(date)
  if (!match) return
  const parsedYear = Number(match[0])
  const position = match.index!
  const iso = date.slice(position + match[0].length).match(/^-(\d{2})(?:-(\d{2}))?\b/)
  const before = date.slice(0, position)
  const numeric = iso ? null : before.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.]$/)
  const named = iso || numeric ? null : before.match(/\b(?:(\d{1,2})\s+)?([a-z]+)\.?\s+$/i)
  const month = Number(iso?.[1] ?? numeric?.[2] ?? months.get(named?.[2].toLowerCase() ?? '') ?? 0)
  const day = Number(iso?.[2] ?? numeric?.[1] ?? named?.[1] ?? 0)
  const order = parsedYear * 512 + (month >= 1 && month <= 12 ? month * 32 + (day <= 31 ? day : 0) : 0)
  return { year: parsedYear, order }
}

export const undated = Number.MAX_SAFE_INTEGER - 1

type TimelineEntry = { event: { date: string }; index: number }

function timelineDate({ event, index }: TimelineEntry) {
  return dateParts(event.date)?.order ?? (index === -1 ? -1 : index === -2 ? undated + 1 : undated)
}

/** Index -1 denotes a synthetic birth and -2 a synthetic death. */
export function timelineOrder(a: TimelineEntry, b: TimelineEntry) {
  return timelineDate(a) - timelineDate(b)
}
