import { Printer } from 'lucide-react'
import * as t from '../locales/index.ts'

export function PrintButton({
  label = t.common.print,
  className = 'link',
  iconSize = 17,
}: {
  label?: string
  className?: string
  iconSize?: number
}) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      <Printer size={iconSize} aria-hidden />
      {label}
    </button>
  )
}
