import {
  all,
  content,
  diagnostic,
  field,
  first,
  GedcomError,
  index,
  isPointer,
  isReference,
  isVersion7,
  restricted,
  visit,
  type Dataset,
  type Diagnostic,
  type Field,
} from './codec.ts'
import { workshop } from './nl.ts'

export function label(person: Field, tree: Dataset) {
  return (
    content(first(person, 'NAME'), tree.version).replaceAll('/', '').trim() || workshop.people.unknownName
  )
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

function ensureReadable(tree: Dataset) {
  if (tree.blocked) throw new GedcomError('blocked-dataset')
}

/** Include dangling values so generated record IDs cannot make an old reference resolve. */
export function usedIds(records: Field[]) {
  const ids = new Set<string>()
  visit(records, (item) => {
    if (item.id) ids.add(item.id)
    if (isPointer(item.value)) ids.add(item.value)
  })
  return ids
}

export function nextId(ids: Set<string>, prefix: string, start = 1) {
  let number = start
  let id = '@' + prefix + number + '@'
  while (ids.has(id)) id = '@' + prefix + ++number + '@'
  ids.add(id)
  return id
}

function remap(item: Field, version: string, map: Map<string, string>, parent?: Field): Field {
  const id = map.get(item.id) ?? item.id
  const value = isReference(item, version, parent) ? (map.get(item.value) ?? item.value) : item.value
  const children = item.children.map((child) => remap(child, version, map, item))
  return { ...item, id, value, children }
}

export function combine(left: Dataset, right: Dataset) {
  ensureReadable(left)
  ensureReadable(right)
  if (left.version !== right.version && !(isVersion7(left.version) && isVersion7(right.version)))
    throw new GedcomError('incompatible-versions')
  if ([left, right].some((tree) => first(tree.records[0], 'SCHMA'))) throw new GedcomError('custom-grammar')
  for (const tree of [left, right]) {
    visit(tree.records, (item, parent) => {
      if (isReference(item, tree.version, parent) && !tree.byId.has(item.value))
        throw new GedcomError('dangling-pointer')
    })
  }
  const names = new Map<string, string>()
  const reserved = usedIds(left.records)
  let number = 1
  for (const id of right.byId.keys()) {
    const name = nextId(reserved, 'P', number)
    number = Number(name.slice(2, -1)) + 1
    names.set(id, name)
  }
  const additions = right.records.slice(1, -1).map((record) => remap(record, right.version, names))
  const placeForm = (tree: Dataset) => first(first(tree.records[0], 'PLAC'), 'FORM')?.value ?? ''
  const warnings =
    placeForm(left) !== placeForm(right)
      ? [{ ...diagnostic('conflicting-place-form'), blocking: false, line: right.records[0].line }]
      : []
  return index([...left.records.slice(0, -1), ...additions, field('TRLR')], warnings)
}

export type Direction = 'ancestors' | 'descendants' | 'connected'

function members(family: Field) {
  const parents = new Set<string>()
  const children = new Set<string>()
  for (const item of family.children) {
    if (item.tag === 'HUSB' || item.tag === 'WIFE') parents.add(item.value)
    if (item.tag === 'CHIL') children.add(item.value)
  }
  return { parents, children }
}

export function branch(tree: Dataset, start: string, direction: Direction, depth: number, partners = false) {
  const families = new Map<string, ReturnType<typeof members>[]>()
  if (!start || tree.byId.get(start)?.tag !== 'INDI') throw new GedcomError('invalid-person')
  if (depth !== Infinity && (!Number.isSafeInteger(depth) || depth < 0))
    throw new GedcomError('invalid-depth')
  for (const family of tree.families) {
    const group = members(family)
    for (const id of new Set([...group.parents, ...group.children])) {
      const list = families.get(id) ?? []
      list.push(group)
      families.set(id, list)
    }
  }
  const selected = new Set([start])
  const partnersOnly = new Set<string>()
  const pending = [{ id: start, distance: 0 }]
  for (let cursor = 0; cursor < pending.length; cursor++) {
    const { id, distance } = pending[cursor]
    for (const group of families.get(id) ?? []) {
      if (partners && group.parents.has(id)) {
        for (const other of group.parents) {
          if (tree.byId.get(other)?.tag === 'INDI') partnersOnly.add(other)
        }
      }
      if (distance >= depth) continue
      const linked: string[] = []
      if (direction === 'connected') linked.push(...group.parents, ...group.children)
      if (direction === 'ancestors' && group.children.has(id)) linked.push(...group.parents)
      if (direction === 'descendants' && group.parents.has(id)) linked.push(...group.children)
      for (const other of linked) {
        if (selected.has(other) || tree.byId.get(other)?.tag !== 'INDI') continue
        selected.add(other)
        pending.push({ id: other, distance: distance + 1 })
      }
    }
  }
  return new Set([...selected, ...partnersOnly])
}

export function extract(tree: Dataset, selected: Set<string>) {
  ensureReadable(tree)
  const people = tree.people.filter((person) => selected.has(person.id))
  if (!people.length) throw new GedcomError('empty-branch')
  const retained = new Set<Field>([tree.records[0], tree.records.at(-1)!, ...people])
  const omissions: (Diagnostic<'omitted-record' | 'omitted-pointer'> & { line: number })[] = []
  let omittedCount = 0
  function omit(item: Field, code: 'omitted-record' | 'omitted-pointer') {
    omittedCount++
    if (omissions.length < 100) omissions.push({ ...diagnostic(code, { tag: item.tag }), line: item.line })
  }
  for (const family of tree.families) {
    const group = members(family)
    const remaining = new Set([...group.parents, ...group.children].filter((id) => selected.has(id)))
    if (remaining.size >= 2) retained.add(family)
  }
  // Follow supporting records only through structures that stay in the selected branch.
  function includeEvidence(item: Field, parent?: Field) {
    if (isReference(item, tree.version, parent)) {
      const target = tree.byId.get(item.value)
      if (!target || (!retained.has(target) && (target.tag === 'INDI' || target.tag === 'FAM'))) return
      retained.add(target)
    }
    for (const child of item.children) includeEvidence(child, item)
  }
  for (const record of retained) includeEvidence(record)
  function keep(item: Field, parent?: Field): Field[] {
    if (isReference(item, tree.version, parent)) {
      const target = tree.byId.get(item.value)
      if (!target || !retained.has(target)) {
        omit(item, 'omitted-pointer')
        for (const child of item.children) {
          if (child.tag !== 'CONT' && child.tag !== 'CONC') omit(child, 'omitted-pointer')
        }
        return []
      }
    }
    if (!item.children.length) return [item]
    return [{ ...item, children: item.children.flatMap((child) => keep(child, item)) }]
  }
  const records = tree.records.flatMap((record) => {
    if (retained.has(record)) return keep(record)
    omit(record, 'omitted-record')
    return []
  })
  return { ...index(records), omissions, omittedCount }
}

function hasAncestor(tree: Dataset, from: string, to: string) {
  return branch(tree, from, 'ancestors', Infinity).has(to)
}

function uniqueFacts(items: Field[]) {
  // A fragment may itself carry a cross-reference payload and arbitrary continuation children.
  const keyOf = ({ tag, id, value, children }: Field): unknown[] => [tag, id, value, children.map(keyOf)]
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = JSON.stringify(keyOf(item))
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function mergeLinks(items: Field[], tags: readonly string[], target?: string) {
  const positions = new Map<string, number>()
  const result: Field[] = []
  for (const item of items) {
    if (!tags.includes(item.tag) || !isPointer(item.value) || (target && item.value !== target)) {
      result.push(item)
      continue
    }
    const key = item.tag + ':' + item.value
    const position = positions.get(key)
    if (position === undefined) {
      positions.set(key, result.length)
      result.push(item)
    } else {
      const original = result[position]
      result[position] = { ...original, children: uniqueFacts([...original.children, ...item.children]) }
    }
  }
  return result
}

function mergeRestrictions(items: Field[], modern: boolean) {
  const restrictions = items.filter(({ tag }) => tag === 'RESN')
  if (restrictions.length < 2) return items
  const tokens = restrictions.flatMap(({ value }) => value.split(','))
  const { value, remainder } = normalizeRestrictionValue(tokens, modern)
  const merged = {
    ...restrictions[0],
    value,
    children: [
      ...uniqueFacts(restrictions.flatMap((item) => item.children)),
      ...remainder.map((token) => field('_RESN', token)),
    ],
  }
  return items.flatMap((item) => (item === restrictions[0] ? [merged] : item.tag === 'RESN' ? [] : [item]))
}

function removeSelfAssociation(item: Field, person: string): Field {
  const children = item.children
    .filter((child) => child.tag !== 'ASSO' || child.value !== person)
    .map((child) => removeSelfAssociation(child, person))
  return { ...item, children }
}

export function mergePeople(tree: Dataset, keepId: string, otherId: string) {
  ensureReadable(tree)
  const keep = tree.byId.get(keepId)
  const other = tree.byId.get(otherId)
  if (!keep || !other || keep.tag !== 'INDI' || other.tag !== 'INDI' || keep === other)
    throw new GedcomError('invalid-merge')
  if (hasAncestor(tree, keepId, otherId) || hasAncestor(tree, otherId, keepId))
    throw new GedcomError('related-by-descent')
  for (const family of tree.families) {
    const { parents } = members(family)
    if (parents.has(keepId) && parents.has(otherId)) throw new GedcomError('related-as-partners')
  }
  const sex = new Set(
    [keep, other]
      .flatMap((record) => all(record, 'SEX'))
      .map(({ value }) => value.trim().toUpperCase())
      .filter((value) => value && value !== 'U'),
  )
  if (sex.size > 1) throw new GedcomError('conflicting-sex')
  const map = new Map([[otherId, keepId]])
  const records = tree.records
    .filter((record) => record !== other)
    .map((record) => {
      if (record === keep) {
        const facts = mergeRestrictions(
          uniqueFacts([...keep.children, ...other.children]),
          isVersion7(tree.version),
        )
        const sexField =
          facts.find(({ tag, value }) => tag === 'SEX' && sex.has(value.trim().toUpperCase())) ??
          facts.find(({ tag }) => tag === 'SEX')
        const extraSexChildren = facts
          .filter((item) => item.tag === 'SEX' && item !== sexField)
          .flatMap((item) => item.children)
        const mergedSex =
          sexField && extraSexChildren.length
            ? { ...sexField, children: uniqueFacts([...sexField.children, ...extraSexChildren]) }
            : sexField
        const normalized = facts.flatMap((item) =>
          item.tag !== 'SEX' ? [item] : item === sexField && mergedSex ? [mergedSex] : [],
        )
        const merged = remap({ ...record, children: normalized }, tree.version, map)
        return removeSelfAssociation(
          { ...merged, children: mergeLinks(merged.children, ['FAMC', 'FAMS']) },
          keepId,
        )
      }
      const result = remap(record, tree.version, map)
      if (result.tag === 'FAM') result.children = mergeLinks(result.children, ['CHIL'], keepId)
      return result
    })
  return index(records)
}

import { isPrivacyTag, normalizeRestrictionValue } from './privacy.ts'

const familyLinks = ['FAMS', 'FAMC']

export function splitPerson(tree: Dataset, id: string, name: string, indexes: Set<number>) {
  ensureReadable(tree)
  const original = tree.byId.get(id)
  if (!original || original.tag !== 'INDI') throw new GedcomError('invalid-person')
  const hasInvalidModernChar =
    isVersion7(tree.version) &&
    [...name].some((char) => {
      const code = char.codePointAt(0)!
      return (
        (code <= 0x08 || code === 0x0b || code === 0x0c || (code >= 0x0e && code <= 0x1f)) ||
        (code >= 0x7f && code <= 0x9f) ||
        (code >= 0xd800 && code <= 0xdfff)
      )
    })
  if (!name.trim() || /[\r\n@]/.test(name) || hasInvalidModernChar) throw new GedcomError('invalid-split-name')
  const chosen = Array.from(indexes, (index) => original.children[index])
  const firstName = first(original, 'NAME')
  if (
    !chosen.some((item) => item && !isPrivacyTag(item.tag)) ||
    [...indexes].some((index) => !Number.isInteger(index)) ||
    chosen.some((item) => !item || item === firstName)
  )
    throw new GedcomError('invalid-split-fields')
  const secondId = nextId(usedIds(tree.records), 'I', tree.people.length + 1)
  const originalFacts: Field[] = []
  const newFacts: Field[] = [field('NAME', name.trim())]
  const movedRoles = new Set(
    chosen.filter(({ tag }) => familyLinks.includes(tag)).map(({ tag, value }) => tag + ':' + value),
  )
  original.children.forEach((item, index) => {
    const shared = isPrivacyTag(item.tag)
    const moved = indexes.has(index) || movedRoles.has(item.tag + ':' + item.value)
    if (!moved || shared) originalFacts.push(item)
    if (moved || shared) newFacts.push(shared ? structuredClone(item) : item)
  })
  const second = field('INDI', '', mergeLinks(newFacts, familyLinks), secondId)
  const records: Field[] = []
  for (const record of tree.records) {
    if (record === original) {
      records.push({ ...original, children: originalFacts }, second)
    } else if (record.tag === 'FAM') {
      const children = record.children.map((item) => {
        if (item.value !== id || !['HUSB', 'WIFE', 'CHIL'].includes(item.tag)) return item
        const tag = item.tag === 'CHIL' ? 'FAMC' : 'FAMS'
        return movedRoles.has(tag + ':' + record.id) ? { ...item, value: secondId } : item
      })
      records.push({ ...record, children })
    } else records.push(record)
  }
  return index(records)
}

export function repair(tree: Dataset) {
  if (!tree.canRepair) ensureReadable(tree)
  const records = [...tree.records]
  if (records.at(-1)?.tag !== 'TRLR') records.push(field('TRLR'))
  const additions = new Map<Field, Field[]>()
  function children(record: Field) {
    return [...record.children, ...(additions.get(record) ?? [])]
  }
  function add(record: Field, tag: string, value: string, from: Field, origin: Field) {
    const copied = from.children.filter((child) => isPrivacyTag(child.tag))
    const privacy = restricted(origin) && !restricted(from) ? [...copied, field('_PRIVATE', 'Y')] : copied
    const pending = additions.get(record) ?? []
    pending.push(field(tag, value, structuredClone(privacy)))
    additions.set(record, pending)
  }
  for (const family of tree.families) {
    if (!family.id) continue
    for (const item of family.children) {
      if (!['CHIL', 'HUSB', 'WIFE'].includes(item.tag)) continue
      const person = tree.byId.get(item.value)
      if (!person || person.tag !== 'INDI') continue
      const tag = item.tag === 'CHIL' ? 'FAMC' : 'FAMS'
      if (!children(person).some((link) => link.value === family.id && link.tag === tag))
        add(person, tag, family.id, item, family)
    }
  }
  for (const person of tree.people) {
    if (!person.id) continue
    for (const link of person.children) {
      if (!familyLinks.includes(link.tag)) continue
      const family = tree.byId.get(link.value)
      if (family?.tag !== 'FAM') continue
      if (link.tag === 'FAMC') {
        if (!children(family).some((item) => item.tag === 'CHIL' && item.value === person.id))
          add(family, 'CHIL', person.id, link, person)
        continue
      }
      const spouses = children(family).filter(({ tag }) => tag === 'HUSB' || tag === 'WIFE')
      if (spouses.some((item) => item.value === person.id)) continue
      const sex = first(person, 'SEX')?.value.toUpperCase()
      const preferred = sex === 'M' ? 'HUSB' : sex === 'F' ? 'WIFE' : ''
      const available = ['HUSB', 'WIFE'].filter((tag) => !spouses.some((item) => item.tag === tag))
      // If the evidence does not indicate a slot, leave the original warning for manual review.
      const role = available.length === 1 ? available[0] : available.find((tag) => tag === preferred)
      if (role) add(family, role, person.id, link, person)
    }
  }
  return index(
    records.map((record) => (additions.has(record) ? { ...record, children: children(record) } : record)),
  )
}
