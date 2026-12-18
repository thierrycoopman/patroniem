import { parseRecords } from './tokenizer.ts'
import {
  all,
  diagnostic,
  first,
  GedcomError,
  id7Pattern,
  isPointer,
  isVersion7,
  pointerTarget,
  requiresPointer,
  shownIssues,
  visit,
  type Dataset,
  type Diagnostic,
  type Field,
  type Issue,
} from './types.ts'

export function parse(input: string | Iterable<string | Uint8Array>) {
  const { roots, errors, malformed } = parseRecords(input)
  return index(roots, errors, malformed)
}

export function index(
  records: Field[],
  initial: Issue[] = [],
  initialBlocking = initial.filter((item) => item.blocking).length,
): Dataset {
  const head = records[0]
  if (head?.tag !== 'HEAD') throw new GedcomError('missing-head')
  const version = first(first(head, 'GEDC'), 'VERS')?.value.trim() ?? ''
  const modern = isVersion7(version)
  const issues = [...initial].slice(0, shownIssues)
  const byId = new Map<string, Field>()
  const people: Field[] = []
  const families: Field[] = []
  const extensions = new Map<string, number>()
  let lines = 0
  let issueCount =
    initial.length + Math.max(0, initialBlocking - initial.filter((item) => item.blocking).length)
  let errorCount = initialBlocking
  function report(record: Field, detail: Diagnostic, blocking = true) {
    if (blocking) errorCount++
    issueCount++
    if (issues.length < shownIssues) issues.push({ ...detail, line: record.line, blocking })
  }
  if (!/^5\.5(?:\.1)?$/.test(version) && !modern) report(head, diagnostic('unsupported-version'))
  const incompatibleEncoding = all(head, 'CHAR').some(
    ({ value }) => !['', 'UTF-8', 'UTF8'].includes(value.trim().toUpperCase()),
  )
  if (modern && incompatibleEncoding) report(head, diagnostic('version-7-encoding'))
  const trailer = records.find((record) => record.tag === 'TRLR')
  if (!trailer) report(records.at(-1)!, diagnostic('missing-trailer'))
  for (const record of records) {
    if (
      (record.tag === 'HEAD' && record !== head) ||
      (record.tag === 'TRLR' && (record !== trailer || record !== records.at(-1)))
    )
      report(record, diagnostic('misplaced-header-trailer'))
    if (record.tag === 'INDI') people.push(record)
    if (record.tag === 'FAM') families.push(record)
    if (!record.id) continue
    if (byId.has(record.id) || !isPointer(record.id) || (modern && !id7Pattern.test(record.id))) {
      report(record, diagnostic('invalid-id', { id: record.id }))
    } else {
      byId.set(record.id, record)
    }
  }
  visit(records, (record, parent) => {
    lines++
    if (record.tag.startsWith('_')) extensions.set(record.tag, (extensions.get(record.tag) ?? 0) + 1)
    if (record.tag === 'HEAD' || record.tag === 'TRLR') {
      if (parent || record.id || record.value || (record.tag === 'TRLR' && record.children.length))
        report(record, diagnostic('invalid-header-trailer'))
    }
    if (modern) {
      // GEDCOM 7 excludes C0/C1 controls other than tabs and line terminators, and lone surrogates.
      // eslint-disable-next-line no-control-regex
      if (/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\ud800-\udfff\ufffe\uffff]/u.test(record.value))
        report(record, diagnostic('invalid-line'))
      if (record.value.startsWith('@') && !record.value.startsWith('@@') && !id7Pattern.test(record.value))
        report(record, diagnostic('invalid-line'))
    }
    const targetTag = parent ? pointerTarget(record.tag, modern, parent) : undefined
    const extension = record.tag.startsWith('_')
    if (record.value === '@VOID@') {
      if (!modern) report(record, diagnostic('void-pointer'))
      else if (!targetTag && !extension) report(record, diagnostic('unexpected-pointer', { tag: record.tag }))
    } else if (isPointer(record.value)) {
      const target = byId.get(record.value)
      if (targetTag || extension) {
        if (!target) report(record, diagnostic('missing-pointer', { value: record.value }), false)
        else if (targetTag && target.tag !== targetTag)
          report(record, diagnostic('pointer-type', { tag: record.tag, value: record.value }))
      } else if (modern) report(record, diagnostic('unexpected-pointer', { tag: record.tag }))
    } else if (targetTag && requiresPointer(record, version, modern)) {
      report(record, diagnostic('required-pointer', { tag: record.tag }))
    }
    if (record.tag === 'CONC' && modern) report(record, diagnostic('legacy-conc'), false)
  })

  const links = new Map<Field, Set<string>>()
  const key = (tag: string, id: string) => tag + ':' + id
  for (const person of people) {
    links.set(
      person,
      new Set(
        person.children
          .filter(({ tag }) => tag === 'FAMC' || tag === 'FAMS')
          .map(({ tag, value }) => key(tag, value)),
      ),
    )
  }
  for (const family of families) {
    links.set(
      family,
      new Set(
        family.children
          .filter(({ tag }) => tag === 'CHIL' || tag === 'HUSB' || tag === 'WIFE')
          .map(({ tag, value }) => key(tag === 'CHIL' ? 'FAMC' : 'FAMS', value)),
      ),
    )
    if (!family.id) continue
    for (const relation of family.children) {
      if (!['CHIL', 'HUSB', 'WIFE'].includes(relation.tag)) continue
      const person = byId.get(relation.value)
      const inverse = relation.tag === 'CHIL' ? 'FAMC' : 'FAMS'
      if (person?.tag === 'INDI' && !links.get(person)?.has(key(inverse, family.id)))
        report(relation, diagnostic('missing-person-link', { id: family.id }), false)
    }
  }
  for (const person of people) {
    if (!person.id) continue
    for (const relation of person.children) {
      if (relation.tag !== 'FAMC' && relation.tag !== 'FAMS') continue
      const family = byId.get(relation.value)
      if (family?.tag === 'FAM' && !links.get(family)?.has(key(relation.tag, person.id)))
        report(relation, diagnostic('missing-family-link', { id: person.id }), false)
    }
  }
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
    errorCount,
    blocked: errorCount > 0,
    canRepair: errorCount === 0 || (errorCount === 1 && !trailer),
  }
}
