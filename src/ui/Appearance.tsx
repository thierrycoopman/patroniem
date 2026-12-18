import * as Dialog from '@radix-ui/react-dialog'
import * as t from '../locales/index.ts'
import { ALargeSmall, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  persistPreferences,
  readSizePreference,
  sizeValues,
  themeValues,
  type PreferredTheme,
  type TextSize,
} from './preferences'

const sizeLabels: Record<TextSize, string> = {
  normal: t.site.appearance.sizeNormal,
  large: t.site.appearance.sizeLarge,
  'extra-large': t.site.appearance.sizeExtraLarge,
}

const themeLabels: Record<PreferredTheme, string> = {
  '': t.site.appearance.themeDefault,
  linde: t.site.appearance.themeLinde,
  inkt: t.site.appearance.themeInkt,
}

const sizes = sizeValues.map((value) => [value, sizeLabels[value]] as const)
const themes = themeValues.map((value) => [value, themeLabels[value]] as const)

export function Appearance({
  theme,
  onTheme,
  preview = false,
}: {
  theme: PreferredTheme
  onTheme: (value: PreferredTheme) => void
  preview?: boolean
}) {
  const [size, setSize] = useState(readSizePreference)
  const mounted = useRef(false)

  useEffect(() => {
    document.documentElement.dataset.textSize = size
    if (!mounted.current) {
      mounted.current = true
      return
    }
    persistPreferences(theme, size)
  }, [size, theme])

  return (
    <Dialog.Root>
      <Dialog.Trigger
        className="mast-tool appearance"
        title={t.site.appearance.tooltip}
        aria-label={t.site.appearance.title}
      >
        <ALargeSmall size={22} strokeWidth={1.8} />
        <span>{t.site.appearance.title}</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content className="preferences card">
          <div className="section-title">
            <Dialog.Title>{t.site.appearance.title}</Dialog.Title>
            <Dialog.Close className="btn" aria-label={t.site.appearance.close}>
              <X size={20} />
            </Dialog.Close>
          </div>
          <Dialog.Description>{t.site.appearance.description}</Dialog.Description>
          <fieldset>
            <legend>{t.site.appearance.size}</legend>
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
          <fieldset disabled={preview}>
            <legend>{t.site.appearance.theme}</legend>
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
          <Dialog.Close className="btn primary">{t.site.appearance.done}</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
