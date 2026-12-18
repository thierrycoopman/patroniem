import { all, first, type Dataset, type Field } from './codec.ts'
import { isRestrictionField } from './privacy.ts'

export const defaults = { years: 110, lead: 60 }
export type Thresholds = typeof defaults
export const groups = ['lead', 'birth', 'parents', 'burial', 'dated', 'marked', 'unknown'] as const
export type Group = (typeof groups)[number]
export type Finding = { id: string; group: Group; evidence: string[] }

const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')

// Use the last possible day for partial dates. Qualified dates cannot establish a threshold.
function parseDate(value: string) {
  const match = /^(?:(?:(\d{1,2}) )?([A-Z]{3}) )?([1-9]\d{3})$/.exec(value)
  if (!match) return
  const year = Number(match[3])
  const month = match[2] ? months.indexOf(match[2]) : -1
  if (match[2] && month < 0) return
  const lastMonth = month >= 0 ? month : 11
  const end = new Date(Date.UTC(year, lastMonth + 1, 0)).getUTCDate()
  const day = match[1] ? Number(match[1]) : -1
  if (day !== -1 && (day <= 0 || day > end)) return
  const precision: 'year' | 'month' | 'day' = day !== -1 ? 'day' : month >= 0 ? 'month' : 'year'
  const monthNum = lastMonth + 1
  return {
    year,
    month: monthNum,
    day: day !== -1 ? day : end,
    end: year * 10000 + monthNum * 100 + (day !== -1 ? day : end),
    precision,
  }
}

function dateEnd(value: string) {
  return parseDate(value)?.end
}

function birthDate(person: Field) {
  return date(person, 'BIRT') || date(person, 'CHR') || date(person, 'BAPM')
}

function impossibleOrder(
  birth: NonNullable<ReturnType<typeof parseDate>>,
  death: NonNullable<ReturnType<typeof parseDate>>,
) {
  if (birth.year > death.year) return true
  if (birth.year < death.year) return false
  if (birth.precision === 'year' || death.precision === 'year') return false
  if (birth.month > death.month) return true
  if (birth.month < death.month) return false
  return birth.precision === 'day' && death.precision === 'day' && birth.day > death.day
}

function hidden(field: Field): boolean {
  return field.children.some((child) => isRestrictionField(child) || hidden(child))
}

function date(person: Field, event: string) {
  return first(first(person, event), 'DATE')?.value.trim() ?? ''
}

export function validThresholds({ years, lead }: Thresholds) {
  return (
    Number.isInteger(years) &&
    Number.isInteger(lead) &&
    years >= 100 &&
    years <= 150 &&
    lead >= 1 &&
    lead < years
  )
}

/** Reads the file only. Never feed these suggestions into the publication projection. */
export function deathReview(tree: Dataset, rules: Thresholds, today: Date): Finding[] {
  const { years, lead } = rules
  if (tree.blocked || !validThresholds(rules)) return []
  const cutoff = (ago: number) =>
    (today.getUTCFullYear() - ago) * 10000 + (today.getUTCMonth() + 1) * 100 + today.getUTCDate()
  const excluded = new Set<string>()
  const parents = new Map<string, { family: string; adults: string[] }>()
  for (const family of tree.families) {
    const adults = family.children.filter((c) => c.tag === 'WIFE' || c.tag === 'HUSB').map((c) => c.value)
    const children = all(family, 'CHIL')
    if (hidden(family)) {
      for (const id of [...adults, ...children.map((c) => c.value)]) excluded.add(id)
      continue
    }
    for (const child of children) {
      // Do not combine adults from different households or adoptive relationships.
      const link = child.children.some((c) => ['_FREL', '_MREL', '_FATH', '_MOTH'].includes(c.tag))
      const pair = !link && adults.length === 2 && adults[0] !== adults[1] && !parents.has(child.value)
      parents.set(child.value, { family: family.id, adults: pair ? adults : [] })
    }
  }
  const deaths = new Map<string, number>()
  for (const person of tree.people) {
    if (
      !person.id ||
      hidden(person) ||
      ['DEAT', 'BIRT', 'CHR', 'BAPM', 'BURI'].some(
        (tag) => all(person, tag).length > 1 || all(person, tag).some((item) => all(item, 'DATE').length > 1),
      ) ||
      first(person, 'DEAT')?.value.trim().toUpperCase() === 'N'
    )
      excluded.add(person.id)
    if (excluded.has(person.id)) continue
    const birth = parseDate(birthDate(person)),
      death = parseDate(date(person, 'DEAT'))
    if (
      (birth && birth.end > cutoff(0)) ||
      (death && (death.end > cutoff(0) || (birth && impossibleOrder(birth, death))))
    ) {
      excluded.add(person.id)
      continue
    }
    if (death) deaths.set(person.id, death.end)
  }
  const findings: Finding[] = []
  for (const person of tree.people) {
    if (excluded.has(person.id)) continue
    const id = person.id.slice(1, -1)
    const add = (group: Group, ...evidence: string[]) => findings.push({ id, group, evidence })
    const birth = date(person, 'BIRT'),
      baptism = date(person, 'CHR') || date(person, 'BAPM'),
      death = date(person, 'DEAT'),
      burial = date(person, 'BURI')
    const born = dateEnd(birth),
      effectiveBorn = dateEnd(birth || baptism),
      buried = dateEnd(burial)
    const household = parents.get(person.id)
    const pair = household?.adults
    const links = all(person, 'FAMC')
    const pedigree = first(links[0], 'PEDI')?.value.toUpperCase()
    const direct =
      pair?.length === 2 &&
      !pair.includes(person.id) &&
      links.length === 1 &&
      (!pedigree || pedigree === 'BIRTH') &&
      links[0].value === household?.family
    if (deaths.has(person.id)) add('dated', death)
    else if (!death && first(person, 'DEAT')?.value === 'Y') add('marked')
    else if (death) add('unknown')
    else if (burial) {
      if (buried && buried <= cutoff(0) && (!effectiveBorn || effectiveBorn <= buried)) add('burial', burial)
      else add('unknown')
    } else if (born && born < cutoff(years)) add('birth', birth)
    else if (
      !birth &&
      !baptism &&
      direct &&
      pair.every((key) => (deaths.get(key) ?? Infinity) <= cutoff(lead))
    ) {
      add(
        pair.every((key) => deaths.get(key)! < cutoff(years)) ? 'parents' : 'lead',
        ...pair.map((key) => date(tree.byId.get(key)!, 'DEAT')),
      )
    } else add('unknown')
  }
  return findings
}
