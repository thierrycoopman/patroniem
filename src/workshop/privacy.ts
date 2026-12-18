import type { Field } from './codec.ts'

export const PRIVACY_TAGS = new Set(['RESN', '_RESN', '_LIVING', '_LIV', '_PRIVATE', '_PRIV'])
const FLAG_PRIVACY_TAGS = new Set(['_LIVING', '_LIV', '_PRIVATE', '_PRIV'])

export function isPrivacyTag(tag: string): boolean {
  return PRIVACY_TAGS.has(tag)
}

export function isRestrictionField(field: Field): boolean {
  return (
    field.tag === 'RESN' ||
    field.tag === '_RESN' ||
    (FLAG_PRIVACY_TAGS.has(field.tag) && field.value.trim().toUpperCase() !== 'N')
  )
}

/** A restriction applies to its record or field and every descendant of that field. */
export function restricted(record: Field | undefined): boolean {
  return !!record?.children.some(isRestrictionField)
}

const RESN_PRIORITY = ['CONFIDENTIAL', 'PRIVACY', 'LOCKED']

export function normalizeRestrictionValue(tokens: Iterable<string>, modern: boolean) {
  const unique = [...new Set([...tokens].map((token) => token.trim().toUpperCase()).filter(Boolean))]
  if (modern) return { value: unique.join(', '), remainder: [] as string[] }
  const strongest = RESN_PRIORITY.find((token) => unique.includes(token)) ?? unique[0]
  const value = strongest?.toLowerCase() ?? ''
  return {
    value,
    remainder: unique.filter((token) => token !== strongest && token.toLowerCase() !== value),
  }
}
