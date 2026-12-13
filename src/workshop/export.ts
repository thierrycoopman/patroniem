import { content, field, first, isPointer, write, type Dataset, type Field } from './codec.ts'

/** Write a working copy. Original bytes remain available separately for exact replay. */
export function convert(tree: Dataset, target = tree.version) {
  if (tree.blocked) throw new Error('Controleer de blokkerende meldingen voor u een kopie maakt.')
  const source7 = tree.version.startsWith('7')
  const target7 = target.startsWith('7')
  const changes = source7 !== target7
  const warnings = new Map<string, number>()
  const alert = (tag: string) => warnings.set(tag, (warnings.get(tag) ?? 0) + 1)
  if (target === '5.5') target = '5.5.1'

  function transform(item: Field, depth: number): Field {
    let tag = item.tag
    const pointer = isPointer(item.value)
    const hasText =
      !pointer && (item.value || item.children.some((child) => ['CONT', 'CONC'].includes(child.tag)))
    const children: Field[] = []
    let value = item.value
    if (changes) {
      if (target7 && tag === 'NOTE' && (depth === 0 || pointer)) tag = 'SNOTE'
      if (!target7 && tag === 'SNOTE') tag = 'NOTE'
      if (
        tag.startsWith('_') ||
        [
          'OBJE',
          'RESN',
          'DATE',
          'ASSO',
          'ALIA',
          'LANG',
          'ROLE',
          'FORM',
          'RFN',
          'RIN',
          'EXID',
          'UID',
          'NO',
          'PHRASE',
          'SCHMA',
        ].includes(tag)
      )
        alert(tag)
      if (item.value === '@VOID@') alert('@VOID@')
    }
    if (hasText && changes) {
      const parts = content(item, tree.version).split('\n')
      parts.forEach((part, i) => {
        let wire = target7 ? part.replace(/^@/, '@@') : part.replaceAll('@', '@@')
        if (tag === 'DATE' && /^@#D\w+@ /.test(part)) wire = part
        const units = Array.from(wire)
        let offset = 0
        do {
          let end = target7 ? units.length : Math.min(units.length, offset + 220)
          if (end < units.length && units[end - 1] === '@' && units[end] === '@') end--
          const fragment = units.slice(offset, end).join('')
          if (offset > 0) {
            children.push(field('CONC', fragment))
            alert('CONC')
          } else if (i > 0) children.push(field('CONT', fragment))
          else value = fragment
          offset = end
        } while (offset < units.length)
      })
    }
    for (const child of item.children) {
      if (hasText && changes && ['CONC', 'CONT'].includes(child.tag)) continue
      children.push(transform(child, depth + 1))
    }
    return { ...item, value, tag, children }
  }

  const original = tree.records[0]
  if (tree.version === target) {
    const children = original.children.map((item) =>
      item.tag === 'CHAR' ? { ...item, value: 'UTF-8' } : item,
    )
    if (!target7 && !first(original, 'CHAR')) children.push(field('CHAR', 'UTF-8'))
    return { text: write([{ ...original, children }, ...tree.records.slice(1)]), warnings }
  }
  const records = tree.records.slice(1).map((record) => transform(record, 0))
  const header = original.children
    .filter((item) => !['CHAR', 'GEDC'].includes(item.tag))
    .map((child) => transform(child, 1))
  const gedcom = [field('VERS', target)]
  if (!target7) {
    if (!first(original, 'SOUR')) header.unshift(field('SOUR', 'Patroniem'))
    if (!first(original, 'SUBM')) {
      let id = '@U1@'
      let number = 1
      while (tree.byId.has(id)) id = '@U' + ++number + '@'
      header.push(field('SUBM', id))
      records.unshift(field('SUBM', '', [field('NAME', 'Onbekend')], id))
      alert('SUBM')
    }
    gedcom.push(field('FORM', 'LINEAGE-LINKED'))
  }
  const declaration = field('GEDC', '', gedcom)
  if (target7) header.unshift(declaration)
  else header.push(declaration, field('CHAR', 'UTF-8'))
  return { text: write([field('HEAD', '', header), ...records]), warnings }
}
