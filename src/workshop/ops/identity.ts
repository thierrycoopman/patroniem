import {
  all,
  field,
  first,
  GedcomError,
  index,
  isPointer,
  isVersion7,
  type Dataset,
  type Field,
} from '../codec.ts'
import { isPrivacyTag, normalizeRestrictionValue } from '../privacy.ts'
import { branch } from './branch.ts'
import { ensureReadable, familyLinks, members, nextId, remap, usedIds } from './common.ts'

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

export function splitPerson(tree: Dataset, id: string, name: string, indexes: Set<number>) {
  ensureReadable(tree)
  const original = tree.byId.get(id)
  if (!original || original.tag !== 'INDI') throw new GedcomError('invalid-person')
  const hasInvalidModernChar =
    isVersion7(tree.version) &&
    [...name].some((char) => {
      const code = char.codePointAt(0)!
      return (
        code <= 0x08 ||
        code === 0x0b ||
        code === 0x0c ||
        (code >= 0x0e && code <= 0x1f) ||
        (code >= 0x7f && code <= 0x9f) ||
        (code >= 0xd800 && code <= 0xdfff)
      )
    })
  if (!name.trim() || /[\r\n@]/.test(name) || hasInvalidModernChar)
    throw new GedcomError('invalid-split-name')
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
