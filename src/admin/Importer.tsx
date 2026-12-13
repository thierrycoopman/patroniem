import { useState } from 'react'
import { Link } from 'react-router'
import { Check, LockKeyhole } from 'lucide-react'
import { t } from '../locale/index.ts'
import { rich } from '../locale/rich.tsx'
import type { Person, Source, Tree } from '../model'
import { readTree } from '../workshop/bridge'
import { readFile } from '../workshop/codec'
import { ancestryCycle } from './Edit'
import { applyRule, profileFrom, profileSuggestions } from './profile'
import { Field, individualName, lifetime, simplify, uniqueId, type Save } from './fields'

const fields = t.adminSite.importer.fields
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
  if (new Set(mapping.values()).size !== mapping.size) throw Error(t.adminSite.importer.errors.sameTarget)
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
  if (ancestryCycle([...local.values()])) throw Error(t.adminSite.importer.errors.ancestryCycle)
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
      <p>{t.adminSite.importer.difference.inFile(lifetime(person), person.birthPlace)}</p>
      <fieldset>
        <legend>{t.adminSite.importer.difference.question}</legend>
        <small>{t.adminSite.importer.difference.advice}</small>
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
            {t.adminSite.importer.difference.yes(
              [individualName(candidate), lifetime(candidate), candidate.birthPlace]
                .filter(Boolean)
                .join(' · '),
              review.matched.has(candidate.id),
            )}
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
          {t.adminSite.importer.difference.no}
        </label>
      </fieldset>
      {local && (
        <>
          {keys.length > 0 ? (
            <p>{t.adminSite.importer.difference.differs}</p>
          ) : (
            <p>{t.adminSite.importer.difference.same}</p>
          )}
          {keys.map((key) => (
            <fieldset key={key}>
              <legend>{fields[key]}</legend>
              {prior && (
                <small>{t.adminSite.importer.difference.previously(prior[key] || t.common.unknown)}</small>
              )}
              <p>{t.adminSite.importer.difference.current(local[key] || t.common.unknown)}</p>
              <label className="ad-check">
                <input
                  type="checkbox"
                  checked={take.includes(key)}
                  onChange={(event) => {
                    setTake(event.target.checked ? [...take, key] : take.filter((k) => k !== key))
                  }}
                />
                {t.adminSite.importer.difference.replace(person[key] ?? '')}
              </label>
            </fieldset>
          ))}
          <p>{t.adminSite.importer.difference.alwaysAdded}</p>
        </>
      )}
      <button className="btn primary" disabled={!id} onClick={() => decide({ id, take })}>
        {t.adminSite.importer.difference.next}
      </button>
      {!id && <small>{t.adminSite.importer.difference.chooseFirst}</small>}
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
      if (!source && sources.includes(key)) throw Error(t.adminSite.importer.errors.originExists)
      const text = await readFile(file)
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
      const digest = Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
      if (tree.imports?.some((item) => item.digest === digest))
        throw Error(t.adminSite.importer.errors.alreadyImported)
      const input = readTree(text)
      if (!input.people.length) throw Error(t.adminSite.importer.errors.noPeople)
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
      setError(reason instanceof Error ? reason.message : t.adminSite.importer.errors.unreadable)
    } finally {
      setReading(false)
    }
  }
  async function apply() {
    if (!batch || decisions.size !== batch.reviews.length) return
    try {
      const next = merge(tree, batch, decisions)
      await save(next, t.adminSite.importer.savedLabel(batch.name))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t.adminSite.importer.errors.failed)
    }
  }

  return (
    <div className="ad-form">
      <h2>{t.adminSite.importer.heading}</h2>
      {suggestions ? (
        <>
          <h3>{t.adminSite.importer.suggestions.heading}</h3>
          <p>{t.adminSite.importer.suggestions.intro}</p>
          {!suggestions.options.length && <p>{t.adminSite.importer.suggestions.none}</p>}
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
                {t.adminSite.importer.suggestions.adopt(entries.length, label)}
              </label>
              <small>{rule.path}</small>
              {entries.slice(0, 3).map((entry, n) => (
                <p key={n}>
                  {t.adminSite.importer.suggestions.entry(
                    individualName(entry.person),
                    entry.value || entry.date || entry.place,
                    entry.line,
                  )}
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
              {t.adminSite.importer.suggestions.next}
            </button>
            <button
              className="btn"
              onClick={() => {
                setSuggestions(undefined)
                setFile(undefined)
              }}
            >
              {t.adminSite.importer.stop}
            </button>
          </div>
        </>
      ) : !batch ? (
        <>
          <p>{t.adminSite.importer.start.intro}</p>
          <ol className="ad-steps">
            {t.adminSite.importer.start.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="ad-note">
            <LockKeyhole size={20} />
            <span>{t.adminSite.importer.start.privacyNote}</span>
          </p>
          <label className="ad-field">
            {t.adminSite.importer.start.chooseFile}
            <input
              type="file"
              accept=".ged,.gedcom,.gdz,.zip"
              disabled={reading}
              onChange={(e) => setFile(e.target.files?.[0])}
            />
          </label>
          <label className="ad-field">
            {t.adminSite.importer.start.origin}
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">{t.adminSite.importer.start.firstTime}</option>
              {sources.map((value) => (
                <option key={value} value={value}>
                  {t.adminSite.importer.start.newerVersion(value)}
                </option>
              ))}
            </select>
          </label>
          {!source && (
            <Field
              label={t.adminSite.importer.start.originName}
              hint={t.adminSite.importer.start.originNameHint}
              value={name}
              onChange={setName}
            />
          )}
          {source && <p>{t.adminSite.importer.start.newerVersionNote}</p>}
          {tree.importYaml && (
            <label className="ad-check">
              <input type="checkbox" checked={useProfile} onChange={(e) => setUseProfile(e.target.checked)} />
              {t.adminSite.importer.start.useProfile}
            </label>
          )}
          <button className="btn primary" disabled={!file || reading} onClick={() => void inspect()}>
            {reading ? t.adminSite.importer.start.reading : t.adminSite.importer.start.check}
          </button>
          {!file && <small>{t.adminSite.importer.start.chooseFirst}</small>}
          <p>
            {rich(t.adminSite.importer.start.workshop, {
              link: <Link to="/beheer/werkplaats">{t.adminSite.importer.start.workshopLink}</Link>,
            })}
          </p>
        </>
      ) : (
        <>
          <p>
            {t.adminSite.importer.review.contents(
              batch.name,
              batch.input.people.length,
              batch.input.sources.length,
            )}
          </p>
          {review ? (
            <>
              <p className="ad-progress" role="status">
                <strong>{t.adminSite.importer.review.progress(index + 1, batch.reviews.length)}</strong>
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
              <h3>{t.adminSite.importer.review.readyHeading}</h3>
              <p>
                {batch.reviews.length
                  ? t.adminSite.importer.review.reviewed(batch.reviews.length)
                  : t.adminSite.importer.review.nothingToReview}
              </p>
              <div className="ad-note">
                <LockKeyhole size={20} />
                {t.adminSite.importer.review.privacyNote}
              </div>
              <button className="btn primary" disabled={busy} onClick={() => void apply()}>
                <Check size={18} /> {busy ? t.common.busy : t.adminSite.importer.review.apply}
              </button>
            </>
          )}
          <div className="ad-tools">
            {index > 0 && (
              <button className="btn" disabled={busy} onClick={() => setIndex(index - 1)}>
                {t.adminSite.importer.review.previous}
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
              {t.adminSite.importer.stop}
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
