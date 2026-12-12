import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Person, Correction } from './model'
import { fullName } from './family/graph'

export function Suggestion({ person }: { person: Person }) {
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  return (
    <details className="correction pf-screen">
      <summary>Een verbetering of verwijdering aanvragen</summary>
      {sent ? (
        <p role="status">Uw melding is voorgelegd aan de beheerder.</p>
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
              setMessage('Uw melding kon niet worden bewaard. Probeer het later opnieuw.')
            } finally {
              setSending(false)
            }
          }}
        >
          <p>Alleen de beheerder ontvangt deze melding. Vermeld geen gevoelige gegevens.</p>
          <label>
            Soort melding
            <select name="kind">
              <option>Verbetering</option>
              <option>Verwijdering</option>
            </select>
          </label>
          <label>
            Wat wilt u laten aanpassen aan {fullName(person)}?
            <textarea required minLength={5} maxLength={1500} name="text" rows={4} />
          </label>
          <button className="btn primary" disabled={sending}>
            Melding indienen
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
      setError('Meldingen konden niet worden geladen.')
      return
    }
    setItems(await response.json())
  }
  useEffect(() => {
    void load()
  }, [])
  return (
    <>
      <h2>Meldingen</h2>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p>Er zijn geen openstaande meldingen.</p>}
      {items?.map((item) => {
        const person = people.find((p) => p.id === item.personId)
        return (
          <article className="card" key={item.id}>
            <strong>
              {item.kind} · {new Date(item.date).toLocaleDateString('nl-BE')}
            </strong>
            <p>
              {person && (
                <Link to={'/beheer/personen/' + encodeURIComponent(person.id)}>
                  {fullName(person)} bewerken
                </Link>
              )}
            </p>
            <p>{item.text}</p>
            <button
              className="btn"
              onClick={() => {
                if (confirm('Deze afgehandelde melding verwijderen?')) void load(item.id)
              }}
            >
              Afgehandeld en verwijderen
            </button>
          </article>
        )
      })}
    </>
  )
}
