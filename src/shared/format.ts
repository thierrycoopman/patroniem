const numberFormatter = new Intl.NumberFormat('nl-BE')

export const formatNumber = (value: number) => numberFormatter.format(value)
export const plural = (count: number, single: string, multiple: string) => (count === 1 ? single : multiple)
export const simplify = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('nl').trim()

/** Validate a Gregorian full date without normalizing out-of-range values. */
export function isCalendarDate(value: string) {
  if (value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const date = new Date(value + 'T00:00:00.000Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
