import {
  diagnostic,
  GedcomError,
  index,
  isReference,
  type Dataset,
  type Diagnostic,
  type Field,
} from '../codec.ts'
import { ensureReadable, members } from './common.ts'

export type Direction = 'ancestors' | 'descendants' | 'connected'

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
