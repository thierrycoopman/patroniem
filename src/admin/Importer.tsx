import { useState } from 'react'
import { Link } from 'react-router'
import { LockKeyhole } from 'lucide-react'
import type { Person, Source, Tree } from '../model'
import { readTree } from '../workshop/bridge'
import { readFile } from '../workshop/codec'
import { ancestryCycle } from './Edit'
import { applyRule, profileFrom, profileSuggestions } from './profile'
import { Field, individualName, lifetime, simplify, uniqueId, type Save } from './fields'

const fields = {
  first: 'Voornaam',
  last: 'Familienaam',
  birth: 'Geboortedatum',
  birthPlace: 'Geboorteplaats',
  death: 'Overlijdensdatum',
  deathPlace: 'Overlijdensplaats',
  occupation: 'Beroep',
  sex: 'Geslacht',
}
type Key = keyof typeof fields
type Hints = Record<string, string[]>
type Baseline = NonNullable<Tree['imports']>[number] & { hints?: Hints }
interface Review {
  person: Person
  prior?: Person
  choices: Person[]
  matched: Set<string>
}
interface Batch {
  name: string
  digest: string
  input: ReturnType<typeof readTree>
  prior?: Baseline
  reviews: Review[]
  confirmed: Map<string, string>
  hints?: Hints
}
interface Decision {
  id: string
  take: Key[]
}
const keyOf = (p: Person) => simplify(individualName(p)).trim()

function prepare(
  tree: Tree,
  input: Batch['input'],
  digest: string,
  name: string,
  prior?: Baseline,
  hints?: Hints,
) {
  const local = new Map(tree.people.map((p) => [p.id, p]))
  const baseline = new Map(prior?.people.map((p) => [p.id, p]))
  // An external number is only a comparison hint within one source lineage.
  const hintTargets = new Map<string, Set<Person>>()
  if (prior?.hints && hints) {
    for (const [sourceId, keys] of Object.entries(prior.hints)) {
      const target = local.get(prior.matches[sourceId])
      if (!target) continue
      for (const key of keys) {
        const group = hintTargets.get(key) ?? new Set<Person>()
        group.add(target)
        hintTargets.set(key, group)
      }
    }
  }
  const names = new Map<string, Person[]>()
  for (const p of tree.people) {
    const key = keyOf(p)
    const group = names.get(key) ?? []
    group.push(p)
    names.set(key, group)
  }
  const confirmed = new Map<string, string>()
  const reviews: Review[] = []
  for (const person of input.people) {
    const previous = baseline.get(person.id)
    const priorMatch =
      prior && Object.hasOwn(prior.matches, person.id) ? local.get(prior.matches[person.id]) : undefined
    if (previous && priorMatch && JSON.stringify(person) === JSON.stringify(previous)) {
      confirmed.set(person.id, priorMatch.id)
      continue
    }
    const matched = new Set<string>()
    const byHint = new Set<Person>()
    for (const hint of hints?.[person.id] ?? []) {
      const targets = hintTargets.get(hint)
      // Common reference numbers can represent an entire family.
      if (!targets || targets.size > 10) continue
      for (const candidate of targets) {
        matched.add(candidate.id)
        byHint.add(candidate)
      }
    }
    const choices = [...new Set([...byHint, ...(names.get(keyOf(person)) ?? [])])]
    if (priorMatch && !choices.includes(priorMatch)) choices.unshift(priorMatch)
    if (choices.length) reviews.push({ person, prior: previous, choices, matched })
    else confirmed.set(person.id, uniqueId())
  }
  return { input, digest, name, prior, confirmed, reviews, hints }
}

function evidenceKey(source: Source) {
  return JSON.stringify([
    source.title,
    source.date,
    source.place,
    source.citation,
    source.text,
    source.participants,
  ])
}

function merge(tree: Tree, batch: Batch, decisions: Map<string, Decision>): Tree {
  const { input, prior, digest, name } = batch
  const mapping = new Map(batch.confirmed)
  for (const [incoming, choice] of decisions) mapping.set(incoming, choice.id)
  if (new Set(mapping.values()).size !== mapping.size)
    throw Error('Twee personen zijn aan hetzelfde profiel gekoppeld. Controleer de keuzes.')
  const local = new Map(tree.people.map((p) => [p.id, p]))
  const prefix = 'bron-' + digest + '-'
  const translate = (ids: string[]) => ids.map((id) => mapping.get(id)).filter((id): id is string => !!id)
  const sources: Source[] = []
  const sourceIds = new Map<string, string>()
  const existing = new Map(tree.sources.map((source) => [evidenceKey(source), source.id]))
  for (const source of input.sources) {
    const participants = source.participants.flatMap((p) => {
      const personId = mapping.get(p.personId)
      return personId ? [{ ...p, personId }] : []
    })
    const incoming = { ...source, id: prefix + source.id, approved: false, participants }
    const currentId = existing.get(evidenceKey(incoming))
    sourceIds.set(source.id, currentId ?? incoming.id)
    if (!currentId) sources.push(incoming)
  }
  const baseline = new Map(prior?.people.map((p) => [p.id, p]))
  for (const p of input.people) {
    const id = mapping.get(p.id)!
    const old = local.get(id)
    if (old && batch.confirmed.has(p.id)) continue
    const next = old ? { ...old, private: true } : { ...p, id, private: true }
    for (const key of decisions.get(p.id)?.take ?? []) Object.assign(next, { [key]: p[key] })
    if (old && old.status !== p.status) next.status = 'unknown'
    next.parents = [...new Set([...(old?.parents ?? []), ...translate(p.parents)])]
    next.partners = [...new Set([...(old?.partners ?? []), ...translate(p.partners)])]
    next.aliases = [...new Set([...(old?.aliases ?? []), ...(p.aliases ?? [])])]
    const previous = baseline.get(p.id)
    const additions = p.events.filter(
      (event) => !old || !previous?.events.some((before) => JSON.stringify(event) === JSON.stringify(before)),
    )
    next.events = [
      ...(old?.events ?? []),
      ...additions.map((event) => ({
        ...event,
        sourceId: event.sourceId ? sourceIds.get(event.sourceId) : undefined,
      })),
    ]
    local.set(id, next)
  }
  const people = [...local.values()]
  for (const person of people) {
    for (const id of person.partners) {
      const partner = local.get(id)
      if (partner && !partner.partners.includes(person.id))
        local.set(id, { ...partner, partners: [...partner.partners, person.id] })
    }
  }
  if (ancestryCycle([...local.values()]))
    throw Error('Een persoon is zijn eigen voorouder. Controleer de koppelingen.')
  const snapshot: Baseline = {
    name,
    digest,
    people: input.people,
    matches: Object.fromEntries(mapping),
    hints: batch.hints,
  }
  const imports = [...(tree.imports ?? []), snapshot]
  return { ...tree, people: [...local.values()], sources: [...tree.sources, ...sources], imports }
}

function Difference({
  review,
  choice,
  decide,
}: {
  review: Review
  choice?: Decision
  decide: (decision: Decision) => void
}) {
  const { person, prior, choices } = review
  const [id, setId] = useState(choice?.id ?? '')
  const [take, setTake] = useState(choice?.take ?? [])
  const local = choices.find((p) => p.id === id)
  const keys = (Object.keys(fields) as Key[]).filter(
    (key) => person[key] && person[key] !== local?.[key] && (!prior || person[key] !== prior[key]),
  )
  return (
    <>
      <h3>{individualName(person)}</h3>
      <p>
        {lifetime(person)} · {person.birthPlace || 'Geboorteplaats onbekend'}
      </p>
      <fieldset>
        <legend>Wie is dit?</legend>
        {choices.map((candidate) => (
          <label className="ad-check" key={candidate.id}>
            <input
              type="radio"
              name="identity"
              checked={id === candidate.id}
              onChange={() => {
                setId(candidate.id)
                setTake([])
              }}
            />
            {individualName(candidate)} · {lifetime(candidate)} · {candidate.birthPlace}
            {review.matched.has(candidate.id) && ' · overeenkomstig bronnummer'}
          </label>
        ))}
        <label className="ad-check">
          <input
            type="radio"
            name="identity"
            checked={!!id && !local}
            onChange={() => {
              setId(uniqueId())
              setTake([])
            }}
          />
          Dit is een andere persoon
        </label>
      </fieldset>
      {local && (
        <>
          <p>Kies welke nieuwe waarden u wilt overnemen. De andere waarden in Patroniem blijven behouden.</p>
          {keys.map((key) => (
            <fieldset key={key}>
              <legend>{fields[key]}</legend>
              {prior && <small>Vorige import · {prior[key] || 'Onbekend'}</small>}
              <p>In Patroniem · {local[key] || 'Onbekend'}</p>
              <label className="ad-check">
                <input
                  type="checkbox"
                  checked={take.includes(key)}
                  onChange={(event) => {
                    setTake(event.target.checked ? [...take, key] : take.filter((k) => k !== key))
                  }}
                />
                Overnemen uit bestand · {person[key]}
              </label>
            </fieldset>
          ))}
          <p>
            Nieuwe gezinsbanden, namen en gebeurtenissen worden toegevoegd. Het profiel wordt privé tot u het
            opnieuw goedkeurt.
          </p>
        </>
      )}
      <button className="btn primary" disabled={!id} onClick={() => decide({ id, take })}>
        Keuze bewaren en verder
      </button>
    </>
  )
}

export function Importer({ tree, busy, save }: { tree: Tree; busy: boolean; save: Save }) {
  const [file, setFile] = useState<File>()
  const [source, setSource] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [useProfile, setUseProfile] = useState(false)
  const [suggestions, setSuggestions] = useState<{
    input: Batch['input']
    options: ReturnType<typeof profileSuggestions>['options']
    hints: Hints
    key: string
    digest: string
    prior?: Baseline
  }>()
  const [accepted, setAccepted] = useState<number[]>([])
  const [batch, setBatch] = useState<Batch>()
  const [index, setIndex] = useState(0)
  const [decisions, setDecisions] = useState(new Map<string, Decision>())
  const review = batch?.reviews[index]
  const sources = [...new Set(tree.imports?.map((item) => item.name))]
  async function inspect() {
    if (!file) return
    setReading(true)
    setError('')
    try {
      const key = source || name.trim() || file.name
      if (!source && sources.includes(key))
        throw Error('Kies de bestaande onderzoeker of geef een andere naam op.')
      const text = await readFile(file)
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
      const digest = Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
      if (tree.imports?.some((item) => item.digest === digest))
        throw Error('Dit bestand is al verwerkt. Uw concept is ongewijzigd.')
      const input = readTree(text)
      if (!input.people.length) throw Error('Dit bestand bevat geen personen.')
      const prior = tree.imports?.findLast((item) => item.name === key)
      if (tree.importYaml && useProfile) {
        const profile = profileFrom(tree.importYaml)
        const { options, hints } = profileSuggestions(profile, text, input.people)
        setAccepted([])
        setSuggestions({ input, options, key, digest, prior, hints })
      } else setBatch(prepare(tree, input, digest, key, prior))
      setIndex(0)
      setDecisions(new Map())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Het bestand kon niet worden ingelezen.')
    } finally {
      setReading(false)
    }
  }
  async function apply() {
    if (!batch || decisions.size !== batch.reviews.length) return
    try {
      const next = merge(tree, batch, decisions)
      await save(next, 'Bestand ingelezen · ' + batch.name)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Controleer de inhoud van het bestand.')
    }
  }

  return (
    <div className="ad-form">
      <h2>Stamboom bijwerken</h2>
      {suggestions ? (
        <>
          <h3>Voorstellen uit het inleesprofiel</h3>
          <p>
            Vink per regel aan welke gegevens u wilt overnemen. Elk voorstel geldt voor alle gevonden
            vermeldingen. De betrokken profielen blijven privé tot u ze controleert.
          </p>
          {!suggestions.options.length && <p>Geen toepasselijke regels in dit bestand.</p>}
          {suggestions.options.map(({ rule, label, entries }, i) => (
            <fieldset key={i}>
              <legend>{label}</legend>
              <label className="ad-check">
                <input
                  type="checkbox"
                  checked={accepted.includes(i)}
                  onChange={(e) =>
                    setAccepted(e.target.checked ? [...accepted, i] : accepted.filter((n) => n !== i))
                  }
                />
                {entries.length} vermeldingen als {label.toLowerCase()} verwerken
              </label>
              <small>{rule.path}</small>
              {entries.slice(0, 3).map((entry, n) => (
                <p key={n}>
                  {individualName(entry.person)} · {entry.value || entry.date || entry.place} · regel{' '}
                  {entry.line}
                </p>
              ))}
            </fieldset>
          ))}
          <div className="ad-tools">
            <button
              className="btn primary"
              onClick={() => {
                const { input, options, digest, key, prior, hints } = suggestions
                for (const i of accepted) applyRule(options[i])
                setBatch(prepare(tree, input, digest, key, prior, hints))
                setSuggestions(undefined)
              }}
            >
              Vergelijken
            </button>
            <button
              className="btn"
              onClick={() => {
                setSuggestions(undefined)
                setFile(undefined)
              }}
            >
              Annuleren
            </button>
          </div>
        </>
      ) : !batch ? (
        <>
          <p>
            Vergelijk een GEDCOM-bestand met uw concept. Bewaar het origineel voor aanvullende tags, notities
            en media. Deze import neemt personen, gezinsbanden, gebeurtenissen en brongegevens mee.
          </p>
          <label className="ad-field">
            GEDCOM-bestand kiezen
            <input
              type="file"
              accept=".ged,.gedcom,.gdz,.zip"
              disabled={reading}
              onChange={(e) => setFile(e.target.files?.[0])}
            />
          </label>
          <label className="ad-field">
            Herkomst
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">Nieuwe reeks bestanden</option>
              {sources.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          {!source && (
            <Field
              label="Naam van de reeks"
              hint="Bijvoorbeeld de naam van de onderzoeker. Leeg laten gebruikt de bestandsnaam."
              value={name}
              onChange={setName}
            />
          )}
          {source && (
            <p>
              Kies deze reeks alleen als persoonsnummers sinds de vorige export gelijk zijn gebleven.
              Ontbrekende personen blijven bewaard.
            </p>
          )}
          {tree.importYaml && (
            <label className="ad-check">
              <input type="checkbox" checked={useProfile} onChange={(e) => setUseProfile(e.target.checked)} />
              Voorstellen uit mijn inleesprofiel bekijken
            </label>
          )}
          <button className="btn primary" disabled={!file || reading} onClick={() => void inspect()}>
            {reading ? 'Bestand controleren…' : 'Bestand controleren'}
          </button>
          <Link to="/beheer/werkplaats">Naar de zelfstandige GEDCOM-werkplaats</Link>
        </>
      ) : (
        <>
          <p>
            {batch.name} · {batch.input.people.length.toLocaleString('nl-BE')} personen ·{' '}
            {batch.input.sources.length.toLocaleString('nl-BE')} bronnen
          </p>
          {review ? (
            <>
              <small>
                Mogelijke overeenkomst {index + 1} van {batch.reviews.length}
              </small>
              <Difference
                key={review.person.id}
                review={review}
                choice={decisions.get(review.person.id)}
                decide={(decision) => {
                  setDecisions(new Map(decisions).set(review.person.id, decision))
                  setIndex(index + 1)
                  setError('')
                }}
              />
            </>
          ) : (
            <>
              <h3>Samenvatting</h3>
              <p>
                {batch.reviews.length} mogelijke overeenkomsten beoordeeld. Personen zonder overeenkomst
                worden toegevoegd.
              </p>
              <div className="ad-note">
                <LockKeyhole size={20} />
                Nieuwe en gewijzigde profielen en ingelezen bronnen blijven privé tot u ze controleert.
              </div>
              <button className="btn primary" disabled={busy} onClick={() => void apply()}>
                {busy ? 'Opslaan…' : 'Toepassen op concept'}
              </button>
            </>
          )}
          <div className="ad-tools">
            {index > 0 && (
              <button className="btn" disabled={busy} onClick={() => setIndex(index - 1)}>
                Vorige keuze
              </button>
            )}
            <button
              className="btn"
              disabled={busy}
              onClick={() => {
                setBatch(undefined)
                setError('')
                setFile(undefined)
              }}
            >
              Annuleren
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
