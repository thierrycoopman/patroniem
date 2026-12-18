import { decodeLines } from './encoding.ts'
import {
  diagnostic,
  field,
  first,
  GedcomError,
  isVersion7,
  shownIssues,
  tagPattern,
  type Field,
  type Issue,
} from './types.ts'

export function parseRecords(input: string | Iterable<string | Uint8Array>) {
  const roots: Field[] = []
  const stack: Field[] = []
  const errors: Issue[] = []
  let malformed = 0
  let legacyCount = 0
  const legacyLines: number[] = []
  for (const { text, line } of decodeLines(input)) {
    const raw = text.trimStart()
    if (raw !== text || !raw) {
      legacyCount++
      if (legacyLines.length < shownIssues) legacyLines.push(line)
    }
    if (!raw) continue
    const parts = /^(0|[1-9]\d?) (?:(@[^@\s]+@) )?([^ ]+)(?: (.*))?$/su.exec(raw)
    const depth = parts ? Number(parts[1]) : -1
    if (!parts || depth > stack.length || (depth > 0 && parts[2]) || !tagPattern.test(parts[3])) {
      malformed++
      if (errors.length < shownIssues) errors.push({ ...diagnostic('invalid-line'), line, blocking: true })
      continue
    }
    const child = field(parts[3], parts[4] ?? '', [], parts[2] ?? '')
    child.line = line
    if (depth === 0) roots.push(child)
    else stack[depth - 1].children.push(child)
    stack[depth] = child
    stack.length = depth + 1
  }
  if (roots[0]?.tag !== 'HEAD') throw new GedcomError('missing-head')
  if (isVersion7(first(first(roots[0], 'GEDC'), 'VERS')?.value ?? '')) {
    malformed += legacyCount
    for (const line of legacyLines.slice(0, shownIssues - errors.length)) {
      errors.push({ ...diagnostic('invalid-line'), line, blocking: true })
    }
  }
  return { roots, errors, malformed }
}
