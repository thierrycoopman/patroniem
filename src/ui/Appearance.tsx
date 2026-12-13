import * as Dialog from '@radix-ui/react-dialog'
import { ALargeSmall, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { t } from '../locale/index.ts'

export function Appearance({ onTheme }: { onTheme: (value: string) => void }) {
  const [size, setSize] = useState(localStorage.getItem('lettergrootte') || '17')
  const [theme, setTheme] = useState(localStorage.getItem('thema') || '')
  useEffect(() => {
    document.documentElement.style.fontSize = size + 'px'
    localStorage.setItem('lettergrootte', size)
    localStorage.setItem('thema', theme)
    onTheme(theme)
  }, [size, theme, onTheme])
  return (
    <Dialog.Root>
      <Dialog.Trigger
        className="btn appearance"
        title={t.site.appearance.tooltip}
        aria-label={t.site.appearance.title}
      >
        <ALargeSmall size={22} />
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
            {[
              ['17', t.site.appearance.sizeNormal],
              ['20', t.site.appearance.sizeLarge],
              ['23', t.site.appearance.sizeExtraLarge],
            ].map(([value, label]) => (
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
            <legend>{t.site.appearance.theme}</legend>
            {[
              ['', t.site.appearance.themeDefault],
              ['linde', t.site.appearance.themeLinde],
              ['inkt', t.site.appearance.themeInkt],
            ].map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={value === theme}
                  onChange={() => setTheme(value)}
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
