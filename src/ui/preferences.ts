import type { Theme } from '../model'

export type TextSize = 'normal' | 'large' | 'extra-large'
export type PreferredTheme = Theme | ''

export const defaultTheme: Theme = 'linde'
export const sizeValues: readonly TextSize[] = ['normal', 'large', 'extra-large']
export const themeValues: readonly PreferredTheme[] = ['', 'linde', 'inkt']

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

export function applyPreferences(theme: PreferredTheme, size?: TextSize) {
  document.documentElement.dataset.theme = theme || defaultTheme
  if (size) document.documentElement.dataset.textSize = size
}

export function persistPreferences(theme: PreferredTheme, size: TextSize) {
  try {
    localStorage.setItem('lettergrootte', size)
    localStorage.setItem('thema', theme)
  } catch {
    // Preferences still apply for the current page.
  }
}
