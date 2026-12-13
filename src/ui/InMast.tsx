import { useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { MastContext, type MastSlots } from './mastContext'

/** Renders its children in the site header, so a screen has one header instead of two. */
export function InMast({ slot, children }: { slot: keyof MastSlots; children: ReactNode }) {
  const node = useContext(MastContext)[slot]
  return node ? createPortal(children, node) : null
}
