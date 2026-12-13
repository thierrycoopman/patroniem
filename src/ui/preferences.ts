import type { Theme } from '../model'

export type TextSize = 'normal' | 'large' | 'extra-large'
export type PreferredTheme = Theme | ''

export function readThemePreference(): PreferredTheme {
  try {
    const value = localStorage.getItem('thema')
    if (value === 'linde' || value === 'inkt') return value
  } catch {
    // A blocked browser preference store leaves the site setting in effect.
  }
  return ''
}

export function readSizePreference(): TextSize {
  try {
    const value = localStorage.getItem('lettergrootte')
    if (value === 'large' || value === '20') return 'large'
    if (value === 'extra-large' || value === '23') return 'extra-large'
  } catch {
    // Use the default size when browser preferences are unavailable.
  }
  return 'normal'
}
