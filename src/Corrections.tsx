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
      <summary>Klopt er iets niet? Meld een fout of vraag een verwijdering aan</summary>
      {sent ? (
        <p role="status">
          Dank u. De beheerder heeft uw melding ontvangen en kijkt ze na. De website verandert pas nadat de
          beheerder de gegevens heeft gecontroleerd.
        </p>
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
              setMessage('Uw melding is niet verstuurd. Probeer het over enkele minuten opnieuw.')
            } finally {
              setSending(false)
            }
          }}
        >
          <p>
            Alleen de beheerder leest uw melding. Ze verschijnt niet op de website. Wilt u een antwoord?
            Schrijf er dan bij hoe de beheerder u kan bereiken.
          </p>
          <label>
            Wat wilt u vragen?
            <select name="kind">
              <option value="Verbetering">Een fout verbeteren of iets aanvullen</option>
              <option value="Verwijdering">Gegevens laten verwijderen</option>
            </select>
          </label>
          <label>
            Wat moet er veranderen bij {fullName(person)}?
            <textarea
              required
              minLength={5}
              maxLength={1500}
              name="text"
              rows={4}
              placeholder="Bijvoorbeeld: de geboortedatum is 14 maart 1874, volgens de geboorteakte van Lokeren."
            />
          </label>
          <button className="btn primary" disabled={sending}>
            {sending ? 'Versturen…' : 'Melding versturen'}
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
      setError('De meldingen kunnen nu niet worden opgehaald. Vernieuw de pagina om het opnieuw te proberen.')
      return
    }
    setItems(await response.json())
  }
  useEffect(() => {
    void load()
  }, [])
  return (
    <>
      <h2>Meldingen van bezoekers</h2>
      <p>
        Bezoekers kunnen op elke persoonspagina een fout melden of een verwijdering vragen. Een melding
        verandert nooit vanzelf iets: u beslist wat u ermee doet.
      </p>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p className="ad-note">Er zijn geen meldingen die op u wachten.</p>}
      {items?.map((item) => {
        const person = people.find((p) => p.id === item.personId)
        return (
          <article className="card" key={item.id}>
            <strong>
              {item.kind === 'Verwijdering' ? 'Vraag om verwijdering' : 'Voorstel tot verbetering'} ·{' '}
              {new Date(item.date).toLocaleDateString('nl-BE', { dateStyle: 'long' })}
            </strong>
            <p>
              {person && (
                <Link to={'/beheer/personen/' + encodeURIComponent(person.id)}>
                  Fiche van {fullName(person)} openen
                </Link>
              )}
            </p>
            <p>{item.text}</p>
            <button
              className="btn"
              onClick={() => {
                if (confirm('Is deze melding afgehandeld? Ze verdwijnt dan uit de lijst.')) void load(item.id)
              }}
            >
              Afgehandeld, uit de lijst halen
            </button>
          </article>
        )
      })}
    </>
  )
}
