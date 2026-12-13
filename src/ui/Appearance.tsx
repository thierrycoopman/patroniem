import * as Dialog from '@radix-ui/react-dialog'
import { ALargeSmall, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { visitor } from '../locales/nl/visitor'
import type { Theme } from '../model'

type Size = 'normal' | 'large' | 'extra-large'
type PreferredTheme = Theme | ''

export function readThemePreference(): PreferredTheme {
  try {
    const value = localStorage.getItem('thema')
    if (value === 'linde' || value === 'inkt') return value
  } catch {
    // A blocked browser preference store leaves the site setting in effect.
  }
  return ''
}

function readSizePreference(): Size {
  try {
    const value = localStorage.getItem('lettergrootte')
    if (value === 'large' || value === '20') return 'large'
    if (value === 'extra-large' || value === '23') return 'extra-large'
  } catch {
    // Use the default size when browser preferences are unavailable.
  }
  return 'normal'
}

const sizes: ReadonlyArray<[Size, string]> = [
  ['normal', visitor.normalSize],
  ['large', visitor.largeSize],
  ['extra-large', visitor.extraLargeSize],
]

const themes: ReadonlyArray<[PreferredTheme, string]> = [
  ['', visitor.defaultTheme],
  ['linde', visitor.lindeTheme],
  ['inkt', visitor.inktTheme],
]

export function Appearance({
  theme,
  onTheme,
}: {
  theme: PreferredTheme
  onTheme: (value: PreferredTheme) => void
}) {
  const [size, setSize] = useState(readSizePreference)

  useEffect(() => {
    document.documentElement.dataset.textSize = size
    try {
      localStorage.setItem('lettergrootte', size)
      localStorage.setItem('thema', theme)
    } catch {
      // Preferences still apply for the current page.
    }
  }, [size, theme])

  return (
    <Dialog.Root>
      <Dialog.Trigger className="btn appearance" title={visitor.appearance} aria-label={visitor.appearance}>
        <ALargeSmall size={22} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content className="preferences card">
          <div className="section-title">
            <Dialog.Title>{visitor.appearance}</Dialog.Title>
            <Dialog.Close className="btn" aria-label={visitor.close}>
              <X size={20} />
            </Dialog.Close>
          </div>
          <Dialog.Description>{visitor.appearanceHelp}</Dialog.Description>
          <fieldset>
            <legend>{visitor.fontSize}</legend>
            {sizes.map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="size"
                  value={value}
                  checked={value === size}
                  onChange={() => setSize(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>{visitor.theme}</legend>
            {themes.map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={value === theme}
                  onChange={() => onTheme(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <Dialog.Close className="btn primary">{visitor.done}</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
