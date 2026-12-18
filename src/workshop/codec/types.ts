export const maxGedcomBytes = 64 * 1024 * 1024
export const compressedChunkBytes = 4096
export const maxLines = 2_500_000
export const shownIssues = 100

interface DiagnosticParameters {
  'ansel-character': { byte: number }
  'unknown-encoding': { encoding: string }
  'invalid-id': { id: string }
  'missing-pointer': { value: string }
  'pointer-type': { tag: string; value: string }
  'required-pointer': { tag: string }
  'unexpected-pointer': { tag: string }
  'missing-person-link': { id: string }
  'missing-family-link': { id: string }
  'output-line-too-long': { tag: string }
  'incompatible-field': { tag: string }
  'preserved-extension': { tag: string }
  'converted-field': { tag: string }
  'omitted-record': { tag: string }
  'omitted-pointer': { tag: string }
}

export type DiagnosticCode =
  | keyof DiagnosticParameters
  | 'file-too-large'
  | 'invalid-zip'
  | 'unsupported-zip64'
  | 'unsupported-zip-entry'
  | 'missing-zip-entry'
  | 'invalid-archive'
  | 'ansel-incomplete'
  | 'invalid-encoding'
  | 'version-7-encoding'
  | 'line-limit'
  | 'invalid-line'
  | 'missing-head'
  | 'unsupported-version'
  | 'missing-trailer'
  | 'misplaced-header-trailer'
  | 'invalid-header-trailer'
  | 'void-pointer'
  | 'legacy-conc'
  | 'invalid-output-line'
  | 'blocked-dataset'
  | 'incompatible-versions'
  | 'custom-grammar'
  | 'dangling-pointer'
  | 'conflicting-place-form'
  | 'invalid-person'
  | 'invalid-depth'
  | 'empty-branch'
  | 'invalid-merge'
  | 'related-by-descent'
  | 'related-as-partners'
  | 'conflicting-sex'
  | 'invalid-split-name'
  | 'invalid-split-fields'
  | 'invalid-target'
  | 'duplicate-display-id'

type DiagnosticArgs<Code extends DiagnosticCode> = Code extends keyof DiagnosticParameters
  ? [params: DiagnosticParameters[Code]]
  : []

export type Diagnostic<Code extends DiagnosticCode = DiagnosticCode> = {
  [Key in Code]: {
    code: Key
    params: Key extends keyof DiagnosticParameters ? DiagnosticParameters[Key] : undefined
    /** English fallback for library consumers. Applications can format the code and parameters. */
    message: string
  }
}[Code]

export function diagnostic<Code extends DiagnosticCode>(
  code: Code,
  ...args: DiagnosticArgs<Code>
): Diagnostic<Code> {
  return { code, params: args[0], message: 'GEDCOM ' + code.replaceAll('-', ' ') } as Diagnostic<Code>
}

export class GedcomError<Code extends DiagnosticCode = DiagnosticCode> extends Error {
  readonly diagnostic: Diagnostic<Code>

  constructor(detail: Diagnostic<Code>)
  constructor(code: Code, ...args: DiagnosticArgs<Code>)
  constructor(code: Code | Diagnostic<Code>, ...args: [] | DiagnosticArgs<Code>) {
    const detail = typeof code === 'string' ? diagnostic(code, ...(args as DiagnosticArgs<Code>)) : code
    super(detail.message)
    this.name = 'GedcomError'
    this.diagnostic = detail
  }
}

export function joinBytes(chunks: Uint8Array[], length: number) {
  const output = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

export interface Field {
  tag: string
  id: string
  value: string
  children: Field[]
  line: number
}

export type Issue = Diagnostic & { line: number; blocking: boolean }

export interface Dataset {
  records: Field[]
  byId: Map<string, Field>
  people: Field[]
  families: Field[]
  version: string
  lines: number
  extensions: Map<string, number>
  issues: Issue[]
  issueCount: number
  errorCount: number
  blocked: boolean
  canRepair: boolean
}

export const tagPattern = /^(?:[A-Z]|_[A-Z0-9_])[A-Z0-9_]*$/
export const id7Pattern = /^@[A-Z0-9_]+@$/

export function field(tag: string, value = '', children: Field[] = [], id = ''): Field {
  return { tag, value, children, id, line: 0 }
}

export function first(record: Field | undefined, tag: string) {
  return record?.children.find((child) => child.tag === tag)
}

export function all(record: Field, tag: string) {
  return record.children.filter((child) => child.tag === tag)
}

export function isVersion7(version: string) {
  return /^7\.0(?:\.\d+)?$/.test(version)
}

export function isPointer(value: string) {
  return /^@[^@\s]+@$/.test(value) && value !== '@VOID@'
}

const expected: Readonly<Record<string, string>> = {
  CHIL: 'INDI',
  HUSB: 'INDI',
  WIFE: 'INDI',
  FAMS: 'FAM',
  FAMC: 'FAM',
  SUBM: 'SUBM',
  SUBN: 'SUBN',
  OBJE: 'OBJE',
  SNOTE: 'SNOTE',
  NOTE: 'NOTE',
  REPO: 'REPO',
  SOUR: 'SOUR',
  ASSO: 'INDI',
  ALIA: 'INDI',
  ANCI: 'SUBM',
  DESI: 'SUBM',
}

export function pointerTarget(tag: string, modern: boolean, parent?: Field) {
  if (tag === 'SOUR' && parent?.tag === 'HEAD') return undefined
  if (modern && tag === 'NOTE') return undefined
  if (!Object.hasOwn(expected, tag)) return undefined
  return expected[tag]
}

export function requiresPointer(record: Field, version: string, modern: boolean) {
  if (modern) return true
  if (['OBJE', 'NOTE', 'SOUR', 'ALIA'].includes(record.tag)) return false
  // GEDCOM 5.5.1 allows a repository citation without a repository record.
  return record.tag !== 'REPO' || version !== '5.5.1' || record.value.length !== 0
}

export function isReference(record: Field, version: string, parent?: Field) {
  if (!parent || !isPointer(record.value)) return false
  if (parent.tag === 'HEAD' && record.tag === 'SOUR') return false
  return Boolean(pointerTarget(record.tag, isVersion7(version), parent)) || record.tag.startsWith('_')
}

export function unescapeText(value: string, version: string) {
  return isVersion7(version) ? value.replace(/^@@/, '@') : value.replaceAll('@@', '@')
}

export function content(record: Field | undefined, version: string): string {
  if (!record) return ''
  const lines: string[] = []
  const chunks: string[] = [record.value]
  function append(item: Field) {
    for (const child of item.children) {
      if (child.tag !== 'CONT' && child.tag !== 'CONC') continue
      if (child.tag === 'CONT') lines.push(unescapeText(chunks.splice(0).join(''), version))
      chunks.push(child.value)
      append(child)
    }
  }
  append(record)
  lines.push(unescapeText(chunks.join(''), version))
  return lines.join('\n')
}

export function visit(records: Field[], action: (record: Field, parent?: Field) => void) {
  function walk(nodes: Field[], parent?: Field) {
    for (const record of nodes) {
      action(record, parent)
      if (record.children.length) walk(record.children, record)
    }
  }
  walk(records)
}
