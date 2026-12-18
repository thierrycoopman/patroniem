import { useEffect, useState } from 'react'
import { editorText as text } from '../locales/nl/admin'
import type { Source, Story } from '../model'

export function useDraftRecovery<T extends Source | Story>({
  storageKey,
  kind,
  currentId,
  withdrawn,
  record,
  dirty,
  onRecover,
  onError,
  onStatus,
}: {
  storageKey: string
  kind: 'stories' | 'sources'
  currentId: string
  withdrawn?: boolean
  record: T
  dirty: boolean
  onRecover: (value: T) => void
  onError: (message: string) => void
  onStatus: (message: string) => void
}) {
  const [recovery, setRecovery] = useState(() => {
    try {
      return sessionStorage.getItem(storageKey)
    } catch {
      return null
    }
  })

  useEffect(() => {
    if (!dirty || recovery) return
    let active = true
    queueMicrotask(() => {
      if (!active) return
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ ...record, approved: false }))
        onStatus(text.savedOffline)
      } catch {
        onStatus(text.autosaveFailed)
      }
    })
    return () => {
      active = false
    }
  }, [record, dirty, recovery, storageKey, onStatus])

  function clearDraft() {
    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      // Saving the draft remains possible when session storage is disabled.
    }
  }

  function recover() {
    try {
      const value = JSON.parse(recovery ?? '')
      const isStr = (v: unknown) => v === undefined || typeof v === 'string'
      const isStrArray = (v: unknown) =>
        v === undefined || (Array.isArray(v) && v.every((item) => typeof item === 'string'))
      const validFiles =
        value?.files === undefined ||
        (Array.isArray(value.files) &&
          value.files.every(
            (f: unknown) =>
              !!f &&
              typeof f === 'object' &&
              typeof (f as { view?: unknown }).view === 'string' &&
              typeof (f as { caption?: unknown }).caption === 'string' &&
              isStr((f as { original?: unknown }).original),
          ))
      const validPlacements =
        value?.placements === undefined ||
        (Array.isArray(value.placements) &&
          value.placements.every(
            (p: unknown) =>
              !!p &&
              typeof p === 'object' &&
              ((p as { type?: unknown }).type === 'story' || (p as { type?: unknown }).type === 'source') &&
              typeof (p as { ref?: unknown }).ref === 'string' &&
              typeof (p as { after?: unknown }).after === 'number',
          ))
      if (
        !value ||
        typeof value.title !== 'string' ||
        typeof value.text !== 'string' ||
        !isStr(value.image) ||
        !isStr(value.date) ||
        !isStr(value.category) ||
        (value.format !== undefined && value.format !== 'plain' && value.format !== 'markdown') ||
        !isStrArray(value.branches) ||
        !isStrArray(value.relatedSources) ||
        !validFiles ||
        !validPlacements ||
        (kind === 'stories'
          ? !Array.isArray(value.people) || !value.people.every((item: unknown) => typeof item === 'string')
          : !Array.isArray(value.participants) ||
            !value.participants.every(
              (p: unknown) =>
                !!p &&
                typeof p === 'object' &&
                typeof (p as { personId?: unknown }).personId === 'string' &&
                typeof (p as { role?: unknown }).role === 'string',
            ))
      )
        throw Error(text.invalidRecovery)
      onRecover({ ...value, id: currentId, approved: false, withdrawn } as T)
      setRecovery(null)
    } catch {
      onError(text.invalidRecovery)
      clearDraft()
      setRecovery(null)
    }
  }

  function discard() {
    clearDraft()
    setRecovery(null)
  }

  return { recovery, clearDraft, recover, discard }
}
