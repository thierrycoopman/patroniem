import { ArrowDown, ArrowUp } from 'lucide-react'
import * as t from '../locales/index.ts'

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = items.slice()
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

export function ReorderControls({
  index,
  length,
  name,
  onMove,
  disabled = false,
}: {
  index: number
  length: number
  name: string
  onMove: (from: number, to: number) => void
  disabled?: boolean
}) {
  return (
    <>
      <button
        type="button"
        className="ad-link"
        disabled={disabled || index === 0}
        aria-label={t.adminSite.order.moveUp(name)}
        onClick={() => onMove(index, index - 1)}
      >
        <ArrowUp size={18} /> {t.adminSite.order.up}
      </button>
      <button
        type="button"
        className="ad-link"
        disabled={disabled || index >= length - 1}
        aria-label={t.adminSite.order.moveDown(name)}
        onClick={() => onMove(index, index + 1)}
      >
        <ArrowDown size={18} /> {t.adminSite.order.down}
      </button>
    </>
  )
}
