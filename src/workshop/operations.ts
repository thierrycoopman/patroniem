import {
  all,
  content,
  field,
  first,
  index,
  isPointer,
  visit,
  write,
  type Dataset,
  type Field,
} from './codec.ts'

export function label(person: Field, tree: Dataset) {
  return content(first(person, 'NAME'), tree.version).replaceAll('/', '').trim() || 'Onbekende naam'
}

export function evidence(person: Field, tree: Dataset) {
  const birth = first(person, 'BIRT')
  return [content(first(birth, 'DATE'), tree.version), content(first(birth, 'PLAC'), tree.version)]
    .filter(Boolean)
    .join(' · ')
}

export function normalized(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

function identityHints(person: Field, tree: Dataset) {
  const name = normalized(label(person, tree))
  const birth = normalized(content(first(first(person, 'BIRT'), 'DATE'), tree.version))
  const uid = first(person, 'UID')?.value
  const hints: string[] = []
  if (uid) hints.push('uid:' + uid)
  if (birth && name !== 'onbekende naam') hints.push(name + ':' + birth)
  return hints
}

export function candidates(left: Dataset, right = left) {
  const buckets = new Map<string, Field[]>()
  const matches: { left: Field; right: Field; reason: string }[] = []
  let truncated = false
  function add(record: Field) {
    for (const key of identityHints(record, left)) {
      const bucket = buckets.get(key) ?? []
      if (bucket.length < 20) bucket.push(record)
      else truncated = true
      buckets.set(key, bucket)
    }
  }
  if (right !== left) left.people.forEach(add)
  for (const person of right.people) {
    const seen = new Set<Field>()
    for (const key of identityHints(person, right)) {
      for (const candidate of buckets.get(key) ?? []) {
        if (seen.has(candidate)) continue
        seen.add(candidate)
        matches.push({
          left: candidate,
          right: person,
          reason: key.startsWith('uid:') ? 'Zelfde unieke code' : 'Zelfde naam en geboortedatum',
        })
        if (matches.length >= 500) return { matches, truncated: true }
      }
    }
    if (right === left) add(person)
  }
  return { matches, truncated }
}

function ensureReadable(tree: Dataset) {
  if (tree.blocked) throw new Error('Herstel de blokkerende meldingen in het origineel en open het opnieuw.')
}

function remap(item: Field, map: Map<string, string>): Field {
  const id = map.get(item.id) ?? item.id
  const value = map.get(item.value) ?? item.value
  const children = item.children.map((child) => remap(child, map))
  return { ...item, id, value, children }
}

export function combine(left: Dataset, right: Dataset) {
  ensureReadable(left)
  ensureReadable(right)
  if (left.version !== right.version)
    throw new Error('Zet beide bestanden eerst om naar dezelfde GEDCOM-versie.')
  if ([left, right].some((tree) => first(tree.records[0], 'SCHMA')))
    throw new Error('Archieven met een eigen tagwoordenboek vereisen een handmatige vergelijking.')
  for (const tree of [left, right]) {
    visit(tree.records, (item) => {
      if (isPointer(item.value) && !tree.byId.has(item.value))
        throw new Error('Controleer eerst de ontbrekende verwijzingen om verkeerde koppelingen te voorkomen.')
    })
  }
  const names = new Map<string, string>()
  let number = 1
  for (const id of right.byId.keys()) {
    let candidate = '@P' + number++ + '@'
    while (left.byId.has(candidate)) candidate = '@P' + number++ + '@'
    names.set(id, candidate)
  }
  const additions = right.records.slice(1, -1).map((record) => remap(record, names))
  return index([...left.records.slice(0, -1), ...additions, field('TRLR')])
}

export type Direction = 'ancestors' | 'descendants' | 'connected'

function members(family: Field) {
  const parents: string[] = []
  const children: string[] = []
  for (const item of family.children) {
    if (item.tag === 'HUSB' || item.tag === 'WIFE') parents.push(item.value)
    if (item.tag === 'CHIL') children.push(item.value)
  }
  return { parents, children }
}

export function branch(tree: Dataset, start: string, direction: Direction, depth: number, partners = false) {
  const families = new Map<string, Field[]>()
  if (!start || tree.byId.get(start)?.tag !== 'INDI')
    throw new Error('Kies een persoon met een geldig nummer.')
  for (const family of tree.families) {
    const group = members(family)
    for (const id of [...group.parents, ...group.children]) {
      const list = families.get(id) ?? []
      list.push(family)
      families.set(id, list)
    }
  }
  const selected = new Set([start])
  const partnersOnly = new Set<string>()
  const pending = [{ id: start, distance: 0 }]
  for (let cursor = 0; cursor < pending.length; cursor++) {
    const { id, distance } = pending[cursor]
    for (const family of families.get(id) ?? []) {
      const group = members(family)
      if (partners && group.parents.includes(id)) {
        for (const other of group.parents) {
          if (tree.byId.get(other)?.tag === 'INDI') partnersOnly.add(other)
        }
      }
      if (distance >= depth) continue
      const linked: string[] = []
      if (direction === 'connected') linked.push(...group.parents, ...group.children)
      if (direction === 'ancestors' && group.children.includes(id)) linked.push(...group.parents)
      if (direction === 'descendants' && group.parents.includes(id)) linked.push(...group.children)
      for (const other of linked) {
        if (selected.has(other) || tree.byId.get(other)?.tag !== 'INDI') continue
        selected.add(other)
        pending.push({ id: other, distance: distance + 1 })
      }
    }
  }
  return new Set([...selected, ...partnersOnly])
}

export function extract(tree: Dataset, selected: Set<string>) {
  ensureReadable(tree)
  if (!selected.size) throw new Error('Deze tak bevat geen personen.')
  const retained = new Set<Field>([tree.records[0], tree.records.at(-1)!])
  for (const person of tree.people) if (selected.has(person.id)) retained.add(person)
  for (const family of tree.families) {
    const group = members(family)
    const remaining = [...group.parents, ...group.children].filter((id) => selected.has(id))
    if (remaining.length >= 2) retained.add(family)
  }
  // Following citations recursively must never pull in a different branch.
  for (const record of retained) {
    visit([record], (item) => {
      const target = tree.byId.get(item.value)
      if (target && target.tag !== 'INDI' && target.tag !== 'FAM') retained.add(target)
    })
  }
  function keep(item: Field): Field[] {
    const target = tree.byId.get(item.value)
    if (isPointer(item.value) && (!target || !retained.has(target))) return []
    if (!item.children.length) return [item]
    return [{ ...item, children: item.children.flatMap(keep) }]
  }
  return index(tree.records.filter((record) => retained.has(record)).flatMap(keep))
}

function hasAncestor(tree: Dataset, from: string, to: string) {
  return branch(tree, from, 'ancestors', Infinity).has(to)
}

export function mergePeople(tree: Dataset, keepId: string, otherId: string) {
  ensureReadable(tree)
  const keep = tree.byId.get(keepId)
  const other = tree.byId.get(otherId)
  if (!keep || !other || keep.tag !== 'INDI' || other.tag !== 'INDI' || keep === other)
    throw new Error('Kies twee verschillende personen.')
  if (hasAncestor(tree, keepId, otherId) || hasAncestor(tree, otherId, keepId))
    throw new Error('Deze personen zijn voorouder en nakomeling van elkaar.')
  for (const family of tree.families) {
    const { parents } = members(family)
    if (parents.includes(keepId) && parents.includes(otherId)) throw new Error('Deze personen zijn partners.')
  }
  const map = new Map([[otherId, keepId]])
  const records = tree.records
    .filter((record) => record !== other)
    .map((record) => {
      if (record === keep) {
        const existing = new Set(keep.children.map((item) => write([item])))
        const additions = other.children.filter((item) => !existing.has(write([item])))
        return remap({ ...record, children: [...keep.children, ...additions] }, map)
      }
      const result = remap(record, map)
      if (record.tag === 'FAM') {
        const linked = new Set<string>()
        result.children = result.children.filter((item) => {
          if (item.tag !== 'CHIL' || item.value !== keepId) return true
          const key = write([item])
          if (linked.has(key)) return false
          linked.add(key)
          return true
        })
      }
      return result
    })
  return index(records)
}

export function splitPerson(tree: Dataset, id: string, name: string, indexes: Set<number>) {
  ensureReadable(tree)
  const original = tree.byId.get(id)
  if (!original || original.tag !== 'INDI') throw new Error('Kies de persoon die u wilt opsplitsen.')
  if (!name.trim() || /[\r\n@]/.test(name)) throw new Error('Vul een geldige tweede naam in.')
  if (
    !indexes.size ||
    [...indexes].some(
      (index) =>
        !Number.isInteger(index) ||
        !original.children[index] ||
        original.children[index] === first(original, 'NAME'),
    )
  )
    throw new Error('Selecteer geldige velden. De eerste naam hoort bij de oorspronkelijke persoon.')
  let number = tree.people.length + 1
  while (tree.byId.has('@I' + number + '@')) number++
  const secondId = '@I' + number + '@'
  const originalFacts: Field[] = []
  const newFacts: Field[] = [field('NAME', name.trim())]
  const moveFamily = new Set<string>()
  original.children.forEach((item, i) => {
    const shared = ['RESN', '_LIVING', '_LIV', '_PRIVATE'].includes(item.tag)
    if (!indexes.has(i) || shared) originalFacts.push(item)
    if (indexes.has(i) || shared) {
      newFacts.push(item)
      if (['FAMS', 'FAMC'].includes(item.tag)) moveFamily.add(item.value)
    }
  })
  const second = field('INDI', '', newFacts, secondId)
  const records: Field[] = []
  for (const record of tree.records) {
    if (record === original) {
      records.push({ ...original, children: originalFacts }, second)
    } else if (record.tag === 'FAM' && moveFamily.has(record.id)) {
      const children = record.children.map((item) => {
        if (['HUSB', 'WIFE', 'CHIL'].includes(item.tag) && item.value === id)
          return { ...item, value: secondId }
        return item
      })
      records.push({ ...record, children })
    } else records.push(record)
  }
  return index(records)
}

export function repair(tree: Dataset) {
  if (!tree.canRepair) ensureReadable(tree)
  const records = [...tree.records]
  if (records.at(-1)?.tag !== 'TRLR') records.push(field('TRLR'))
  const additions = new Map<Field, Field[]>()
  for (const family of tree.families) {
    if (!family.id) continue
    for (const item of family.children) {
      if (!['HUSB', 'WIFE', 'CHIL'].includes(item.tag)) continue
      const person = tree.byId.get(item.value)
      if (!person || person.tag !== 'INDI') continue
      const tag = item.tag === 'CHIL' ? 'FAMC' : 'FAMS'
      const pending = additions.get(person) ?? []
      if ([...all(person, tag), ...pending].some((link) => link.value === family.id && link.tag === tag))
        continue
      pending.push(field(tag, family.id))
      additions.set(person, pending)
    }
  }
  return index(
    records.map((record) =>
      additions.has(record)
        ? { ...record, children: [...record.children, ...additions.get(record)!] }
        : record,
    ),
  )
}
