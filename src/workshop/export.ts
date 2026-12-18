import {
  content,
  diagnostic,
  field,
  first,
  GedcomError,
  id7Pattern,
  isPointer,
  isReference,
  isVersion7,
  write,
  type Dataset,
  type Diagnostic,
  type Field,
} from './codec.ts'
import { nextId, usedIds } from './operations.ts'
import { isRestrictionField, normalizeRestrictionValue } from './privacy.ts'

const calendars = [
  ['FRENCH R', 'FRENCH_R'],
  ['GREGORIAN', 'GREGORIAN'],
  ['JULIAN', 'JULIAN'],
  ['HEBREW', 'HEBREW'],
] as const
const continuationTags = new Set([
  'NOTE',
  'TEXT',
  'TITL',
  'AUTH',
  'PUBL',
  'ADDR',
  'PAGE',
  'DATA',
  'DSCR',
  'BLOB',
])
const changedTags = new Set(['RESN', 'ASSO', 'ALIA', 'LANG', 'ROLE', 'FORM', 'RFN', 'RIN', 'EXID', 'UID'])
const onlyLegacy = new Set(['SUBN'])
const onlyModern = new Set(['NO', 'SCHMA', 'MIME', 'TRAN'])

function translateCalendars(value: string, modern: boolean) {
  for (const [legacy, current] of calendars) {
    value = modern
      ? value.replaceAll('@#D' + legacy + '@', current)
      : value.replace(new RegExp('(^| )' + current + '(?= )', 'g'), '$1@#D' + legacy + '@')
  }
  return value
}

const dualYear = /\b(\d{3,4})\/(\d{1,2})\b/g
function modernDate(value: string) {
  return translateCalendars(value, true).replace(dualYear, (_, base: string, suffix: string) => {
    const divisor = 10 ** suffix.length
    const year = Number(base)
    const later = year - (year % divisor) + Number(suffix)
    return String(later < year ? later + divisor : later)
  })
}

function bytes(value: string) {
  return new TextEncoder().encode(value).length
}

/** Use the limit for the full line, including level, xref, tag, delimiter and CRLF. */
function* splitLine(value: string, initialBudget: number, continuationBudget: number) {
  let offset = 0
  let size = 0
  let budget = initialBudget
  let previousAt = false
  let index = 0
  for (const unit of value) {
    const code = unit.codePointAt(0)!
    const width = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4
    if (size + width + (unit === '@' && !previousAt ? 1 : 0) > budget) {
      yield value.slice(offset, index)
      offset = index
      size = 0
      budget = continuationBudget
    }
    size += width
    previousAt = unit === '@' && !previousAt
    index += unit.length
  }
  yield value.slice(offset)
}

/** Write a working copy. Original bytes remain available separately for exact replay. */
export function convert(tree: Dataset, target = isVersion7(tree.version) ? '7.0' : '5.5.1') {
  if (tree.blocked) throw new GedcomError('blocked-dataset')
  if (target !== '5.5.1' && target !== '7.0') throw new GedcomError('invalid-target')
  const source7 = isVersion7(tree.version)
  const target7 = target === '7.0'
  const changes = source7 !== target7
  const warnings = new Map<string, number>()
  const diagnostics: (Diagnostic<'incompatible-field' | 'preserved-extension' | 'converted-field'> & {
    line: number
  })[] = []
  function alert(
    record: Field,
    code: 'incompatible-field' | 'preserved-extension' | 'converted-field',
    tag = record.tag,
  ) {
    warnings.set(tag, (warnings.get(tag) ?? 0) + 1)
    if (diagnostics.length < 100) diagnostics.push({ ...diagnostic(code, { tag }), line: record.line })
  }

  const names = new Map<string, string>()
  if (target7 && !source7) {
    const reserved = usedIds(tree.records)
    let number = 1
    for (const [id, record] of tree.byId) {
      if (id7Pattern.test(id)) continue
      const assigned = nextId(reserved, 'P', number)
      number = Number(assigned.slice(2, -1)) + 1
      names.set(id, assigned)
      alert(record, 'converted-field')
    }
  }

  function transform(item: Field, depth: number, parent?: Field): Field {
    let tag = item.tag
    const id = names.get(item.id) ?? item.id
    const pointer = isReference(item, tree.version, parent)
    let value = pointer ? (names.get(item.value) ?? item.value) : item.value
    let fields = item.children
    let datePhrase: Field | undefined
    const voidPointer = item.value === '@VOID@'
    const hasContinuation = fields.some((child) => child.tag === 'CONT' || child.tag === 'CONC')
    const blob = tag === 'BLOB'
    if (blob) {
      alert(item, 'preserved-extension')
      tag = '_BLOB'
    }
    const emptyRepository = target7 && !source7 && parent && tag === 'REPO' && value === ''
    if (emptyRepository) {
      alert(item, 'converted-field')
      value = '@VOID@'
    }
    if (changes) {
      if (target7 && tag === 'NOTE' && (depth === 0 || pointer)) tag = 'SNOTE'
      if (!target7 && tag === 'SNOTE') tag = 'NOTE'
      const inlineRecord =
        target7 &&
        depth > 0 &&
        !pointer &&
        ((tag === 'SOUR' && parent?.tag !== 'HEAD') || tag === 'OBJE' || tag === 'ALIA')
      if (
        inlineRecord ||
        (target7 ? onlyLegacy.has(tag) : onlyModern.has(tag)) ||
        (!target7 && voidPointer)
      ) {
        alert(item, 'preserved-extension', voidPointer ? '@VOID@' : tag)
        tag = '_' + (tag.startsWith('_') ? tag.slice(1) : tag)
        if (voidPointer) value = '@@VOID@@'
      } else if (!blob && (tag.startsWith('_') || changedTags.has(tag))) {
        alert(item, 'incompatible-field')
      }
      if (tag === 'RESN') {
        const normalized = normalizeRestrictionValue(value.split(','), target7)
        value = normalized.value
        if (!target7) fields = [...fields, ...normalized.remainder.map((token) => field('_RESN', token))]
      }
      if (tag === 'DATE') {
        if (target7) {
          value = modernDate(value)
          const translated = translateCalendars(item.value, true)
          if (value !== translated) {
            datePhrase = field(first(item, 'PHRASE') ? '_DATE' : 'PHRASE', item.value.replace(/^@/, '@@'))
          }
        } else {
          const original = first(item, 'PHRASE')
          const phrase = original ? content(original, tree.version) : ''
          const dual = phrase.replace(dualYear, '')
          if (original && dual !== phrase && modernDate(phrase) === value) {
            value = phrase
            const retained = original.children.filter((child) => {
              if (child.tag === 'CONT' || child.tag === 'CONC') return false
              if (isRestrictionField(child)) return true
              alert(child, 'incompatible-field')
              return true
            })
            fields = [...fields.filter((child) => child !== original), ...retained]
          } else value = translateCalendars(value, false)
        }
        if (value !== item.value || datePhrase) alert(item, 'converted-field')
      }
      if (!target7 && tag === 'PHRASE') {
        alert(item, 'preserved-extension')
        tag = '_PHRASE'
      }
    }

    const children: Field[] = []
    const continuable = continuationTags.has(tag) || tag.startsWith('_')
    if (
      !pointer &&
      !voidPointer &&
      !emptyRepository &&
      tag !== 'DATE' &&
      tag !== 'RESN' &&
      (changes ||
        (!target7 && (hasContinuation || bytes(value) > 200)) ||
        (target7 && fields.some(({ tag }) => tag === 'CONC')))
    ) {
      const parts = content(item, tree.version).split('\n')
      parts.forEach((text, line) => {
        const wire = target7 ? text.replace(/^@/, '@@') : text.replaceAll('@', '@@')
        const lineDepth = line ? depth + 1 : depth
        const overhead = bytes(
          lineDepth +
            ' ' +
            (line === 0 && id ? id + ' ' : '') +
            (line === 0 ? tag : 'CONT') +
            ' \r\n',
        )
        const length = bytes(wire)
        if (!target7 && (overhead >= 255 || (!continuable && (length + overhead > 255 || line > 0))))
          throw new GedcomError('output-line-too-long', { tag })
        const fragments =
          target7 || length + overhead <= 255
            ? [wire]
            : splitLine(wire, 255 - overhead, 255 - bytes(depth + 1 + ' CONC \r\n'))
        let offset = 0
        for (const fragment of fragments) {
          if (offset > 0) {
            children.push(field('CONC', fragment))
            alert(item, 'converted-field', 'CONC')
          } else if (line > 0) children.push(field('CONT', fragment))
          else value = fragment
          offset++
        }
      })
      const extra: Field[] = []
      const collectExtra = (node: Field) => {
        for (const child of node.children) {
          if (child.tag === 'CONT' || child.tag === 'CONC') collectExtra(child)
          else {
            if (!isRestrictionField(child)) alert(child, 'incompatible-field')
            extra.push(child)
          }
        }
      }
      for (const child of fields) {
        if (child.tag === 'CONT' || child.tag === 'CONC') collectExtra(child)
      }
      fields = [...fields.filter((child) => child.tag !== 'CONT' && child.tag !== 'CONC'), ...extra]
    }
    if (datePhrase) children.push(datePhrase)
    for (const child of fields) children.push(transform(child, depth + 1, item))
    if (
      !target7 &&
      bytes(depth + ' ' + (id ? id + ' ' : '') + tag + (value ? ' ' + value : '') + '\r\n') > 255
    )
      throw new GedcomError('output-line-too-long', { tag })
    return { ...item, id, value, tag, children }
  }

  const original = tree.records[0]
  const records = tree.records.slice(1).map((record) => transform(record, 0))
  const header = original.children
    .filter((item) => item.tag !== 'CHAR' && item.tag !== 'GEDC')
    .map((child) => transform(child, 1, original))
  const gedcom = [
    field('VERS', target),
    ...(first(original, 'GEDC')?.children.filter(({ tag }) => tag !== 'VERS' && tag !== 'FORM') ?? []),
  ]
  if (!target7) {
    if (!header.some(({ tag }) => tag === 'SOUR')) header.unshift(field('SOUR', 'Patroniem'))
    if (!header.some(({ tag, value }) => tag === 'SUBM' && isPointer(value))) {
      const id = nextId(usedIds(tree.records), 'U')
      header.push(field('SUBM', id))
      const submitter = field('SUBM', '', [field('NAME', 'Unknown')], id)
      records.unshift(submitter)
      alert(submitter, 'converted-field')
    }
    gedcom.push(field('FORM', 'LINEAGE-LINKED'))
  }
  const declaration = field('GEDC', '', gedcom)
  if (target7) header.unshift(declaration)
  else header.push(declaration, field('CHAR', 'UTF-8'))
  return { text: write([field('HEAD', '', header), ...records]), warnings, diagnostics }
}
