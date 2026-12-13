import { content, first, isPointer, parse, type Field } from '../workshop/codec'
import { formatDate } from '../workshop/bridge'
import type { Person } from '../model'
import { readYaml } from './config'
import { adminSite } from '../locale/nl/adminSite.ts'

const labels = {
  'alternate-name': adminSite.profile.labels.alternateName,
  witness: adminSite.profile.labels.witness,
  occupation: adminSite.profile.labels.occupation,
  marriage: adminSite.profile.labels.marriage,
}

type Suggestion = keyof typeof labels
interface Rule {
  path: string
  when?: 'empty' | 'text' | 'pointer'
  suggest: Suggestion
}
export interface ImportProfile {
  name: string
  dialect: string
  encoding: string
  matchHints: string[]
  rules: Rule[]
}

export function profileFrom(text: string): ImportProfile {
  const profile: ImportProfile = readYaml(text, 'profile').toJS()
  profile.rules.forEach((rule, index) => {
    const overlaps = profile.rules
      .slice(0, index)
      .some((other) => other.path === rule.path && (!other.when || !rule.when || other.when === rule.when))
    if (overlaps) throw Error(adminSite.profile.overlappingRules(rule.path))
    if (
      (rule.suggest === 'alternate-name' || rule.suggest === 'occupation') &&
      rule.path.startsWith('FAM.')
    ) {
      throw Error(adminSite.profile.personFieldRequired(rule.path))
    }
  })
  return profile
}

interface Entry {
  person: Person
  value: string
  date: string
  place: string
  line: number
}

export function profileSuggestions(profile: ImportProfile, text: string, people: Person[]) {
  const data = parse(text)
  if (
    profile.dialect !== 'detect' &&
    profile.dialect !== data.version &&
    !(profile.dialect === '7.0' && data.version.startsWith('7.0.'))
  ) {
    throw Error(adminSite.profile.dialectMismatch(profile.dialect))
  }
  const charset = first(data.records[0], 'CHAR')?.value?.toUpperCase() ?? 'UTF-8'
  if (
    profile.encoding !== 'detect' &&
    charset !== profile.encoding &&
    !(charset === 'UNICODE' && profile.encoding.startsWith('UTF-16'))
  ) {
    throw Error(adminSite.profile.encodingMismatch)
  }
  const index = new Map(people.map((person) => [person.id, person]))
  const matches = profile.rules.map((rule) => ({ rule, label: labels[rule.suggest], entries: [] as Entry[] }))
  const rules = new Map<string, typeof matches>()
  for (const match of matches) {
    const group = rules.get(match.rule.path) ?? []
    group.push(match)
    rules.set(match.rule.path, group)
  }
  function walk(parent: Field, path: string, ids: string[]) {
    for (const node of parent.children) {
      const current = path + '.' + node.tag
      const group = rules.get(current)
      if (group) {
        const payload = !node.value ? 'empty' : isPointer(node.value) ? 'pointer' : 'text'
        const match = group.find((item) => !item.rule.when || item.rule.when === payload)
        if (!match) continue
        const context = node.children.length && first(node, 'DATE') ? node : parent
        const date = formatDate(content(first(context, 'DATE'), data.version))
        const place = content(first(context, 'PLAC'), data.version)
        const value = content(node, data.version)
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
    const id = person.id ? person.id.slice(1, -1) : 'regel-' + person.line
    const keys = person.children.filter((child) => child.value && profile.matchHints.includes(child.tag))
    if (keys.length)
      hints[id] = keys.map((child) =>
        JSON.stringify([child.tag, first(child, 'TYPE')?.value ?? '', child.value]),
      )
    walk(person, 'INDI', [id])
  }
  for (const family of data.families) {
    const ids = family.children
      .filter((item) => ['HUSB', 'WIFE'].includes(item.tag))
      .map((item) => item.value.slice(1, -1))
    walk(family, 'FAM', ids)
  }
  return { hints, options: matches.filter((match) => match.entries.length) }
}

export function applyRule(match: ReturnType<typeof profileSuggestions>['options'][number]) {
  for (const { person, value, date, place } of match.entries) {
    if (match.rule.suggest === 'alternate-name') {
      if (value) person.aliases = [...new Set([...(person.aliases ?? []), value])]
    } else if (match.rule.suggest === 'occupation' && value && !person.occupation) {
      person.occupation = value
    } else {
      person.events.push({ type: match.label, description: value, date, place })
    }
  }
}
