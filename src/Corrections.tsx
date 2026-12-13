import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Person, Correction } from './model'
import { fullName } from './family/graph'
import { t } from './locale/index.ts'

export function Suggestion({ person }: { person: Person }) {
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  return (
    <details className="correction pf-screen">
      <summary>{t.site.corrections.summary}</summary>
      {sent ? (
        <p role="status">{t.site.corrections.sent}</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setSending(true)
            try {
              const details = Object.fromEntries(new FormData(e.currentTarget))
              const response = await fetch('/api/corrections', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...details, personId: person.id }),
              })
              if (!response.ok) throw Error()
              setSent(true)
            } catch {
              setMessage(t.site.corrections.notSent)
            } finally {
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
  async function load(id?: string) {
    const response = await fetch(
      '/api/corrections',
      id ? { method: 'DELETE', body: JSON.stringify({ id }) } : {},
    )
    if (!response.ok) {
      setError(t.site.corrections.inbox.loadFailed)
      return
    }
    setItems(await response.json())
  }
  useEffect(() => {
    void load()
  }, [])
  return (
    <>
      <h2>{t.site.corrections.inbox.title}</h2>
      <p>{t.site.corrections.inbox.intro}</p>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p className="ad-note">{t.site.corrections.inbox.empty}</p>}
      {items?.map((item) => {
        const person = people.find((p) => p.id === item.personId)
        return (
          <article className="card" key={item.id}>
            <strong>
              {t.site.corrections.inbox.heading(
                item.kind === 'Verwijdering',
                new Date(item.date).toLocaleDateString('nl-BE', { dateStyle: 'long' }),
              )}
            </strong>
            <p>
              {person && (
                <Link to={'/beheer/personen/' + encodeURIComponent(person.id)}>
                  {t.site.corrections.inbox.openPerson(fullName(person))}
                </Link>
              )}
            </p>
            <p>{item.text}</p>
            <button
              className="btn"
              onClick={() => {
                if (confirm(t.site.corrections.inbox.confirmDone)) void load(item.id)
              }}
            >
              {t.site.corrections.inbox.done}
            </button>
          </article>
        )
      })}
    </>
  )
}
