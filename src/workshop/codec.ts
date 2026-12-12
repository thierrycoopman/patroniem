import { unzipSync } from 'fflate'

const limit = 64 * 1024 * 1024
const accents = new Map<number, string>([
  [0xe1, '\u0300'],
  [0xe2, '\u0301'],
  [0xe3, '\u0302'],
  [0xe4, '\u0303'],
  [0xe5, '\u0304'],
  [0xe6, '\u0306'],
  [0xe7, '\u0307'],
  [0xe8, '\u0308'],
  [0xe9, '\u030c'],
  [0xea, '\u030a'],
  [0xed, '\u0315'],
  [0xee, '\u030b'],
  [0xf0, '\u0327'],
  [0xf1, '\u0328'],
  [0xf2, '\u0323'],
  [0xf6, '\u0332'],
  [0xfe, '\u0313'],
])
const spacing: Record<number, string> = {
  0xa1: 'Ł',
  0xa2: 'Ø',
  0xa3: 'Đ',
  0xa4: 'Þ',
  0xa5: 'Æ',
  0xa6: 'Œ',
  0xa8: '·',
  0xa9: '♭',
  0xaa: '®',
  0xab: '±',
  0xae: 'ʼ',
  0xb0: 'ʻ',
  0xb1: 'ł',
  0xb2: 'ø',
  0xb3: 'đ',
  0xb4: 'þ',
  0xb5: 'æ',
  0xb6: 'œ',
  0xb8: 'ı',
  0xb9: '£',
  0xba: 'ð',
  0xc3: '©',
  0xc5: '¿',
  0xc6: '¡',
  0xcf: 'ß',
}

function decodeAnsel(bytes: Uint8Array) {
  let result = ''
  let marks = ''
  for (const [position, byte] of bytes.entries()) {
    const accent = accents.get(byte)
    if (accent) {
      marks = accent + marks
      continue
    }
    const character = byte < 128 ? String.fromCharCode(byte) : spacing[byte]
    if (!character || (marks && byte < 32)) {
      throw new Error('Onbekend ANSEL-teken op byte ' + position + '. Exporteer als UTF-8.')
    }
    result += character + marks
    marks = ''
  }
  if (marks) throw new Error('Onvolledig ANSEL-teken aan het einde van het bestand.')
  return result.normalize('NFC')
}

export function decodeFile(bytes: Uint8Array): string {
  if (bytes.length > limit) throw new Error('Het bestand is groter dan 64 MB.')
  if (bytes[0] === 80 && bytes[1] === 75) {
    let count = 0
    const entries = unzipSync(bytes, {
      filter(entry) {
        if (!/\.ged(com)?$/i.test(entry.name)) return false
        if (++count > 1 || /[\\/:]/.test(entry.name) || entry.originalSize > limit) {
          throw new Error('Kies een archief met één GEDCOM-bestand in de hoofdmap van maximaal 64 MB.')
        }
        return true
      },
    })
    const [file] = Object.values(entries)
    if (!file) throw new Error('Geen GEDCOM-bestand gevonden in het archief.')
    bytes = file
  }

  if ((bytes[0] === 255 && bytes[1] === 254) || bytes[1] === 0)
    return new TextDecoder('utf-16le', { fatal: true }).decode(bytes)
  if ((bytes[0] === 254 && bytes[1] === 255) || bytes[0] === 0)
    return new TextDecoder('utf-16be', { fatal: true }).decode(bytes)

  const header = new TextDecoder().decode(bytes.subarray(0, 16384)).split(/[\r\n]0 /)[0]
  const encoding = /^1 CHAR ([^\r\n]+)/im.exec(header)?.[1].trim().toUpperCase()
  if (encoding === 'ANSEL') return decodeAnsel(bytes)
  if (encoding === 'ANSI' || encoding === 'WINDOWS-1252') return new TextDecoder('windows-1252').decode(bytes)
  if (encoding && !['UTF-8', 'UTF8', 'ASCII'].includes(encoding))
    throw new Error('Onbekende tekenset: ' + encoding + '. Exporteer als UTF-8.')
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error('De tekenset komt niet overeen met het bestand. Exporteer als UTF-8.')
  }
}

export async function readFile(file: File) {
  if (file.size > limit) throw new Error('Het bestand is groter dan 64 MB.')
  return decodeFile(new Uint8Array(await file.arrayBuffer()))
}

export interface Field {
  tag: string
  id: string
  value: string
  children: Field[]
  line: number
}

export interface Issue {
  line: number
  message: string
  blocking: boolean
}

export function field(tag: string, value = '', children: Field[] = [], id = ''): Field {
  return { tag, value, children, id, line: 0 }
}

export function first(record: Field | undefined, tag: string) {
  return record?.children.find((child) => child.tag === tag)
}
export function all(record: Field, tag: string) {
  return record.children.filter((child) => child.tag === tag)
}
export function isPointer(value: string) {
  return /^@[^@\s]+@$/.test(value) && value !== '@VOID@'
}
export function unescapeText(value: string, version: string) {
  return version.startsWith('7') ? value.replace(/^@@/, '@') : value.replaceAll('@@', '@')
}

export function content(record: Field | undefined, version: string): string {
  if (!record) return ''
  let value = unescapeText(record.value, version)
  for (const child of record.children) {
    if (child.tag === 'CONT') value += '\n'
    if (child.tag === 'CONT' || child.tag === 'CONC') value += content(child, version)
  }
  return value
}

export function visit(records: Field[], action: (record: Field) => void) {
  for (const record of records) {
    action(record)
    if (record.children.length) visit(record.children, action)
  }
}

export function parse(text: string) {
  const roots: Field[] = []
  const stack: Field[] = []
  const errors: Issue[] = []
  let line = 0
  for (const match of text.replace(/^\uFEFF/, '').matchAll(/([^\n\r]*)(?:\r\n|\n\r|\r|\n|$)/g)) {
    if (!match[0]) break
    if (++line > 2_500_000) throw new Error('Het bestand heeft meer dan 2,5 miljoen regels.')
    const parts = /^(\d{1,2}) +(?:(@[^@\s]+@) +)?([\w-]+)(?: (.*))?$/u.exec(match[1])
    if (!parts || Number(parts[1]) > stack.length) {
      if (errors.length < 100)
        errors.push({ line, blocking: true, message: 'Controleer de regel en het inspringniveau.' })
      stack.length = 0
      continue
    }
    const depth = Number(parts[1])
    const child = field(parts[3], parts[4] ?? '', [], parts[2] ?? '')
    child.line = line
    if (depth === 0) roots.push(child)
    else stack[depth - 1].children.push(child)
    stack[depth] = child
    stack.length = depth + 1
  }
  if (roots[0]?.tag !== 'HEAD') throw new Error('Het bestand begint niet met een GEDCOM-kop (0 HEAD).')
  return index(roots, errors)
}

export type Dataset = ReturnType<typeof index>

export function index(records: Field[], errors: Issue[] = []) {
  const head = records[0]
  const version = first(first(head, 'GEDC'), 'VERS')?.value ?? ''
  const issues = [...errors]
  const byId = new Map<string, Field>()
  const people: Field[] = []
  const families: Field[] = []
  const extensions = new Map<string, number>()
  let lines = 0
  let issueCount = issues.length
  let blockingCount = errors.filter((issue) => issue.blocking).length
  function report(record: Field, message: string, blocking = true) {
    if (blocking) blockingCount++
    issueCount++
    if (issues.length < 200) issues.push({ message, line: record.line, blocking })
  }
  if (!/^(5\.5(\.1)?|7\.0(\.\d+)?)$/.test(version))
    report(head, 'Deze versie is onbekend. Kies GEDCOM 5.5, 5.5.1 of 7.0.')
  if (records.at(-1)?.tag !== 'TRLR') report(records.at(-1)!, 'De afsluitregel (0 TRLR) ontbreekt.')
  const tags = records.filter((record) => record.tag === 'TRLR' || record.tag === 'HEAD')
  if (tags.length > 2 || tags[1]?.tag === 'HEAD')
    report(tags[1], 'Het bestand bevat meerdere koppen of afsluitregels.')
  const expected: Record<string, string> = {
    CHIL: 'INDI',
    HUSB: 'INDI',
    WIFE: 'INDI',
    FAMS: 'FAM',
    FAMC: 'FAM',
    SUBM: 'SUBM',
    OBJE: 'OBJE',
    SNOTE: 'SNOTE',
    REPO: 'REPO',
    SOUR: 'SOUR',
    ASSO: 'INDI',
  }
  for (const record of records) {
    if (record.tag === 'INDI') people.push(record)
    if (record.tag === 'FAM') families.push(record)
    if (!record.id) continue
    if (byId.has(record.id) || record.id === '@VOID@')
      report(record, 'Dubbel of ongeldig nummer ' + record.id)
    byId.set(record.id, record)
  }
  visit(records, (record) => {
    lines++
    if (record.tag.startsWith('_')) extensions.set(record.tag, (extensions.get(record.tag) ?? 0) + 1)
    if (isPointer(record.value)) {
      const target = byId.get(record.value)
      if (!target) report(record, 'Verwijzing naar ontbrekend gegeven ' + record.value, false)
      else if (Object.hasOwn(expected, record.tag) && target.tag !== expected[record.tag])
        report(record, 'Onjuist type verwijzing bij ' + record.tag + ' naar ' + record.value)
    }
    if (record.tag === 'CONC' && version.startsWith('7'))
      report(record, 'Samengevoegde regel (CONC) is verouderd in GEDCOM 7.', false)
  })
  for (const family of families) {
    if (!family.id) continue
    for (const relation of family.children) {
      if (!['CHIL', 'HUSB', 'WIFE'].includes(relation.tag)) continue
      const person = byId.get(relation.value)
      const inverse = relation.tag === 'CHIL' ? 'FAMC' : 'FAMS'
      if (person && !person.children.some((child) => child.tag === inverse && child.value === family.id))
        report(relation, 'De persoon mist een koppeling terug naar gezin ' + family.id, false)
    }
  }
  const blocked = blockingCount > 0
  const canRepair = !blocked || (blockingCount === 1 && records.at(-1)?.tag !== 'TRLR')
  return {
    records,
    byId,
    people,
    families,
    version,
    lines,
    extensions,
    issues,
    issueCount,
    blocked,
    canRepair,
  }
}

export function write(records: Field[]) {
  const lines: string[] = []
  function emit(record: Field, depth: number) {
    const id = record.id ? record.id + ' ' : ''
    const value = record.value ? ' ' + record.value : ''
    lines.push(depth + ' ' + id + record.tag + value)
    for (const child of record.children) emit(child, depth + 1)
  }
  for (const record of records) emit(record, 0)
  return lines.join('\r\n') + '\r\n'
}
