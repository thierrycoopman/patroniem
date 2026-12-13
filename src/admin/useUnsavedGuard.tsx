import { useCallback, useRef } from 'react'
import { useBeforeUnload, useBlocker } from 'react-router'
import { adminText } from '../locales/nl/admin'
import { ConfirmDialog } from './ConfirmDialog'

export function useUnsavedGuard(dirty: boolean, onDiscard?: () => void) {
  const allow = useRef(false)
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
      !allow.current &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
  )
  function leave(action: () => void) {
    allow.current = true
    try {
      action()
    } finally {
      allow.current = false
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
