import * as Dialog from '@radix-ui/react-dialog'
import { ALargeSmall, X } from 'lucide-react'
import { useEffect, useState } from 'react'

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
        title="Leesvoorkeuren: lettergrootte en vormgeving"
        aria-label="Leesvoorkeuren"
      >
        <ALargeSmall size={22} />
        <span>Leesvoorkeuren</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content className="preferences card">
          <div className="section-title">
            <Dialog.Title>Leesvoorkeuren</Dialog.Title>
            <Dialog.Close className="btn" aria-label="Sluiten">
              <X size={20} />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            Kies wat voor u het prettigst leest. Uw keuze geldt alleen op dit toestel.
          </Dialog.Description>
          <fieldset>
            <legend>Lettergrootte</legend>
            {[
              ['17', 'Gewoon'],
              ['20', 'Groot'],
              ['23', 'Extra groot'],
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
            <legend>Vormgeving</legend>
            {[
              ['', 'Standaard van deze website'],
              ['linde', 'Linde · warm en klassiek'],
              ['inkt', 'Inkt · helder en strak'],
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
          <Dialog.Close className="btn primary">Klaar</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
