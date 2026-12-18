import * as Dialog from '@radix-ui/react-dialog'
import { useState, type ReactNode } from 'react'
import { adminText } from '../locales/nl/admin'

interface Confirmation {
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
}

function ConfirmationContent({ title, description, confirmLabel, cancelLabel, onConfirm }: Confirmation) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="ad-dialog-overlay" />
      <Dialog.Content className="ad-dialog">
        <Dialog.Title>{title}</Dialog.Title>
        {description ? (
          <Dialog.Description asChild>
            <div className="ad-dialog-description">{description}</div>
          </Dialog.Description>
        ) : (
          <Dialog.Description className="sr-only">{title}</Dialog.Description>
        )}
        <div className="ad-actions">
          <Dialog.Close asChild>
            <button type="button" className="btn">
              {cancelLabel ?? adminText.cancel}
            </button>
          </Dialog.Close>
          <button type="button" className="btn primary" onClick={onConfirm}>
            {confirmLabel ?? adminText.confirm}
          </button>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  )
}

export function ConfirmDialog({
  open,
  onCancel,
  ...confirmation
}: Confirmation & {
  open: boolean
  onCancel: () => void
}) {
  // Closing a controlled dialog cancels only when Radix initiated the close.
  return (
    <Dialog.Root open={open} onOpenChange={(show) => !show && onCancel()}>
      <ConfirmationContent {...confirmation} />
    </Dialog.Root>
  )
}

export function ConfirmAction({
  children,
  disabled,
  label,
  className = 'btn',
  ...confirmation
}: Confirmation & { children: ReactNode; disabled?: boolean; label?: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className={className} disabled={disabled} aria-label={label}>
          {children}
        </button>
      </Dialog.Trigger>
      <ConfirmationContent
        {...confirmation}
        onConfirm={() => {
          setOpen(false)
          confirmation.onConfirm()
        }}
      />
    </Dialog.Root>
  )
}
