import { useState } from 'react'
import { Link } from 'react-router'
import { Check, LockKeyhole } from 'lucide-react'
import { nl } from '../nl'
import type { Person, Source, Tree } from '../model'
import { readTree } from '../workshop/bridge'
import { readFile } from '../workshop/codec'
import { ancestryCycle } from './Edit'
import { applyRule, profileFrom, profileSuggestions } from './profile'
import { Field, individualName, lifetime, simplify, uniqueId, type Save } from './fields'

const fields = {
  first: 'Voornamen',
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
    throw Error(
      'U hebt twee personen uit het bestand aan dezelfde persoon in Patroniem gekoppeld. Ga terug met Vorige keuze en pas één van beide aan.',
    )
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
    throw Error(
      'Met deze keuzes zou iemand zijn eigen voorouder worden. Ga terug met Vorige keuze en kijk na wie u aan wie hebt gekoppeld. Er is niets opgeslagen.',
    )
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
        In het bestand: {lifetime(person)} · {person.birthPlace || 'geboorteplaats onbekend'}
      </p>
      <fieldset>
        <legend>Staat deze persoon al in Patroniem?</legend>
        <small>
          Vergelijk de jaartallen en de plaats. Twijfelt u? Kies dan de laatste keuze: liever twee fiches die
          u later samenvoegt dan twee mensen op één fiche.
        </small>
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
            Ja, dit is{' '}
            {[individualName(candidate), lifetime(candidate), candidate.birthPlace]
              .filter(Boolean)
              .join(' · ')}
            {review.matched.has(candidate.id) && ' (zelfde kenmerk als bij de vorige keer inlezen)'}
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
          Nee, dit is iemand anders. Voeg toe als nieuwe persoon.
        </label>
      </fieldset>
      {local && (
        <>
          {keys.length > 0 ? (
            <p>
              Het bestand zegt hier en daar iets anders dan Patroniem. Vink aan wat u uit het bestand wilt
              overnemen. Wat u niet aanvinkt, blijft zoals het is.
            </p>
          ) : (
            <p>De gegevens in het bestand zijn dezelfde als in Patroniem. Er valt niets te kiezen.</p>
          )}
          {keys.map((key) => (
            <fieldset key={key}>
              <legend>{fields[key]}</legend>
              {prior && <small>Bij de vorige keer inlezen: {prior[key] || nl.unknown}</small>}
              <p>Nu in Patroniem: {local[key] || nl.unknown}</p>
              <label className="ad-check">
                <input
                  type="checkbox"
                  checked={take.includes(key)}
                  onChange={(event) => {
                    setTake(event.target.checked ? [...take, key] : take.filter((k) => k !== key))
                  }}
                />
                Vervangen door de waarde uit het bestand: {person[key]}
              </label>
            </fieldset>
          ))}
          <p>
            Nieuwe familiebanden, andere namen en gebeurtenissen uit het bestand komen er altijd bij. De fiche
            wordt privé tot u ze hebt nagekeken.
          </p>
        </>
      )}
      <button className="btn primary" disabled={!id} onClick={() => decide({ id, take })}>
        Keuze opslaan en volgende
      </button>
      {!id && <small>Maak eerst een keuze hierboven.</small>}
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
        throw Error(
          'Er bestaat al een herkomst met deze naam. Kies die in de lijst hierboven, of geef een andere naam.',
        )
      const text = await readFile(file)
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
      const digest = Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
      if (tree.imports?.some((item) => item.digest === digest))
        throw Error('Precies dit bestand hebt u al eens ingelezen. Er is niets gewijzigd.')
      const input = readTree(text)
      if (!input.people.length)
        throw Error('In dit bestand staan geen personen. Controleer of u het juiste bestand hebt gekozen.')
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
      setError(
        reason instanceof Error
          ? reason.message
          : 'Dit bestand kan niet worden gelezen. Kies een GEDCOM-bestand (.ged) uit uw stamboomprogramma.',
      )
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
      setError(
        reason instanceof Error ? reason.message : 'Het inlezen is niet gelukt. Er is niets opgeslagen.',
      )
    }
  }

  return (
    <div className="ad-form">
      <h2>Stamboombestand inlezen</h2>
      {suggestions ? (
        <>
          <h3>Voorstellen uit uw inleesprofiel</h3>
          <p>
            Uw inleesprofiel herkent extra gegevens in dit bestand. Vink aan wat u wilt overnemen. Elk
            voorstel geldt voor alle vermeldingen die gevonden zijn. De betrokken fiches blijven privé tot u
            ze hebt nagekeken.
          </p>
          {!suggestions.options.length && (
            <p>In dit bestand is niets gevonden waarop uw regels van toepassing zijn.</p>
          )}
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
                {entries.length} {entries.length === 1 ? 'vermelding' : 'vermeldingen'} overnemen als{' '}
                {label.toLowerCase()}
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
              Verder naar vergelijken
            </button>
            <button
              className="btn"
              onClick={() => {
                setSuggestions(undefined)
                setFile(undefined)
              }}
            >
              Stoppen zonder iets te wijzigen
            </button>
          </div>
        </>
      ) : !batch ? (
        <>
          <p>
            Houdt u of een familielid de stamboom bij in een ander programma? Bewaar hem daar als
            GEDCOM-bestand (.ged), het formaat dat alle stamboomprogramma’s kennen, en lees dat bestand hier
            in.
          </p>
          <ol className="ad-steps">
            <li>Patroniem vergelijkt het bestand met wat er al staat.</li>
            <li>Lijkt iemand al in Patroniem te staan? Dan beslist u zelf, persoon per persoon.</li>
            <li>Pas op het einde slaat u op. Tot dan verandert er niets.</li>
          </ol>
          <p className="ad-note">
            <LockKeyhole size={20} />
            <span>
              Alles wat u inleest, blijft privé tot u het hebt nagekeken. Overgenomen worden: personen,
              familiebanden, gebeurtenissen en bronnen. Foto’s en notities blijven in uw eigen programma:
              bewaar het oorspronkelijke bestand dus goed.
            </span>
          </p>
          <label className="ad-field">
            Kies het stamboombestand op uw computer
            <input
              type="file"
              accept=".ged,.gedcom,.gdz,.zip"
              disabled={reading}
              onChange={(e) => setFile(e.target.files?.[0])}
            />
          </label>
          <label className="ad-field">
            Van wie of uit welk programma komt dit bestand?
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">Het is de eerste keer dat ik hiervan iets inlees</option>
              {sources.map((value) => (
                <option key={value} value={value}>
                  Een nieuwere versie van: {value}
                </option>
              ))}
            </select>
          </label>
          {!source && (
            <Field
              label="Geef deze herkomst een naam (mag leeg blijven)"
              hint="Bijvoorbeeld ‘Stamboom van tante Lea’. Leest u later een nieuwere versie in, dan herkent Patroniem wat er veranderd is. Laat u dit leeg, dan gebruiken we de bestandsnaam."
              value={name}
              onChange={setName}
            />
          )}
          {source && (
            <p>
              Kies dit alleen voor een nieuwere versie van dezelfde stamboom uit hetzelfde programma.
              Patroniem toont dan alleen wat er veranderd is. Personen die in het nieuwe bestand ontbreken,
              blijven in Patroniem staan.
            </p>
          )}
          {tree.importYaml && (
            <label className="ad-check">
              <input type="checkbox" checked={useProfile} onChange={(e) => setUseProfile(e.target.checked)} />
              Voor gevorderden: ook de voorstellen uit mijn inleesprofiel bekijken
            </label>
          )}
          <button className="btn primary" disabled={!file || reading} onClick={() => void inspect()}>
            {reading ? 'Even geduld, het bestand wordt gelezen…' : 'Bestand controleren'}
          </button>
          {!file && <small>Kies eerst een bestand.</small>}
          <p>
            Wilt u het bestand eerst rustig bekijken zonder iets te wijzigen?{' '}
            <Link to="/beheer/werkplaats">Open de GEDCOM-werkplaats</Link>
          </p>
        </>
      ) : (
        <>
          <p>
            In ‘{batch.name}’ staan {batch.input.people.length.toLocaleString('nl-BE')} personen en{' '}
            {batch.input.sources.length.toLocaleString('nl-BE')} bronnen.
          </p>
          {review ? (
            <>
              <p className="ad-progress" role="status">
                <strong>
                  Persoon {index + 1} van {batch.reviews.length} om na te kijken
                </strong>
                <progress max={batch.reviews.length} value={index} />
              </p>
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
              <h3>Klaar om op te slaan</h3>
              <p>
                {batch.reviews.length
                  ? 'U hebt ' +
                    batch.reviews.length +
                    (batch.reviews.length === 1 ? ' persoon' : ' personen') +
                    ' nagekeken. De andere personen uit het bestand zijn nieuw, of ongewijzigd sinds de vorige keer.'
                  : 'U hoeft niets na te kijken. Wie nog niet in Patroniem staat, komt erbij als nieuwe fiche. Wie ongewijzigd is sinds de vorige keer, blijft zoals hij is.'}
              </p>
              <div className="ad-note">
                <LockKeyhole size={20} />
                Nieuwe en gewijzigde fiches en de ingelezen bronnen blijven privé tot u ze hebt nagekeken.
                Bezoekers merken dus nog niets.
              </div>
              <button className="btn primary" disabled={busy} onClick={() => void apply()}>
                <Check size={18} /> {busy ? nl.busy : 'Toevoegen aan het concept'}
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
              Stoppen zonder iets te wijzigen
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
