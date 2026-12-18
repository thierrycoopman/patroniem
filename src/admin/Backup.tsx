import { useState } from 'react'
import { Download, LockKeyhole } from 'lucide-react'
import * as t from '../locales/index.ts'
import { ApiError } from '../adminApi'
import { adminText, backupText as text } from '../locales/nl/admin'
import type { Tree } from '../model'
import { formatNumber } from '../shared/format'
import { exportSite, inspectBackup, restoreBackup, type PreparedBackup } from './backupService'
import { ConfirmDialog } from './ConfirmDialog'
import type { Save } from './fields'
import { SessionExpiredAlert } from './SessionExpiredAlert'
import { useAsyncAction } from './useAsyncAction'
import { useUnsavedGuard } from './useUnsavedGuard'

export function Backup({ tree, archive, save }: { tree: Tree; archive: boolean; save: Save }) {
  const [status, notify] = useState('')
  const [lastError, setLastError] = useState<Error>()
  const [file, select] = useState<File>()
  const [prepared, prepare] = useState<PreparedBackup>()
  const action = useAsyncAction(text.failed)
  const guard = useUnsavedGuard(action.busy)
  const restored = prepared?.tree
  const different = restored && restored.site.title !== tree.site.title

  async function run(task: () => Promise<void>) {
    setLastError(undefined)
    notify(adminText.busy)
    const outcome = await action.run(
      async () => {
        await task()
        return true
      },
      (reason) => {
        notify('')
        const error = reason instanceof Error ? reason : Error(text.failed)
        setLastError(error)
        return error.message
      },
    )
    if (!outcome) notify('')
  }

  return (
    <>
      {guard.dialog}
      <h2>{t.adminSite.backup.heading}</h2>
      <p>{t.adminSite.backup.intro}</p>
      <p>{t.adminSite.backup.habit}</p>
      <p className="ad-note">
        <LockKeyhole size={20} />
        {t.adminSite.backup.privacyNote}
      </p>
      {archive && <p>{t.adminSite.backup.archiveNote}</p>}
      <button
        type="button"
        className="btn primary"
        disabled={action.busy}
        onClick={() => void run(() => exportSite(tree, archive, notify))}
      >
        <Download size={18} /> {t.adminSite.backup.download}
      </button>
      <p role="status">{status}</p>
      {lastError &&
        (lastError instanceof ApiError && lastError.code === 'session-expired' ? (
          <SessionExpiredAlert message={lastError.message} />
        ) : (
          <div role="alert">
            <p>{lastError.message}</p>
          </div>
        ))}
      <h3>{text.restoreHeading}</h3>
      <p>{text.instructions}</p>
      <input
        type="file"
        aria-label={text.choose}
        accept=".zip"
        disabled={action.busy}
        onChange={(event) => {
          select(event.target.files?.[0])
          prepare(undefined)
          event.target.value = ''
        }}
      />
      <button
        type="button"
        className="btn"
        disabled={!file || action.busy}
        onClick={() => {
          if (file)
            void run(async () => {
              prepare(await inspectBackup(file, notify))
              notify('')
            })
        }}
      >
        {text.inspect}
      </button>
      <ConfirmDialog
        open={!!restored}
        title={different ? text.confirmDifferentSite : text.confirmTitle}
        description={
          restored && (
            <>
              {different && <p>{text.differentSite(restored.site.title, tree.site.title)}</p>}
              <p>
                {text.records(
                  formatNumber(restored.people.length),
                  formatNumber(restored.sources.length),
                  formatNumber(restored.stories.length),
                )}
              </p>
            </>
          )
        }
        confirmLabel={text.restore}
        onCancel={() => prepare(undefined)}
        onConfirm={() => {
          if (!prepared) return
          prepare(undefined)
          void run(() => restoreBackup(prepared, notify, save))
        }}
      />
    </>
  )
}
