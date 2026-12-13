import { createContext } from 'react'

/** Places in the site header that a signed-in screen may fill with its own controls. */
export type MastSlots = { lead: HTMLElement | null; trail: HTMLElement | null }

export const MastContext = createContext<MastSlots>({ lead: null, trail: null })
