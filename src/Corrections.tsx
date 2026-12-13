import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Person, Correction } from './model'
import { fullName } from './family/graph'
import { visitor } from './locales/nl/visitor'
import { nl } from './nl'

const labels = visitor.correction

export function Suggestion({ person }: { person: Person }) {
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const submitting = useRef(false)
  return (
    <details className="correction pf-screen">
      <summary>{labels.title}</summary>
      {sent ? (
        <p role="status">{labels.sent}</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (submitting.current) return
            setMessage('')
            const fields = new FormData(e.currentTarget)
            const text = String(fields.get('text') || '').trim()
            if (text.length < 5 || text.length > 1500) {
              setMessage(labels.invalid)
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
                setMessage(labels.invalid)
                return
              }
              if (!response.ok) throw new Error(labels.error)
              setSent(true)
            } catch {
              setMessage(labels.error)
            } finally {
              submitting.current = false
              setSending(false)
            }
          }}
        >
          <p>{labels.privacy}</p>
          <label>
            {labels.kind}
            <select name="kind">
              <option value="Verbetering">{labels.improvement}</option>
              <option value="Verwijdering">{labels.removal}</option>
            </select>
          </label>
          <label>
            {labels.question(fullName(person))}
            <textarea required minLength={5} maxLength={1500} name="text" rows={4} />
          </label>
          <button type="submit" className="btn primary" disabled={sending}>
            {labels.submit}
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
  const pending = useRef<AbortController | null>(null)
  const deleting = useRef(false)

  const load = useCallback(async (id?: string) => {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    try {
      const response = await fetch('/api/corrections', {
        signal: controller.signal,
        ...(id
          ? {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id }),
            }
          : {}),
      })
      if (!response.ok) throw new Error(labels.loadError)
      const list = (await response.json()) as Correction[]
      if (!controller.signal.aborted) {
        setError('')
        setItems(list)
      }
    } catch {
      if (!controller.signal.aborted) setError(id ? labels.removeError : labels.loadError)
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
    if (deleting.current || !window.confirm(labels.confirm)) return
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
      <h2>{labels.inbox}</h2>
      {error && <p role="alert">{error}</p>}
      {!items && !error && <p role="status">{nl.waiting}</p>}
      {!items && error && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError('')
            void load()
          }}
        >
          {visitor.retry}
        </button>
      )}
      {items?.length === 0 && <p>{labels.empty}</p>}
      {items?.map((item) => {
        const person = people.find((p) => p.id === item.personId)
        const kind = item.kind === 'Verbetering' ? labels.improvement : labels.removal
        return (
          <article className="card" key={item.id}>
            <strong>
              {kind} · {new Date(item.date).toLocaleDateString('nl-BE')}
            </strong>
            <p>
              {person ? (
                <Link to={'/beheer/personen/' + encodeURIComponent(person.id)}>
                  {labels.edit(fullName(person))}
                </Link>
              ) : (
                item.personId
              )}
            </p>
            <p>{item.text}</p>
            <button type="button" className="btn" disabled={busy} onClick={() => void remove(item.id)}>
              {labels.delete}
            </button>
          </article>
        )
      })}
    </>
  )
}
