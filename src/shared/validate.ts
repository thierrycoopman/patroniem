import { isAlias, isMap, isScalar, parseDocument, visit } from 'yaml'
import * as schemas from '../../build/validators.generated.js'
import { personTypes } from '../blocks.ts'
import { validationText as text } from '../locales/nl/validation.ts'
import type { Person, Site, Tree } from '../model.ts'
import { canonicalEqual } from './equality.ts'
import { isCalendarDate } from './format.ts'
import { isValidMediaKey, safeImageUrl } from './urls.ts'

const reserved = new Set(['__proto__', 'constructor', 'prototype'])
export const recordId = /^(?![.]{1,2}$)[A-Za-z0-9_@:.-]{1,150}$/
export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export interface ImportProfile {
  version: 1
  name: string
  dialect: 'detect' | '5.5' | '5.5.1' | '7.0'
  encoding: 'detect' | 'UTF-8' | 'ANSEL' | 'ASCII' | 'UTF-16LE' | 'UTF-16BE' | 'WINDOWS-1252' | 'ISO-8859-1'
  matchHints: ('RFN' | 'REFN' | 'UID' | 'EXID')[]
  rules: Array<{
    path: string
    when?: 'text' | 'pointer' | 'empty'
    suggest: 'witness' | 'marriage' | 'alternate-name' | 'occupation'
  }>
}

export type ArticleMeta = Pick<
  Tree['stories'][number],
  'title' | 'category' | 'date' | 'branches' | 'relatedSources' | 'placements'
> & {
  people?: string[]
}

export class ValidationError extends Error {
  readonly path: string

  constructor(path: string, message = text.field(path)) {
    super(message)
    this.path = path
  }
}

function allowPlainData(input: unknown) {
  const stack = [{ value: input, depth: 0 }]
  const seen = new WeakSet<object>()
  while (stack.length) {
    const { value, depth } = stack.pop()!
    if (value === null || typeof value !== 'object' || seen.has(value)) continue
    const prototype = Object.getPrototypeOf(value)
    if (depth > 40 || (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null))
      throw new ValidationError('/')
    seen.add(value)
    for (const [key, child] of Object.entries(value)) {
      if (reserved.has(key)) throw new ValidationError('/', text.reservedKey)
      stack.push({ value: child, depth: depth + 1 })
    }
  }
}

type Check = (value: unknown) => boolean
const string: Check = (value) => typeof value === 'string'
const nonblank: Check = (value) => typeof value === 'string' && value.trim().length > 0
const id: Check = (value) =>
  typeof value === 'string' && value.trim() === value && recordId.test(value) && !reserved.has(value)
const boolean: Check = (value) => typeof value === 'boolean'
const date: Check = (value) =>
  typeof value === 'string' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || isCalendarDate(value))
const picture: Check = (value) => value === '' || safeImageUrl(value) !== undefined
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const array =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check)
const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value)
const choice =
  (...choices: string[]): Check =>
  (value) =>
    choices.includes(value as string)
const fields =
  (checks: Record<string, Check>): Check =>
  (value) =>
    record(value) &&
    Object.keys(value).every((key) => Object.hasOwn(checks, key)) &&
    Object.entries(checks).every(([key, check]) => check(value[key]))
const ids = array(id)
const uniqueIds =
  (max: number): Check =>
  (value) =>
    Array.isArray(value) && value.length <= max && value.every(id) && new Set(value).size === value.length
const isoDate: Check = (value) =>
  typeof value === 'string' && (value === '' || (/^\d{4}-\d{2}-\d{2}$/.test(value) && isCalendarDate(value)))
const boundedText =
  (max: number): Check =>
  (value) =>
    typeof value === 'string' && value.length <= max
const storyTitle: Check = (value) =>
  typeof value === 'string' && value.length >= 1 && value.length <= 300 && /\S/.test(value)

const person = fields({
  id,
  first: string,
  last: string,
  sex: choice('M', 'F', 'U'),
  birth: date,
  death: date,
  birthPlace: string,
  deathPlace: string,
  parents: ids,
  partners: ids,
  branches: optional(ids),
  status: choice('living', 'deceased', 'unknown'),
  private: boolean,
  withdrawn: optional(boolean),
  photo: optional(picture),
  occupation: optional(string),
  bio: optional(string),
  aliases: optional(array(string)),
  events: array(
    fields({ type: string, date, place: string, sourceId: optional(id), description: optional(string) }),
  ),
})
const source = fields({
  id,
  title: string,
  date,
  place: string,
  citation: string,
  text: string,
  image: optional(picture),
  files: optional(
    array(fields({ original: optional(isValidMediaKey), view: isValidMediaKey, caption: string })),
  ),
  collectionId: optional(id),
  approved: boolean,
  withdrawn: optional(boolean),
  participants: array(fields({ personId: id, role: string })),
})
const story = fields({
  id,
  title: storyTitle,
  text: string,
  image: optional(picture),
  date: optional(isoDate),
  category: optional(boundedText(120)),
  format: optional(choice('plain', 'markdown')),
  branches: optional(uniqueIds(1000)),
  relatedSources: optional(uniqueIds(1000)),
  placements: optional(
    (value) =>
      Array.isArray(value) &&
      value.length <= 500 &&
      value.every(
        (item) =>
          record(item) &&
          typeof item.after === 'number' &&
          Number.isInteger(item.after) &&
          item.after >= 0 &&
          item.after <= 100000 &&
          id(item.ref) &&
          (item.type === 'story'
            ? item.detail === undefined
            : item.type === 'source' && optional(id)(item.detail)) &&
          Object.keys(item).every((k) => ['type', 'ref', 'detail', 'after'].includes(k)),
      ),
  ),
  people: uniqueIds(1000),
  approved: boolean,
  withdrawn: optional(boolean),
})
const mappedIds: Check = (value) =>
  record(value) && Object.entries(value).every(([key, target]) => id(key) && id(target))
const hints: Check = (value) =>
  record(value) && Object.entries(value).every(([key, keys]) => id(key) && array(string)(keys))
const importIdentity = {
  name: nonblank,
  digest: (value: unknown) =>
    typeof value === 'string' && value.length === 64 && /^[a-f0-9]{64}$/.test(value),
}
const baseline = fields({
  ...importIdentity,
  people: array(person),
  matches: mappedIds,
  hints: optional(hints),
})
const absent: Check = (value) => value === undefined
const importHistory = fields({ ...importIdentity, people: absent, matches: absent, hints: absent })

function schemaCheck(value: unknown, name: keyof typeof schemas) {
  const validate = schemas[name]
  if (!validate(value)) throw new ValidationError(validate.errors?.[0]?.instancePath || '/')
}

function idSet(rows: readonly { id: string }[], path: string) {
  const set = new Set(rows.map(({ id }) => id))
  if (set.size !== rows.length) throw new ValidationError(path, text.duplicate(path))
  return set
}

type Records = Pick<Tree, 'people' | 'sources' | 'stories'>

export function checkReferences(site: Site, data?: Records) {
  const collections = idSet(site.collections, '/site/collections')
  const pages = idSet(site.pages, '/site/pages')
  const branches = idSet(site.branches ?? [], '/site/branches')
  const people = data && idSet(data.people, '/people')
  const sources = data && idSet(data.sources, '/sources')
  const stories = data && idSet(data.stories, '/stories')
  const check = (set: Set<string> | undefined, ref: string, path: string) => {
    if (set && !set.has(ref)) throw new ValidationError(path, text.reference(path))
  }

  for (const link of site.navigation)
    if (link.startsWith('page:')) check(pages, link.slice(5), '/site/navigation')
  for (const block of site.home)
    if (block.type === 'collection') check(collections, block.collection, '/site/home')
  for (const branch of site.branches ?? []) if (branch.root) check(people, branch.root, '/site/branches')

  const targets = new Map([
    ['source', sources],
    ['story', stories],
    ['collection', collections],
    ['branch', branches],
    ['page', pages],
    ...personTypes.map((type) => [type, people] as const),
  ])
  for (const page of [...site.pages, { id: '', blocks: site.highlights ?? [] }]) {
    const path = page.id ? '/site/pages/' + page.id : '/site/highlights'
    for (const block of page.blocks) {
      if (block.type === 'page' && block.ref === page.id) throw new ValidationError(path, text.pageCycle)
      check(targets.get(block.type), block.ref, path)
    }
  }
  if (
    graphCycle(
      site.pages.map(({ id: key, blocks }) => ({
        id: key,
        links: blocks.filter(({ type }) => type === 'page').map(({ ref }) => ref),
      })),
    )
  )
    throw new ValidationError('/site/pages', text.pageCycle)

  if (!data) return
  for (const row of data.people) {
    for (const ref of [...row.parents, ...row.partners]) {
      if (ref === row.id) throw new ValidationError('/people', text.selfLink)
      check(people, ref, '/people')
    }
    for (const ref of row.branches ?? []) check(branches, ref, '/people/branches')
    for (const event of row.events) if (event.sourceId) check(sources, event.sourceId, '/people/events')
  }
  for (const row of data.sources) {
    if (row.collectionId) check(collections, row.collectionId, '/sources/collectionId')
    for (const entry of row.participants) check(people, entry.personId, '/sources/participants')
  }
  for (const row of data.stories) {
    for (const ref of row.people) check(people, ref, '/stories/people')
    for (const ref of row.branches ?? []) check(branches, ref, '/stories/branches')
    for (const entry of row.placements ?? []) {
      if (entry.type === 'story' && entry.ref === row.id)
        throw new ValidationError('/stories/placements', text.pageCycle)
      check(entry.type === 'source' ? sources : stories, entry.ref, '/stories/placements')
      if (entry.type === 'source' && entry.detail) check(sources, entry.detail, '/stories/placements')
    }
    for (const ref of row.relatedSources ?? []) check(sources, ref, '/stories/relatedSources')
  }
  if (
    graphCycle(
      data.stories.map(({ id: key, placements }) => ({
        id: key,
        links: (placements ?? []).filter(({ type }) => type === 'story').map(({ ref }) => ref),
      })),
    )
  )
    throw new ValidationError('/stories/placements', text.pageCycle)
}

function graphCycle(rows: readonly { id: string; links: readonly string[] }[]) {
  // Remove roots and count what remains. This also handles long ancestry chains without recursion.
  const degrees = new Map(rows.map(({ id, links }) => [id, links.length]))
  const dependents = new Map<string, string[]>()
  const queue: string[] = []
  for (const { id, links } of rows) {
    for (const key of links) {
      if (!degrees.has(key)) {
        degrees.set(id, degrees.get(id)! - 1)
        continue
      }
      const entries = dependents.get(key)
      if (entries) entries.push(id)
      else dependents.set(key, [id])
    }
    if (degrees.get(id) === 0) queue.push(id)
  }
  for (let index = 0; index < queue.length; index++) {
    for (const id of dependents.get(queue[index]) ?? []) {
      const remaining = degrees.get(id)! - 1
      degrees.set(id, remaining)
      if (remaining === 0) queue.push(id)
    }
  }
  return queue.length !== rows.length
}

export function ancestryCycle(people: readonly Pick<Person, 'id' | 'parents'>[]) {
  return graphCycle(people.map(({ id, parents }) => ({ id, links: parents })))
}

export function validateSite(value: unknown): asserts value is Site {
  allowPlainData(value)
  schemaCheck(value, 'site')
  checkReferences(value as Site)
}

export function validateImportProfile(value: unknown): asserts value is ImportProfile {
  allowPlainData(value)
  schemaCheck(value, 'profile')
  const { rules } = value as ImportProfile
  for (const [index, rule] of rules.entries()) {
    if (
      rules
        .slice(0, index)
        .some((other) => other.path === rule.path && (!other.when || !rule.when || other.when === rule.when))
    )
      throw new ValidationError('/rules/' + index, text.overlap(rule.path))
  }
}

export function validateArticleMeta(value: unknown): asserts value is ArticleMeta {
  allowPlainData(value)
  schemaCheck(value, 'article')
}

export function readConfiguration(raw: string, kind: keyof typeof schemas) {
  if (raw.length > 200_000) throw new ValidationError('/', text.yamlSize)
  const document = parseDocument(raw, { version: '1.2', uniqueKeys: true, prettyErrors: true })
  const error = document.errors[0] ?? document.warnings[0]
  if (error) throw new ValidationError('/', text.invalidYaml(error.linePos?.[0].line))
  visit(document, (_, node, path) => {
    if (!node || typeof node !== 'object') return
    if (path.length > 40 || isAlias(node) || ('tag' in node && node.tag) || ('anchor' in node && node.anchor))
      throw new ValidationError('/', text.yamlNodes)
    if (isMap(node)) {
      for (const { key } of node.items) {
        if (!isScalar(key) || typeof key.value !== 'string' || key.value === '<<')
          throw new ValidationError('/', text.yamlKey)
        if (reserved.has(key.value)) throw new ValidationError('/', text.reservedKey)
      }
    }
    if (isScalar(node) && typeof node.value === 'number' && !Number.isFinite(node.value))
      throw new ValidationError('/', text.finiteNumber)
  })
  const value: unknown = document.toJS({ maxAliasCount: 0 })
  if (kind === 'site') validateSite(value)
  if (kind === 'profile') validateImportProfile(value)
  if (kind === 'article') validateArticleMeta(value)
  return document
}

const treeKeys = new Set(['people', 'sources', 'stories', 'site', 'imports', 'siteYaml', 'importYaml'])

export function validateTree(value: unknown): asserts value is Tree {
  allowPlainData(value)
  if (!record(value)) throw new ValidationError('/')
  for (const key of Object.keys(value)) {
    if (!treeKeys.has(key)) throw new ValidationError('/' + key)
  }
  for (const [key, check] of Object.entries({
    people: array(person),
    sources: array(source),
    stories: array(story),
    imports: optional(array((value) => baseline(value) || importHistory(value))),
    siteYaml: optional(string),
    importYaml: optional(string),
  })) {
    if (!check(value[key])) throw new ValidationError('/' + key)
  }
  const tree = value as unknown as Tree
  schemaCheck(tree.site, 'site')
  checkReferences(tree.site, tree)
  if (ancestryCycle(tree.people)) throw new ValidationError('/people', text.ancestryCycle)
  if (tree.siteYaml !== undefined) {
    const parsedSite = readConfiguration(tree.siteYaml, 'site').toJS()
    if (!canonicalEqual(tree.site, parsedSite)) throw new ValidationError('/siteYaml')
  }
  if (tree.importYaml !== undefined) readConfiguration(tree.importYaml, 'profile')
}
