import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Person, Correction } from './model'
import { ApiError, apiRequest } from './adminApi'
import { ConfirmDialog } from './admin/ConfirmDialog'
import { fullName } from './family/graph'
import * as t from './locales/index.ts'

export function Suggestion({ person }: { person: Person }) {
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const submitting = useRef(false)
  return (
    <details className="correction pf-screen">
      <summary>{t.site.corrections.summary}</summary>
      {sent ? (
        <p role="status">{t.site.corrections.sent}</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (submitting.current) return
            setMessage('')
            const fields = new FormData(e.currentTarget)
            const text = String(fields.get('text') || '').trim()
            if (text.length < 5 || text.length > 1500) {
              setMessage(t.site.corrections.invalid)
              return
            }
            submitting.current = true
            setSending(true)
            try {
              const response = await fetch('/api/corrections', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, kind: fields.get('kind'), personId: person.id }),
              })
              if (response.status === 400) {
                setMessage(t.site.corrections.invalid)
                return
              }
              if (!response.ok) throw new Error(t.site.corrections.notSent)
              setSent(true)
            } catch {
              setMessage(t.site.corrections.notSent)
            } finally {
              submitting.current = false
              setSending(false)
            }
          }}
        >
          <p>{t.site.corrections.privacy}</p>
          <label>
            {t.site.corrections.kind}
            <select name="kind">
              <option value="Verbetering">{t.site.corrections.kindImprove}</option>
              <option value="Verwijdering">{t.site.corrections.kindRemove}</option>
            </select>
          </label>
          <label>
            {t.site.corrections.whatShouldChange(fullName(person))}
            <textarea
              required
              minLength={5}
              maxLength={1500}
              name="text"
              rows={4}
              placeholder={t.site.corrections.textPlaceholder}
            />
          </label>
          <button className="btn primary" disabled={sending}>
            {sending ? t.site.corrections.sending : t.site.corrections.send}
          </button>
          {message && <p role="alert">{message}</p>}
        </form>
      )}
    </details>
  )
}

export function Inbox({ people }: { people: Person[] }) {
  const [items, setItems] = useState<Correction[]>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState<string>()
  const pending = useRef<AbortController | null>(null)
  const deleting = useRef(false)

  const load = useCallback(async (id?: string) => {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    try {
      const list = await apiRequest<Correction[]>('/api/corrections', {
        method: id ? 'DELETE' : 'GET',
        payload: id ? { id } : undefined,
        signal: controller.signal,
      })
      if (!controller.signal.aborted) {
        setError('')
        setItems(list)
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        if (reason instanceof ApiError && reason.code === 'session-expired') setError(reason.message)
        else setError(id ? t.site.corrections.inbox.removeError : t.site.corrections.inbox.loadFailed)
      }
    } finally {
      if (pending.current === controller) pending.current = null
    }
  }, [])

  useEffect(() => {
    const start = new AbortController()
    queueMicrotask(() => {
      if (!start.signal.aborted) void load()
    })
    return () => {
      start.abort()
      pending.current?.abort()
    }
  }, [load])

  async function remove(id: string) {
    if (deleting.current) return
    deleting.current = true
    setBusy(true)
    setError('')
    try {
      await load(id)
    } finally {
      deleting.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <ConfirmDialog
        open={!!confirmRemove}
        title={t.site.corrections.inbox.confirmDone}
        confirmLabel={t.site.corrections.inbox.done}
        onCancel={() => setConfirmRemove(undefined)}
        onConfirm={() => {
          const id = confirmRemove
          setConfirmRemove(undefined)
          if (id) void remove(id)
        }}
      />
      <h2>{t.site.corrections.inbox.title}</h2>
      <p>{t.site.corrections.inbox.intro}</p>
      {error && <p role="alert">{error}</p>}
      {!items && !error && <p role="status">{t.common.waiting}</p>}
      {!items && error && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError('')
            void load()
          }}
        >
          {t.site.shell.retry}
        </button>
      )}
      {items?.length === 0 && <p>{t.site.corrections.inbox.empty}</p>}
      {items?.map((item) => {
        const person = people.find((p) => p.id === item.personId)
        return (
          <article className="card" key={item.id}>
            <strong>
              {t.site.corrections.inbox.heading(
                item.kind === 'Verwijdering',
                Number.isNaN(Date.parse(item.date))
                  ? item.date
                  : new Date(item.date).toLocaleDateString('nl-BE', { dateStyle: 'long' }),
              )}
            </strong>
            <p>
              {person ? (
                <Link to={'/beheer/personen/' + encodeURIComponent(person.id)}>
                  {t.site.corrections.inbox.openPerson(fullName(person))}
                </Link>
              ) : (
                item.personId
              )}
            </p>
            <p>{item.text}</p>
            <button type="button" className="btn" disabled={busy} onClick={() => setConfirmRemove(item.id)}>
              {t.site.corrections.inbox.done}
            </button>
          </article>
        )
      })}
    </>
  )
}
