import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { Source, Story } from '../model'
import { adminCopy as copy, adminText, editorText as text } from '../locales/nl/admin'
import { isPublished } from '../shared/visibility'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { articleFile, readArticle } from './articleFile'
import { downloadText } from './download'
import { ConfirmAction, ConfirmDialog } from './ConfirmDialog'
import { Files, Related } from './Editorial'
import { Picture } from './Picture'
import { deleteDraft, DeleteDraft, type EditorProps, Withdrawal } from './EditorActions'
import { replaceRecord } from './editModel'
import { useUnsavedGuard } from './useUnsavedGuard'
import { Field, FormActions, individualName, PeoplePicker, showable, uniqueId } from './fields'

const Writer = lazy(() => import('./Writer'))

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
  const [recovery, setRecovery] = useState(() => {
    try {
      return sessionStorage.getItem(storageKey)
    } catch {
      return null
    }
  })
  const [dirty, setDirty] = useState(false)
  const guard = useUnsavedGuard(dirty || loading, clearDraft)
  const [record, setRecord] = useState<Source | Story>(() => {
    const base = { id: uniqueId(), title: '', text: '', approved: false }
    return (
      current ??
      (kind === 'stories'
        ? { ...base, people: [] }
        : { ...base, date: '', place: '', citation: '', participants: [] })
    )
  })
  useEffect(() => {
    if (!dirty || recovery) return
    let current = true
    queueMicrotask(() => {
      if (!current) return
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ ...record, approved: false }))
        setStatus(text.savedOffline)
      } catch {
        setStatus(text.autosaveFailed)
      }
    })
    return () => {
      current = false
    }
  }, [record, dirty, recovery, storageKey])
  function clearDraft() {
    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      // Saving the draft remains possible when session storage is disabled.
    }
  }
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
      setRecord({ ...value, id: record.id, approved: false, withdrawn: current?.withdrawn })
      setDirty(true)
      setRecovery(null)
    } catch {
      fileFailed(text.invalidRecovery)
      clearDraft()
      setRecovery(null)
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
            onConfirm={() => {
              clearDraft()
              setRecovery(null)
            }}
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
        {'participants' in record && (
          <Files
            files={record.files}
            loading={loading}
            setLoading={setLoading}
            change={(files) => patch({ files })}
          />
        )}
        {'participants' in record && (
          <>
            <label className="ad-field">
              {copy.collection}
              <select
                value={record.collectionId ?? ''}
                onChange={(e) => patch({ collectionId: e.target.value || undefined })}
              >
                <option value="">{copy.automatic}</option>
                {tree.site.collections.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="ad-grid">
              <Field label={copy.date} value={record.date} onChange={(date) => patch({ date })} />
              <Field label={copy.place} value={record.place} onChange={(place) => patch({ place })} />
            </div>
            <Field
              label={copy.citation}
              value={record.citation}
              onChange={(citation) => patch({ citation })}
            />
          </>
        )}
        {'people' in record ? (
          <>
            <ErrorBoundary
              resetKey={record.id + String(!!recovery) + loadCount}
              fallback={<p role="alert">{text.editorUnavailable}</p>}
            >
              <Suspense fallback={<p role="status">{adminText.busy}</p>}>
                <Writer
                  tree={tree}
                  key={record.id + String(!!recovery) + loadCount}
                  story={record}
                  change={patch}
                  disabled={loading || !!recovery || busy}
                />
              </Suspense>
            </ErrorBoundary>
            <details>
              <summary>{copy.articleFile}</summary>
              <p>{copy.articleFileScope}</p>
              <button
                type="button"
                className="btn"
                onClick={() => downloadText('artikel.md', articleFile(record))}
              >
                {copy.downloadArticle}
              </button>
              <label className="ad-field">
                {copy.importArticle}
                <input
                  type="file"
                  accept=".md"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void read(file)
                  }}
                />
              </label>
            </details>
            <Related tree={tree} story={record} change={patch} />
          </>
        ) : (
          <Field
            label={copy.transcription}
            rows={9}
            value={record.text}
            onChange={(text) => patch({ text })}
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
        {'participants' in record &&
          record.participants.map((p, index) => {
            const person = tree.people.find((item) => item.id === p.personId)
            return (
              <Field
                key={p.personId}
                label={copy.roleOf + (person ? individualName(person) : p.personId)}
                value={p.role}
                onChange={(role) => {
                  setDirty(true)
                  setRecord((previous) =>
                    'participants' in previous
                      ? {
                          ...previous,
                          approved: false,
                          participants: previous.participants.map((entry, i) =>
                            index === i ? { ...entry, role } : entry,
                          ),
                        }
                      : previous,
                  )
                }}
              />
            )
          })}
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
