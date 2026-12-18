import type { ReactNode } from 'react'
import { adminText } from '../locales/nl/admin'
import { ConfirmAction as BaseConfirmAction, ConfirmDialog as BaseConfirmDialog } from '../ui/ConfirmDialog'

interface Confirmation {
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
}

export function ConfirmDialog({
  open,
  onCancel,
  confirmLabel = adminText.confirm,
  cancelLabel = adminText.cancel,
  ...confirmation
}: Confirmation & {
  open: boolean
  onCancel: () => void
}) {
  return (
    <BaseConfirmDialog
      open={open}
      onCancel={onCancel}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      {...confirmation}
    />
  )
}

export function ConfirmAction({
  confirmLabel = adminText.confirm,
  cancelLabel = adminText.cancel,
  ...confirmation
}: Confirmation & { children: ReactNode; disabled?: boolean; label?: string; className?: string }) {
  return <BaseConfirmAction confirmLabel={confirmLabel} cancelLabel={cancelLabel} {...confirmation} />
}
