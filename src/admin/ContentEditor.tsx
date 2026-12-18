import { useEffect, useRef, useState } from 'react'
import { adminCopy as copy, adminText, editorText as text } from '../locales/nl/admin'
import type { Source, Story } from '../model'
import { isPublished } from '../shared/visibility'
import { readArticle } from './articleFile'
import { ConfirmAction, ConfirmDialog } from './ConfirmDialog'
import { deleteDraft, DeleteDraft, type EditorProps, Withdrawal } from './EditorActions'
import { replaceRecord } from './editModel'
import { Field, FormActions, PeoplePicker, showable, uniqueId } from './fields'
import { Picture } from './Picture'
import { SourceFields, SourceParticipantRoles } from './SourceEditor'
import { StoryFields } from './StoryEditor'
import { useDraftRecovery } from './useDraftRecovery'
import { useUnsavedGuard } from './useUnsavedGuard'

export function ContentEditor({
  tree,
  save,
  busy,
  cancel,
  current,
  kind,
}: EditorProps & { current?: Source | Story; kind: 'stories' | 'sources' }) {
  const [fileError, fileFailed] = useState('')
  const [loadCount, loaded] = useState(0)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [pendingArticle, setPendingArticle] = useState<ReturnType<typeof readArticle>>()
  const running = useRef(false)
  const deleteController = useRef<AbortController | null>(null)
  useEffect(() => () => deleteController.current?.abort(), [])
  const storageKey = 'patroniem-draft-' + kind + '-' + (current?.id ?? 'nieuw')
  const [dirty, setDirty] = useState(false)
  const [record, setRecord] = useState<Source | Story>(() => {
    const base = { id: uniqueId(), title: '', text: '', approved: false }
    return (
      current ??
      (kind === 'stories'
        ? { ...base, people: [] }
        : { ...base, date: '', place: '', citation: '', participants: [] })
    )
  })
  const { recovery, clearDraft, recover, discard } = useDraftRecovery({
    storageKey,
    kind,
    currentId: record.id,
    withdrawn: current?.withdrawn,
    record,
    dirty,
    onRecover: (value) => {
      setRecord(value)
      setDirty(true)
    },
    onError: fileFailed,
    onStatus: setStatus,
  })
  const guard = useUnsavedGuard(dirty || loading, clearDraft)
  const ids = 'participants' in record ? record.participants.map((p) => p.personId) : record.people
  const protectedPeople = tree.people.filter((person) => !showable(person))
  const restricted =
    ids.some((id) => !tree.people.some((person) => person.id === id && showable(person))) ||
    ('participants' in record &&
      protectedPeople.some((person) => person.events.some((event) => event.sourceId === record.id)))

  const patch = (change: Partial<Source & Story>) => {
    setDirty(true)
    setRecord((previous) => ({ ...previous, ...change, approved: false }))
  }

  async function submit() {
    if (running.current || loading || busy || recovery) return
    const title = record.title.trim()
    if (!title) return fileFailed(text.titleRequired)
    const item = { ...record, title }
    const updated =
      'participants' in item
        ? { ...tree, sources: replaceRecord(tree.sources, item) }
        : { ...tree, stories: replaceRecord(tree.stories, item) }
    running.current = true
    try {
      if (await save(updated, title + (current ? copy.updatedSuffix : copy.addedSuffix))) {
        clearDraft()
        guard.leave(cancel)
      }
    } finally {
      running.current = false
    }
  }

  function adoptArticle(article: ReturnType<typeof readArticle>) {
    patch(article)
    loaded((value) => value + 1)
    fileFailed('')
    setPendingArticle(undefined)
  }

  async function read(file: File) {
    setLoading(true)
    try {
      if (file.size > 500000) throw Error(copy.articleLimit)
      const article = readArticle(await file.text(), tree)
      const { sanitizeMarkdown } = await import('./Writer')
      const candidate = { ...article, text: sanitizeMarkdown(article.text) }
      const hasContent =
        Boolean(record.title || record.text || record.image) ||
        ('people' in record &&
          Boolean(
            record.people.length ||
              record.date ||
              record.category ||
              record.branches?.length ||
              record.relatedSources?.length ||
              record.placements?.length,
          ))
      if (hasContent) setPendingArticle(candidate)
      else adoptArticle(candidate)
    } catch (reason) {
      fileFailed(reason instanceof Error ? reason.message : copy.articleFailure)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      className="ad-form"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      {guard.dialog}
      <ConfirmDialog
        open={!!pendingArticle}
        title={text.articleReplaceTitle}
        description={text.articleReplaceDescription}
        confirmLabel={text.articleReplace}
        onCancel={() => setPendingArticle(undefined)}
        onConfirm={() => pendingArticle && adoptArticle(pendingArticle)}
      />
      <h2>{current?.title ?? (kind === 'stories' ? copy.writeStory : copy.addSource)}</h2>
      {recovery && (
        <div className="ad-note">
          {copy.recoverInstruction}
          <button type="button" className="btn" onClick={recover}>
            {copy.recover}
          </button>
          <ConfirmAction
            title={text.cancelRecoveryTitle}
            description={text.cancelRecoveryDescription}
            confirmLabel={text.discardRecovery}
            onConfirm={discard}
          >
            {copy.forgetRecovery}
          </ConfirmAction>
        </div>
      )}
      <fieldset disabled={loading || !!recovery} className="ad-content">
        <Field
          label={copy.title}
          value={record.title}
          required
          maxLength={kind === 'stories' ? 300 : undefined}
          onChange={(title) => patch({ title })}
        />
        {('people' in record || record.image) && (
          <Picture
            value={record.image}
            change={(image) => patch({ image })}
            loading={loading}
            setLoading={setLoading}
          />
        )}
        {'participants' in record ? (
          <SourceFields
            record={record}
            tree={tree}
            loading={loading}
            setLoading={setLoading}
            patch={patch}
          />
        ) : (
          <StoryFields
            record={record}
            tree={tree}
            resetKey={record.id + String(!!recovery) + loadCount}
            disabled={loading || !!recovery || busy}
            patch={patch}
            onImportFile={(file) => void read(file)}
          />
        )}
        <PeoplePicker
          title={copy.participants}
          people={tree.people}
          selected={ids}
          change={(people) => {
            if ('participants' in record) {
              patch({
                participants: people.map(
                  (id) => record.participants.find((p) => p.personId === id) ?? { personId: id, role: '' },
                ),
              })
            } else patch({ people })
          }}
        />
        {'participants' in record && (
          <SourceParticipantRoles
            record={record}
            tree={tree}
            onRoleChange={(updater) => {
              setDirty(true)
              setRecord((previous) => ('participants' in previous ? updater(previous) : previous))
            }}
          />
        )}
        {restricted && <p className="ad-note">{copy.restrictedParticipant}</p>}
        <label className="ad-check">
          <input
            type="checkbox"
            disabled={restricted || record.withdrawn}
            checked={isPublished(record) && !restricted}
            onChange={(event) => {
              const { checked: approved } = event.target
              setDirty(true)
              setRecord((previous) => ({ ...previous, approved }))
            }}
          />
          {copy.approveContent}
        </label>
        {current && (
          <Withdrawal
            withdrawn={record.withdrawn}
            busy={busy || loading}
            onWithdraw={async () => {
              if (running.current) return
              running.current = true
              try {
                const updated =
                  'participants' in current
                    ? {
                        ...tree,
                        sources: tree.sources.map((item) =>
                          item.id === current.id ? { ...item, withdrawn: true } : item,
                        ),
                      }
                    : {
                        ...tree,
                        stories: tree.stories.map((item) =>
                          item.id === current.id ? { ...item, withdrawn: true } : item,
                        ),
                      }
                if (await save(updated, text.withdrawn)) {
                  setRecord({ ...current, withdrawn: true })
                  setDirty(false)
                  clearDraft()
                }
              } finally {
                running.current = false
              }
            }}
          />
        )}
      </fieldset>
      <small role="status">{status}</small>
      {fileError && <p role="alert">{fileError}</p>}
      {current && (
        <DeleteDraft
          busy={busy || loading || dirty || !!recovery}
          onDelete={() => {
            if (running.current) return
            running.current = true
            setLoading(true)
            const controller = new AbortController()
            deleteController.current = controller
            void deleteDraft(tree, kind, current.id, save, controller.signal)
              .then((deleted) => {
                if (deleted) {
                  clearDraft()
                  guard.leave(cancel)
                }
              })
              .catch((reason) => {
                if (!controller.signal.aborted)
                  fileFailed(reason instanceof Error ? reason.message : adminText.requestFailed)
              })
              .finally(() => {
                running.current = false
                if (!controller.signal.aborted) setLoading(false)
                if (deleteController.current === controller) deleteController.current = null
              })
          }}
        />
      )}
      <FormActions busy={busy || loading || !!recovery} cancel={cancel} />
    </form>
  )
}
