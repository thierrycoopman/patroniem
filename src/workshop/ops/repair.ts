import { field, first, index, restricted, type Dataset, type Field } from '../codec.ts'
import { isPrivacyTag } from '../privacy.ts'
import { ensureReadable, familyLinks } from './common.ts'

export function repair(tree: Dataset) {
  if (!tree.canRepair) ensureReadable(tree)
  const records = [...tree.records]
  if (records.at(-1)?.tag !== 'TRLR') records.push(field('TRLR'))
  const additions = new Map<Field, Field[]>()
  function children(record: Field) {
    return [...record.children, ...(additions.get(record) ?? [])]
  }
  function add(record: Field, tag: string, value: string, from: Field, origin: Field) {
    const copied = from.children.filter((child) => isPrivacyTag(child.tag))
    const privacy = restricted(origin) && !restricted(from) ? [...copied, field('_PRIVATE', 'Y')] : copied
    const pending = additions.get(record) ?? []
    pending.push(field(tag, value, structuredClone(privacy)))
    additions.set(record, pending)
  }
  for (const family of tree.families) {
    if (!family.id) continue
    for (const item of family.children) {
      if (!['CHIL', 'HUSB', 'WIFE'].includes(item.tag)) continue
      const person = tree.byId.get(item.value)
      if (!person || person.tag !== 'INDI') continue
      const tag = item.tag === 'CHIL' ? 'FAMC' : 'FAMS'
      if (!children(person).some((link) => link.value === family.id && link.tag === tag))
        add(person, tag, family.id, item, family)
    }
  }
  for (const person of tree.people) {
    if (!person.id) continue
    for (const link of person.children) {
      if (!familyLinks.includes(link.tag)) continue
      const family = tree.byId.get(link.value)
      if (family?.tag !== 'FAM') continue
      if (link.tag === 'FAMC') {
        if (!children(family).some((item) => item.tag === 'CHIL' && item.value === person.id))
          add(family, 'CHIL', person.id, link, person)
        continue
      }
      const spouses = children(family).filter(({ tag }) => tag === 'HUSB' || tag === 'WIFE')
      if (spouses.some((item) => item.value === person.id)) continue
      const sex = first(person, 'SEX')?.value.toUpperCase()
      const preferred = sex === 'M' ? 'HUSB' : sex === 'F' ? 'WIFE' : ''
      const available = ['HUSB', 'WIFE'].filter((tag) => !spouses.some((item) => item.tag === tag))
      // If the evidence does not indicate a slot, leave the original warning for manual review.
      const role = available.length === 1 ? available[0] : available.find((tag) => tag === preferred)
      if (role) add(family, role, person.id, link, person)
    }
  }
  return index(
    records.map((record) => (additions.has(record) ? { ...record, children: children(record) } : record)),
  )
}
