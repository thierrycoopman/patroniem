import { content, first, isPointer, type Dataset, type Field } from '../codec.ts'

export function label(person: Field, tree: Dataset, unknownLabel = 'Unknown name') {
  return content(first(person, 'NAME'), tree.version).replaceAll('/', '').trim() || unknownLabel
}

export function evidence(person: Field, tree: Dataset) {
  const birth = first(person, 'BIRT') ?? first(person, 'CHR') ?? first(person, 'BAPM')
  return [content(first(birth, 'DATE'), tree.version), content(first(birth, 'PLAC'), tree.version)]
    .filter(Boolean)
    .join(' · ')
}

export function normalized(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

function identityHints(person: Field, tree: Dataset) {
  const hints = new Set<string>()
  const birth = ['BIRT', 'CHR', 'BAPM']
    .map((tag) => normalized(content(first(first(person, tag), 'DATE'), tree.version)))
    .find(Boolean)
  for (const item of person.children) {
    if (item.tag === 'UID' || item.tag === '_UID') {
      if (item.value.trim()) hints.add(JSON.stringify(['uid', item.value.trim().toLowerCase()]))
    }
    if (item.tag === 'EXID') {
      const type = first(item, 'TYPE')?.value.trim()
      if (type && item.value.trim()) hints.add(JSON.stringify(['exid', type, item.value.trim()]))
    }
    if (birth && (item.tag === 'NAME' || (item.tag === 'ALIA' && !isPointer(item.value)))) {
      const name = normalized(content(item, tree.version).replaceAll('/', ' '))
      if (name) hints.add(JSON.stringify(['name', name, birth]))
    }
  }
  return hints
}

const matchText = {
  identity: 'Same stable identifier',
  'name-and-date': 'Same name and birth date',
}
type MatchReason = keyof typeof matchText

export function candidates(left: Dataset, right = left) {
  const buckets = new Map<string, Field[]>()
  const matches: { left: Field; right: Field; reason: string; reasonCode: MatchReason }[] = []
  let truncated = false
  function add(record: Field) {
    for (const key of identityHints(record, left)) {
      const bucket = buckets.get(key) ?? []
      if (bucket.length < 20) bucket.push(record)
      else truncated = true
      buckets.set(key, bucket)
    }
  }
  if (right !== left) left.people.forEach(add)
  for (const person of right.people) {
    const seen = new Set<Field>()
    // Stable identifiers are stronger review signals than a name and a date.
    const keys = [...identityHints(person, right)].sort(
      (a, b) => Number(a.startsWith('["name"')) - Number(b.startsWith('["name"')),
    )
    for (const key of keys) {
      for (const candidate of buckets.get(key) ?? []) {
        if (seen.has(candidate)) continue
        seen.add(candidate)
        const reasonCode = key.startsWith('["name"') ? 'name-and-date' : 'identity'
        matches.push({ left: candidate, right: person, reason: matchText[reasonCode], reasonCode })
        if (matches.length >= 500) return { matches, truncated: true }
      }
    }
    if (right === left) add(person)
  }
  return { matches, truncated }
}
