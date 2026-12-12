import type { Person, Source } from '../model.ts'
import { all, content, first, isPointer, parse, type Dataset, type Field } from './codec.ts'

const events: Record<string, string> = {
  BIRT: 'Geboorte',
  DEAT: 'Overlijden',
  CHR: 'Doop',
  BAPM: 'Doop',
  BURI: 'Begrafenis',
  CREM: 'Crematie',
  RESI: 'Woonplaats',
  OCCU: 'Beroep',
  MARR: 'Huwelijk',
  MARB: 'Ondertrouw',
  DIV: 'Echtscheiding',
  EMIG: 'Emigratie',
  IMMI: 'Immigratie',
  ADOP: 'Adoptie',
  EVEN: 'Gebeurtenis',
}
const words: Record<string, string> = {
  JAN: 'januari',
  FEB: 'februari',
  MAR: 'maart',
  APR: 'april',
  MAY: 'mei',
  JUN: 'juni',
  JUL: 'juli',
  AUG: 'augustus',
  SEP: 'september',
  OCT: 'oktober',
  NOV: 'november',
  DEC: 'december',
  ABT: 'rond',
  CAL: 'berekend',
  EST: 'geschat',
  BEF: 'vóór',
  AFT: 'na',
  BET: 'tussen',
  AND: 'en',
  FROM: 'van',
  TO: 'tot',
}

export function formatDate(date: string) {
  return date.replace(/\b[A-Z]+\b/g, (word) => words[word] ?? word)
}

export function readTree(text: string | Dataset): { people: Person[]; sources: Source[] } {
  const tree = typeof text === 'string' ? parse(text) : text
  if (tree.blocked)
    throw new Error(tree.issues.find((issue) => issue.blocking)?.message ?? 'Ongeldig bestand.')
  const lookup = new Map<string, Person>()
  const references = new Map<string, Source>()
  const id = (record: Field) => (record.id ? record.id.slice(1, -1) : 'regel-' + record.line)
  const restricted = (record: Field) =>
    record.children.some(
      (item) => ['_PRIVATE', 'RESN', '_LIVING', '_LIV'].includes(item.tag) && item.value !== 'N',
    )
  const get = (record: Field | undefined, tag: string) => content(first(record, tag), tree.version)
  const date = (record: Field | undefined) => formatDate(get(record, 'DATE'))

  for (const record of tree.records) {
    if (record.tag !== 'SOUR') continue
    references.set(record.id || id(record), {
      id: id(record),
      title: get(record, 'TITL') || 'Bron ' + id(record),
      date: '',
      place: '',
      citation: [get(record, 'AUTH'), get(record, 'PUBL')].filter(Boolean).join(', '),
      text: get(record, 'TEXT'),
      participants: [],
      approved: false,
    })
  }
  function attach(person: Person, record: Field) {
    for (const item of record.children) {
      if (!Object.hasOwn(events, item.tag)) continue
      const type = get(item, 'TYPE') || events[item.tag]
      const place = get(item, 'PLAC')
      const citations = all(item, 'SOUR')
      let sourceId: string | undefined
      for (const citation of citations) {
        const key = isPointer(citation.value) ? citation.value : 'bron-' + citation.line
        let source = references.get(key)
        if (!source && !isPointer(key)) {
          source = {
            id: key,
            title: content(citation, tree.version) || type,
            date: date(item),
            place,
            citation: get(citation, 'PAGE'),
            text: get(citation, 'TEXT'),
            participants: [],
            approved: false,
          }
          references.set(key, source)
        }
        if (!source) continue
        source.participants.push({ personId: person.id, role: type })
        sourceId ??= source.id
      }
      const description = [item.value !== 'Y' ? content(item, tree.version) : '', get(item, 'NOTE')]
        .filter(Boolean)
        .join(' · ')
      person.events.push({ type, date: date(item), place, sourceId, description })
    }
  }

  for (const record of tree.people) {
    const name = first(record, 'NAME')
    const [given, surname] = content(name, tree.version).split('/')
    const birth = first(record, 'BIRT')
    const death = first(record, 'DEAT')
    const living = record.children.some(
      (item) => ['_LIVING', '_LIV'].includes(item.tag) && item.value !== 'N',
    )
    const deceased =
      death &&
      death.value !== 'N' &&
      !restricted(record) &&
      !restricted(death) &&
      (date(death) || death.value === 'Y')
    const sex = get(record, 'SEX')
    const person: Person = {
      id: id(record),
      first: get(name, 'GIVN') || given.trim(),
      last: get(name, 'SURN') || surname?.trim() || '',
      sex: sex === 'M' || sex === 'F' ? sex : 'U',
      birth: date(birth),
      death: date(death),
      birthPlace: get(birth, 'PLAC'),
      deathPlace: get(death, 'PLAC'),
      parents: [],
      partners: [],
      private: true,
      status: living ? 'living' : deceased ? 'deceased' : 'unknown',
      occupation: get(record, 'OCCU'),
      aliases: [
        ...all(record, 'NAME').slice(1),
        ...all(record, 'ALIA').filter((child) => !isPointer(child.value)),
      ].map((child) => content(child, tree.version).replaceAll('/', '')),
      events: [],
    }
    attach(person, record)
    lookup.set(record.id || person.id, person)
  }

  for (const family of tree.families) {
    const adults = family.children
      .filter((item) => item.tag === 'HUSB' || item.tag === 'WIFE')
      .map((item) => lookup.get(item.value))
      .filter((person): person is Person => !!person)
    for (const person of adults) {
      if (restricted(family) && person.status === 'deceased') person.status = 'unknown'
      person.partners = [
        ...new Set([
          ...person.partners,
          ...adults.filter((other) => other !== person).map((other) => other.id),
        ]),
      ]
      attach(person, family)
    }
    for (const item of all(family, 'CHIL')) {
      const child = lookup.get(item.value)
      if (!child) continue
      if (restricted(family) && child.status === 'deceased') child.status = 'unknown'
      child.parents = [
        ...new Set([...child.parents, ...adults.filter((other) => other !== child).map((other) => other.id)]),
      ]
    }
  }
  const people = [...lookup.values()]
  const sources = [...references.values()]
  if (
    new Set(people.map((person) => person.id)).size !== people.length ||
    new Set(sources.map((source) => source.id)).size !== sources.length
  ) {
    throw new Error('Controleer de persoons- en bronnummers. Sommige nummers zijn dubbel.')
  }
  return { people, sources }
}
