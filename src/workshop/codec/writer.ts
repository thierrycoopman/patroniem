import { GedcomError, isPointer, tagPattern, type Field } from './types.ts'

export function write(records: Field[]) {
  const lines: string[] = []
  function emit(record: Field, depth: number) {
    if (
      depth > 99 ||
      !tagPattern.test(record.tag) ||
      (record.id && (depth > 0 || !isPointer(record.id))) ||
      /[\r\n]/.test(record.value)
    )
      throw new GedcomError('invalid-output-line')
    const id = record.id ? record.id + ' ' : ''
    const value = record.value ? ' ' + record.value : ''
    lines.push(depth + ' ' + id + record.tag + value)
    for (const child of record.children) emit(child, depth + 1)
  }
  for (const record of records) emit(record, 0)
  return lines.join('\r\n') + '\r\n'
}
