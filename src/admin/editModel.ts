import type { Person, Tree } from '../model.ts'
import { checkReferences } from '../shared/validate.ts'
import { editorText } from '../locales/nl/admin.ts'

export function newPerson(id: string): Person {
  return {
    id,
    first: '',
    last: '',
    birth: '',
    birthPlace: '',
    death: '',
    deathPlace: '',
    sex: 'U',
    parents: [],
    partners: [],
    private: true,
    status: 'unknown',
    events: [],
  }
}

export function updateLink(ids: string[], id: string, linked: boolean) {
  if (ids.includes(id) === linked) return ids
  return linked ? [...ids, id] : ids.filter((value) => value !== id)
}

export function toggleId(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]
}

export function updateAt<T>(items: T[], index: number, patch: Partial<T> | ((item: T) => T)): T[] {
  return items.map((item, i) =>
    i !== index ? item : typeof patch === 'function' ? patch(item) : { ...item, ...patch },
  )
}

export function replaceRecord<T extends { id: string }>(items: T[], record: T) {
  return items.some((item) => item.id === record.id)
    ? items.map((item) => (item.id === record.id ? record : item))
    : [record, ...items]
}

export function removeDraftRecord(tree: Tree, kind: 'people' | 'sources' | 'stories', id: string) {
  const candidate = {
    ...tree,
    ...(kind === 'people' && { people: tree.people.filter((entry) => entry.id !== id) }),
    ...(kind === 'sources' && { sources: tree.sources.filter((entry) => entry.id !== id) }),
    ...(kind === 'stories' && { stories: tree.stories.filter((entry) => entry.id !== id) }),
  }
  try {
    checkReferences(candidate.site, candidate)
  } catch {
    throw Error(editorText.referencedRecord)
  }
  return candidate
}
