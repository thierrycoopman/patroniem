import { useCallback, useEffect, useRef } from 'react'
import { useBeforeUnload, useBlocker, useLocation } from 'react-router'
import { adminText } from '../locales/nl/admin'
import { ConfirmDialog } from './ConfirmDialog'

export function useUnsavedGuard(dirty: boolean, onDiscard?: () => void) {
  const location = useLocation()
  const currentKey = location.pathname + location.search
  const allowedFrom = useRef<string | null>(null)
  useEffect(() => {
    if (!dirty || (allowedFrom.current !== null && allowedFrom.current !== currentKey)) {
      allowedFrom.current = null
    }
  }, [currentKey, dirty])
  useBeforeUnload(
    useCallback(
      (event) => {
        if (!dirty) return
        event.preventDefault()
        event.returnValue = ''
      },
      [dirty],
    ),
  )
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      allowedFrom.current !== currentLocation.pathname + currentLocation.search &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
  )
  function leave(action: () => void) {
    allowedFrom.current = currentKey
    try {
      action()
    } catch (error) {
      allowedFrom.current = null
      throw error
    }
  }
  return {
    leave,
    dialog: (
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title={adminText.pendingEdits}
        description={adminText.discardDescription}
        confirmLabel={adminText.discardEdits}
        cancelLabel={adminText.stay}
        onConfirm={() => {
          onDiscard?.()
          blocker.proceed?.()
        }}
        onCancel={() => blocker.reset?.()}
      />
    ),
  }
}
