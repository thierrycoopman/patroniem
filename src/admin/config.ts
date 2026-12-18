import { isMap, isSeq, type Document } from 'yaml'

export { readConfiguration as readYaml } from '../shared/validate.ts'

/** Patch the original AST, preserving the comments and styles of unchanged YAML nodes. */
export function patchYaml(doc: Document, before: unknown, after: unknown, path: (string | number)[] = []) {
  if (Object.is(before, after)) return
  const node = path.length ? doc.getIn(path, true) : doc.contents
  if (Array.isArray(before) && Array.isArray(after) && isSeq(node)) {
    const beforeKeys = sequenceKeys(before)
    const afterKeys = sequenceKeys(after)
    if (beforeKeys && afterKeys) {
      const current = new Map(
        beforeKeys.map((key, index) => [key, { node: node.items[index], value: before[index] }]),
      )
      node.items.splice(
        0,
        node.items.length,
        ...afterKeys.map((key, index) => current.get(key)?.node ?? doc.createNode(after[index])),
      )
      for (const [index, key] of afterKeys.entries()) {
        const previous = current.get(key)
        if (previous) patchYaml(doc, previous.value, after[index], [...path, index])
      }
      return
    }
    for (let index = 0; index < after.length; index++)
      patchYaml(doc, before[index], after[index], [...path, index])
    for (let index = before.length - 1; index >= after.length; index--) doc.deleteIn([...path, index])
    return
  }
  if (record(before) && record(after) && isMap(node)) {
    for (const key of Object.keys(before)) if (after[key] === undefined) doc.deleteIn([...path, key])
    for (const [key, value] of Object.entries(after))
      if (value !== undefined) patchYaml(doc, before[key], value, [...path, key])
    return
  }
  doc.setIn(path, after)
}

function sequenceKeys(items: unknown[]) {
  const keys: string[] = []
  for (const item of items) {
    if (typeof item === 'string') keys.push('text:' + item)
    else if (record(item) && typeof item.id === 'string') keys.push('id:' + item.id)
    else if (record(item) && typeof item.type === 'string' && typeof item.ref === 'string')
      keys.push('block:' + item.type + ':' + item.ref)
    else if (record(item) && item.type === 'search') keys.push('home:search')
    else if (record(item) && item.type === 'collection' && typeof item.collection === 'string')
      keys.push('home:collection:' + item.collection)
    else return undefined
  }
  return new Set(keys).size === keys.length ? keys : undefined
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  document.body.append(anchor)
  try {
    anchor.click()
  } finally {
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}

export function downloadText(name: string, text: string) {
  downloadBlob(
    name,
    new Blob([text], {
      type: name.endsWith('.md') ? 'text/markdown;charset=utf-8' : 'text/yaml;charset=utf-8',
    }),
  )
}
