import {
  diagnostic,
  field,
  first,
  GedcomError,
  index,
  isReference,
  isVersion7,
  visit,
  type Dataset,
} from '../codec.ts'
import { ensureReadable, nextId, remap, usedIds } from './common.ts'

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
