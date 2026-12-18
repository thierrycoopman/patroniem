import { GedcomError, isPointer, isReference, visit, type Dataset, type Field } from '../codec.ts'

export const familyLinks = ['FAMS', 'FAMC']

export function ensureReadable(tree: Dataset) {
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

export function remap(item: Field, version: string, map: Map<string, string>, parent?: Field): Field {
  const id = map.get(item.id) ?? item.id
  const value = isReference(item, version, parent) ? (map.get(item.value) ?? item.value) : item.value
  const children = item.children.map((child) => remap(child, version, map, item))
  return { ...item, id, value, children }
}

export function members(family: Field) {
  const parents = new Set<string>()
  const children = new Set<string>()
  for (const item of family.children) {
    if (item.tag === 'HUSB' || item.tag === 'WIFE') parents.add(item.value)
    if (item.tag === 'CHIL') children.add(item.value)
  }
  return { parents, children }
}
