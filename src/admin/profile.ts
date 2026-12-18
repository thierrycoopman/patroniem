import {
  content,
  first,
  isPointer,
  isVersion7,
  restricted,
  type Dataset,
  type Encoding,
  type Field,
} from '../workshop/codec.ts'
import { formatDate } from '../workshop/bridge.ts'
import type { Person } from '../model.ts'
import { type ImportProfile } from '../shared/validate.ts'
import { adminText, importText } from '../locales/nl/admin.ts'
import { readYaml } from './config.ts'

export const defaultImportProfileYaml = `version: 1
name: Oud familiearchief
dialect: '5.5.1'
encoding: detect
matchHints:
  - RFN
rules:
  - path: INDI.CHR._WITN
    suggest: witness
  - path: INDI.ALIA
    suggest: alternate-name
    when: text
`

export function profileFrom(text: string): ImportProfile {
  return readYaml(text, 'profile').toJS() as ImportProfile
}

interface Entry {
  person: Person
  value: string
  date: string
  place: string
  line: number
}

type Option = { rule: ImportProfile['rules'][number]; label: string; entries: Entry[] }

function recordId(record: Field) {
  return record.id ? record.id.slice(1, -1) : 'regel-' + record.line
}

export function profileSuggestions(
  profile: ImportProfile,
  data: Dataset,
  encoding: Encoding,
  people: Person[],
) {
  if (
    profile.dialect !== 'detect' &&
    profile.dialect !== data.version &&
    !(profile.dialect === '7.0' && isVersion7(data.version))
  )
    throw Error(importText.expectedDialect(profile.dialect))
  if (profile.encoding !== 'detect' && profile.encoding !== encoding)
    throw Error(importText.unexpectedEncoding)

  const index = new Map(people.map((person) => [person.id, person]))
  const matches: Option[] = profile.rules.map((rule) => ({
    rule,
    label: adminText.rules[rule.suggest],
    entries: [],
  }))
  const rules = new Map<string, Option[]>()
  for (const match of matches) {
    const group = rules.get(match.rule.path) ?? []
    group.push(match)
    rules.set(match.rule.path, group)
  }

  function visible(node: Field) {
    if (restricted(node) || node.value === '@VOID@') return false
    if (isPointer(node.value)) {
      const target = data.byId.get(node.value)
      if (!target || restricted(target)) return false
    }
    return true
  }
  function textOf(node: Field | undefined) {
    if (!node || !visible(node)) return ''
    if (node.children.some((child) => ['CONT', 'CONC'].includes(child.tag) && !visible(child))) return ''
    return content(node, data.version)
  }
  function walk(parent: Field, path: string, ids: string[]) {
    for (const node of parent.children) {
      if (!visible(node)) continue
      const current = path + '.' + node.tag
      const payload = !node.value ? 'empty' : isPointer(node.value) ? 'pointer' : 'text'
      const match = rules.get(current)?.find((item) => !item.rule.when || item.rule.when === payload)
      if (match) {
        const date = formatDate(textOf(first(node, 'DATE') ?? first(parent, 'DATE')))
        const place = textOf(first(node, 'PLAC') ?? first(parent, 'PLAC'))
        const value = textOf(node)
        for (const id of ids) {
          const person = index.get(id)
          if (person) match.entries.push({ person, value, date, place, line: node.line })
        }
      }
      if (node.children.length) walk(node, current, ids)
    }
  }

  const hints: Record<string, string[]> = Object.create(null)
  for (const person of data.people) {
    if (restricted(person)) continue
    const id = recordId(person)
    const keys = person.children.flatMap((child) => {
      if (!profile.matchHints.includes(child.tag as ImportProfile['matchHints'][number])) return []
      const type = first(child, 'TYPE')
      const value = textOf(child)
      if (!value || (type && !visible(type))) return []
      return [JSON.stringify([child.tag, textOf(type), value])]
    })
    if (keys.length) hints[id] = [...new Set(keys)]
    walk(person, 'INDI', [id])
  }

  for (const family of data.families) {
    if (restricted(family)) continue
    const roles = family.children.filter((item) => ['HUSB', 'WIFE', 'CHIL'].includes(item.tag))
    const blocked = roles.some((role) => {
      if (!visible(role)) return true
      const member = data.byId.get(role.value)
      const reciprocal = role.tag === 'CHIL' ? 'FAMC' : 'FAMS'
      return member?.children.some(
        (link) => link.tag === reciprocal && link.value === family.id && restricted(link),
      )
    })
    if (blocked) continue
    const ids = [
      ...new Set(roles.filter((role) => role.tag !== 'CHIL').map((role) => role.value.slice(1, -1))),
    ]
    if (ids.length) walk(family, 'FAM', ids)
  }
  return { hints, options: matches.filter((match) => match.entries.length) }
}

export function applyRules(people: Person[], options: Option[]) {
  const matching = new Map(people.map((person) => [person.id, person]))
  for (const option of options) {
    for (const { person, value, date, place } of option.entries) {
      const current = matching.get(person.id)
      if (!current) continue
      if (option.rule.suggest === 'alternate-name') {
        if (value)
          matching.set(person.id, { ...current, aliases: [...new Set([...(current.aliases ?? []), value])] })
      } else if (option.rule.suggest === 'occupation') {
        if (value && !current.occupation) matching.set(person.id, { ...current, occupation: value })
      } else {
        const candidate = { type: option.label, description: value, date, place }
        const duplicate = current.events.some(
          (event) =>
            event.type === candidate.type &&
            (event.description ?? '') === candidate.description &&
            event.date === candidate.date &&
            event.place === candidate.place,
        )
        if (!duplicate) matching.set(person.id, { ...current, events: [...current.events, candidate] })
      }
    }
  }
  return people.map((person) => matching.get(person.id) ?? person)
}
