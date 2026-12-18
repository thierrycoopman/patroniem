import type { Person, Source } from '../model.ts'
import { workshop } from './nl.ts'
import {
  all,
  content,
  first,
  GedcomError,
  isPointer,
  parse,
  restricted,
  type Dataset,
  type Field,
} from './codec.ts'

export { restricted } from './codec.ts'

const events: Record<string, string> = workshop.events
const words: Record<string, string> = workshop.dateWords

const calendarLabels: Record<string, string> = {
  GREGORIAN: 'gregoriaans',
  JULIAN: 'juliaans',
  FRENCH_R: 'republikeins',
  'FRENCH R': 'republikeins',
  HEBREW: 'hebreeuws',
}

export function formatDate(date: string) {
  let notes = 0
  return date
    .replace(/@#D(GREGORIAN|JULIAN|FRENCH R|HEBREW)@|[()]|\b(?:FRENCH_R|[A-Z]+)\b/g, (token, calendar) => {
      if (calendar) return '(' + calendarLabels[calendar] + ')'
      if (token === '(') notes++
      else if (token === ')') notes = Math.max(0, notes - 1)
      else if (!notes) {
        if (token === 'INT') return ''
        return calendarLabels[token] ?? words[token] ?? token
      }
      return token
    })
    .replace(/\s{2,}/g, ' ')
    .trim()
}

const familyRole = (field: Field) => field.tag === 'HUSB' || field.tag === 'WIFE' || field.tag === 'CHIL'

function sourceRestrictions(records: Field[], hiddenFamilies: Set<Field>) {
  const sources = new Set<string>()
  function scan(item: Field, inherited: boolean) {
    const hidden = inherited || restricted(item)
    if (hidden && item.tag === 'SOUR' && isPointer(item.value)) sources.add(item.value)
    for (const child of item.children) scan(child, hidden)
  }
  for (const record of records) scan(record, hiddenFamilies.has(record))
  return sources
}

function visiblePayload(item: Field): Field {
  const continuations = item.children
    .filter((child) => (child.tag === 'CONC' || child.tag === 'CONT') && !restricted(child))
    .map(visiblePayload)
  return { ...item, children: continuations }
}

export function readTree(input: string | Dataset): { people: Person[]; sources: Source[] } {
  const tree = typeof input === 'string' ? parse(input) : input
  if (tree.blocked) {
    const issue = tree.issues.find((item) => item.blocking)
    throw issue ? new GedcomError(issue) : new GedcomError('blocked-dataset')
  }
  const lookup = new Map<string, Person>()
  const references = new Map<string, Source>()
  const syntheticIds = new WeakMap<Field, string>()
  let syntheticRecordSeq = 0
  let syntheticCitationSeq = 0
  const nodeDisplayId = (record: Field) => {
    if (record.id) return record.id.slice(1, -1)
    let generated = syntheticIds.get(record)
    if (!generated) {
      generated = record.line > 0 ? 'regel-' + record.line : 'regel-0-' + ++syntheticRecordSeq
      syntheticIds.set(record, generated)
    }
    return generated
  }
  const nodeKey = (record: Field) => record.id || nodeDisplayId(record)
  function roleVisible(family: Field, item: Field) {
    const member = tree.byId.get(item.value)
    const reciprocal = item.tag === 'CHIL' ? 'FAMC' : 'FAMS'
    return (
      member?.tag === 'INDI' &&
      !restricted(member) &&
      !restricted(item) &&
      !member.children.some((link) => link.tag === reciprocal && link.value === family.id && restricted(link))
    )
  }
  const hiddenFamilies = new Set(
    tree.families.filter((family) =>
      family.children.some((item) => familyRole(item) && !roleVisible(family, item)),
    ),
  )
  const withheld = sourceRestrictions(tree.records, hiddenFamilies)
  const getText = (item: Field | undefined) =>
    item && !restricted(item) ? content(visiblePayload(item), tree.version) : ''
  const get = (record: Field | undefined, tag: string) =>
    !restricted(record) ? getText(first(record, tag)) : ''
  const date = (record: Field | undefined) => formatDate(get(record, 'DATE'))
  function notes(record: Field) {
    const result = []
    for (const item of record.children) {
      if (item.tag !== 'NOTE' && item.tag !== 'SNOTE') continue
      if (restricted(item) || item.value === '@VOID@') continue
      if (isPointer(item.value)) {
        const target = tree.byId.get(item.value)
        if (target?.tag === 'SNOTE' || target?.tag === 'NOTE') result.push(getText(target))
      } else result.push(getText(item))
    }
    return result.filter(Boolean)
  }

  for (const record of tree.records) {
    if (record.tag !== 'SOUR' || restricted(record) || withheld.has(record.id)) continue
    references.set(nodeKey(record), {
      id: nodeDisplayId(record),
      title: get(record, 'TITL') || 'Bron ' + nodeDisplayId(record),
      date: '',
      place: '',
      citation: [get(record, 'AUTH'), get(record, 'PUBL')].filter(Boolean).join(', '),
      text: [get(record, 'TEXT'), ...notes(record)].filter(Boolean).join('\n'),
      participants: [],
      approved: false,
    })
  }

  function cite(citation: Field, person: Person, item: Field, type: string, place: string) {
    if (restricted(citation) || citation.value === '@VOID@') return undefined
    const pointer = isPointer(citation.value)
    const original = pointer ? references.get(citation.value) : undefined
    if (pointer && !original) return undefined
    const data = first(citation, 'DATA')
    const page = get(citation, 'PAGE')
    const quality = get(citation, 'QUAY')
    const detail = [get(citation, 'TEXT'), get(data, 'TEXT'), ...notes(citation)].filter(Boolean).join('\n')
    const key = citation.line > 0 ? 'bron-regel-' + citation.line : 'bron-regel-0-' + ++syntheticCitationSeq
    let linked = original
    if (!original || page || quality || detail) {
      linked = references.get(key)
      if (!linked) {
        linked = {
          id: key,
          title: original?.title ?? (getText(citation) || type),
          date: date(item),
          place,
          citation: [original?.citation, page, quality && 'Bronkwaliteit ' + quality]
            .filter(Boolean)
            .join(' · '),
          text: [original?.text, detail].filter(Boolean).join('\n'),
          participants: [],
          approved: false,
        }
        references.set(key, linked)
      }
    }
    for (const source of new Set([original, linked])) {
      if (
        source &&
        !source.participants.some(({ personId, role }) => personId === person.id && role === type)
      )
        source.participants.push({ personId: person.id, role: type })
    }
    return linked?.id
  }

  function attach(person: Person, record: Field, family?: Person[]) {
    if (restricted(record)) return
    const familyVisible =
      !family || (family.length >= 2 && family.every((member) => member.status === 'deceased'))
    for (const item of record.children) {
      if (!Object.hasOwn(events, item.tag) || restricted(item)) continue
      const type = (familyVisible ? get(item, 'TYPE') : '') || events[item.tag]
      const place = get(item, 'PLAC')
      let sourceId: string | undefined
      for (const citation of all(item, 'SOUR')) {
        const linked = cite(citation, person, item, type, place)
        sourceId ??= linked
      }
      const spouses =
        familyVisible && ['MARR', 'DIV'].includes(item.tag)
          ? (family
              ?.filter((member) => member !== person)
              .map((member) => [member.first, member.last].filter(Boolean).join(' ')) ?? [])
          : []
      const description = familyVisible
        ? [...spouses, item.value !== 'Y' ? getText(item) : '', ...notes(item)].filter(Boolean).join(' · ')
        : ''
      person.events.push({ type, date: date(item), place, sourceId, description })
    }
  }

  for (const record of tree.people) {
    const hidden = restricted(record)
    const name = hidden ? undefined : all(record, 'NAME').find((item) => !restricted(item))
    const [given, surname, suffix] = getText(name).split('/')
    const givenName = first(name, 'GIVN')
    const baseSurname = first(name, 'SURN')
    const surnamePrefix = first(name, 'SPFX')
    const nameSuffix = first(name, 'NSFX')
    const birth = hidden ? undefined : first(record, 'BIRT')
    const death = hidden ? undefined : first(record, 'DEAT')
    const living = record.children.some(
      (item) => ['_LIVING', '_LIV'].includes(item.tag) && item.value.trim().toUpperCase() !== 'N',
    )
    const deathValue = death?.value.trim().toUpperCase() ?? ''
    const deceased =
      death && !restricted(death) && deathValue !== 'N' && (date(death) || deathValue === 'Y')
    const sex = hidden ? '' : get(record, 'SEX')
    const prefix = getText(surnamePrefix)
    const last =
      getText(baseSurname) || (restricted(baseSurname) || restricted(surnamePrefix) ? '' : surname?.trim())
    const title = getText(nameSuffix) || (restricted(nameSuffix) ? '' : suffix?.trim())
    const parts = [prefix && last !== prefix && !last?.startsWith(prefix + ' ') ? prefix : '', last, title]
    const person: Person = {
      id: nodeDisplayId(record),
      first: getText(givenName) || (restricted(givenName) ? '' : given.trim()),
      last: parts.filter(Boolean).join(' '),
      sex: sex === 'M' || sex === 'F' ? sex : 'U',
      birth: date(birth),
      death: date(death),
      birthPlace: get(birth, 'PLAC'),
      deathPlace: get(death, 'PLAC'),
      parents: [],
      partners: [],
      private: true,
      status: living ? 'living' : deceased ? 'deceased' : 'unknown',
      occupation: hidden ? '' : get(record, 'OCCU'),
      aliases: hidden
        ? []
        : [
            ...all(record, 'NAME').filter((item) => item !== name),
            ...all(record, 'ALIA').filter((child) => !isPointer(child.value) && child.value !== '@VOID@'),
          ]
            .filter((item) => !item.children.some((part) => restricted(part)))
            .map((child) => getText(child).replaceAll('/', ''))
            .filter(Boolean),
      events: [],
    }
    attach(person, record)
    lookup.set(nodeKey(record), person)
  }

  // Resolve family-level restrictions before materializing any descriptions or relationships.
  for (const family of tree.families) {
    if (!restricted(family)) continue
    for (const item of family.children.filter(familyRole)) {
      const member = lookup.get(item.value)
      if (member?.status === 'deceased') member.status = 'unknown'
    }
  }

  for (const family of tree.families) {
    if (restricted(family)) continue
    const adultRoles = family.children.filter((item) => item.tag === 'HUSB' || item.tag === 'WIFE')
    const adults = [
      ...new Set(
        adultRoles
          .filter((item) => roleVisible(family, item))
          .map((item) => lookup.get(item.value))
          .filter((person): person is Person => !!person),
      ),
    ]
    for (const person of adults) {
      person.partners = [
        ...new Set([
          ...person.partners,
          ...adults.filter((other) => other !== person).map((other) => other.id),
        ]),
      ]
      if (!hiddenFamilies.has(family)) attach(person, family, adults)
    }
    for (const item of all(family, 'CHIL')) {
      if (!roleVisible(family, item)) continue
      const child = lookup.get(item.value)
      if (!child) continue
      child.parents = [
        ...new Set([...child.parents, ...adults.filter((other) => other !== child).map((other) => other.id)]),
      ]
    }
  }
  const people = [...lookup.values()]
  const sources = [...references.values()]
  if (
    new Set(people.map(({ id }) => id)).size !== people.length ||
    new Set(sources.map(({ id }) => id)).size !== sources.length
  )
    throw new GedcomError('duplicate-display-id')
  return { people, sources }
}
