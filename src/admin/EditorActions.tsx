import { getPublic } from '../adminApi'
import { editorText as text } from '../locales/nl/admin'
import type { Tree } from '../model'
import { ConfirmAction } from './ConfirmDialog'
import { removeDraftRecord } from './editModel'
import type { Save } from './fields'

export interface EditorProps {
  tree: Tree
  save: Save
  busy: boolean
  cancel: () => void
}

export function Withdrawal({
  withdrawn,
  busy,
  onWithdraw,
}: {
  withdrawn?: boolean
  busy: boolean
  onWithdraw: () => Promise<void>
}) {
  if (withdrawn) return <p role="status">{text.withdrawn}</p>
  return (
    <ConfirmAction
      title={text.confirmWithdrawal}
      description={text.withdrawalDetails}
      confirmLabel={text.withdrawal}
      disabled={busy}
      onConfirm={() => void onWithdraw()}
    >
      {text.withdrawal}
    </ConfirmAction>
  )
}

export async function deleteDraft(
  tree: Tree,
  kind: 'people' | 'sources' | 'stories',
  id: string,
  save: Save,
  signal?: AbortSignal,
) {
  const current = await getPublic(signal)
  if (signal?.aborted) return false
  if (current[kind].some((entry) => entry.id === id)) throw Error(text.liveRecord)
  return save(removeDraftRecord(tree, kind, id), text.deleteRecord)
}

export function DeleteDraft({ onDelete, busy }: { onDelete: () => void; busy: boolean }) {
  return (
    <ConfirmAction
      className="ad-link"
      title={text.confirmDeletion}
      description={text.deletionDetails}
      confirmLabel={text.deleteRecord}
      onConfirm={onDelete}
      disabled={busy}
    >
      {text.deleteRecord}
    </ConfirmAction>
  )
}
