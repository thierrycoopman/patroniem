import { adminCopy as copy } from '../locales/nl/admin'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { LockKeyhole } from 'lucide-react'
import type { Tree } from '../model'
import { readTree } from '../workshop/bridge'
import { parse, readInput } from '../workshop/codec'
import { sha256Hex } from '../shared/hash'
import { formatNumber } from '../shared/format'
import { formatWorkshopError } from '../locales/nl/workshop'
import { ConfirmAction } from './ConfirmDialog'
import { useUnsavedGuard } from './useUnsavedGuard'
import { merge, prepare, type Baseline, type Batch, type Decision, type Hints } from './merge'
import { applyRules, profileFrom, profileSuggestions } from './profile'
import { Field, individualName, type Save } from './fields'
import { Difference } from './ImportReview'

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
  const running = useRef(false)
  const guard = useUnsavedGuard(!!file || !!batch || !!suggestions)
  const used = new Set([
    ...(batch?.confirmed.values() ?? []),
    ...[...decisions].filter(([id]) => id !== review?.person.id).map(([, decision]) => decision.id),
  ])
  function reset() {
    setBatch(undefined)
    setSuggestions(undefined)
    setDecisions(new Map())
    setError('')
    setFile(undefined)
  }
  const sources = [...new Set(tree.imports?.map((item) => item.name))]
  async function inspect() {
    if (!file || running.current) return
    running.current = true
    setReading(true)
    setError('')
    try {
      const key = source || name.trim() || file.name
      if (!source && sources.includes(key)) throw Error(copy.existingResearcher)
      const { text: contents, encoding } = await readInput(file)
      const digest = await sha256Hex(new TextEncoder().encode(contents))
      if (tree.imports?.some((item) => item.digest === digest)) throw Error(copy.repeatImport)
      const dataset = parse(contents)
      const input = readTree(dataset)
      if (!input.people.length) throw Error(copy.noPeople)
      const prior = tree.imports?.findLast(
        (item): item is Baseline => item.name === key && item.people !== undefined,
      )
      if (tree.importYaml && useProfile) {
        const profile = profileFrom(tree.importYaml)
        const { options, hints } = profileSuggestions(profile, dataset, encoding, input.people)
        setAccepted([])
        setSuggestions({ input, options, key, digest, prior, hints })
      } else setBatch(prepare(tree, input, digest, key, prior))
      setIndex(0)
      setDecisions(new Map())
    } catch (reason) {
      setError(formatWorkshopError(reason, copy.importFailed))
    } finally {
      running.current = false
      setReading(false)
    }
  }
  async function apply() {
    if (!batch || decisions.size !== batch.reviews.length || busy || running.current) return
    running.current = true
    try {
      const next = merge(tree, batch, decisions)
      if (await save(next, copy.importedPrefix + batch.name)) reset()
    } catch (reason) {
      setError(formatWorkshopError(reason, copy.checkContents))
    } finally {
      running.current = false
    }
  }

  return (
    <div className="ad-form">
      {guard.dialog}
      <h2>{copy.updateFamilyTree}</h2>
      {suggestions ? (
        <>
          <h3>{copy.profileSuggestions}</h3>
          <p>{copy.chooseRules}</p>
          {!suggestions.options.length && <p>{copy.noRules}</p>}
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
                {entries.length} {copy.ruleOccurrences}
                {label.toLowerCase()} {copy.applyRule}
              </label>
              <details>
                <summary>{copy.technicalDetails}</summary>
                <code>{rule.path}</code>
              </details>
              {entries.slice(0, 3).map((entry, n) => (
                <p key={n}>
                  {individualName(entry.person)} · {entry.value || entry.date || entry.place}{' '}
                  {copy.lineNumberPrefix} {entry.line}
                </p>
              ))}
            </fieldset>
          ))}
          <div className="ad-tools">
            <button
              className="btn primary"
              onClick={() => {
                const { input, options, digest, key, prior, hints } = suggestions
                const people = applyRules(
                  input.people,
                  accepted.map((i) => options[i]),
                )
                setBatch(prepare(tree, { ...input, people }, digest, key, prior, hints))
                setSuggestions(undefined)
              }}
            >
              {copy.compare}
            </button>
            <ConfirmAction title={copy.stopImport} description={copy.stopImportDetails} onConfirm={reset}>
              {copy.cancel}
            </ConfirmAction>
          </div>
        </>
      ) : !batch ? (
        <>
          <p>{copy.importIntro}</p>
          <label className="ad-field">
            {copy.pickGedcom}
            <input
              type="file"
              accept=".ged,.gedcom,.gdz,.zip"
              disabled={reading}
              onChange={(e) => {
                if (e.target.files?.[0]) setFile(e.target.files[0])
              }}
            />
          </label>
          <label className="ad-field">
            {copy.provenance}
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">{copy.newImportLineage}</option>
              {sources.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          {!source && (
            <Field
              label={copy.importLineageName}
              hint={copy.importLineageHint}
              value={name}
              onChange={setName}
            />
          )}
          {source && <p>{copy.sameLineageHint}</p>}
          {tree.importYaml && (
            <label className="ad-check">
              <input type="checkbox" checked={useProfile} onChange={(e) => setUseProfile(e.target.checked)} />
              {copy.showProfileSuggestions}
            </label>
          )}
          <button className="btn primary" disabled={!file || reading} onClick={() => void inspect()}>
            {reading ? copy.checkingFile : copy.checkFile}
          </button>
          <Link to="/beheer/werkplaats">{copy.standaloneWorkshop}</Link>
        </>
      ) : (
        <>
          <p>
            {batch.name} · {formatNumber(batch.input.people.length)} {copy.peopleAndSources}{' '}
            {formatNumber(batch.input.sources.length)} {copy.sourceCount}
          </p>
          {review ? (
            <>
              <small>
                {copy.potentialMatch}
                {index + 1} {copy.ofCount}
                {batch.reviews.length}
              </small>
              <Difference
                key={review.person.id}
                review={review}
                choice={decisions.get(review.person.id)}
                used={used}
                decide={(decision) => {
                  setDecisions(new Map(decisions).set(review.person.id, decision))
                  setIndex(index + 1)
                  setError('')
                }}
              />
            </>
          ) : (
            <>
              <h3>{copy.summary}</h3>
              <p>
                {batch.reviews.length} {copy.allMatchesReviewed}
              </p>
              <div className="ad-note">
                <LockKeyhole size={20} />
                {copy.importPrivacy}
              </div>
              <button className="btn primary" disabled={busy} onClick={() => void apply()}>
                {busy ? copy.saving : copy.applyToDraft}
              </button>
            </>
          )}
          <div className="ad-tools">
            {index > 0 && (
              <button className="btn" disabled={busy} onClick={() => setIndex(index - 1)}>
                {copy.previousChoice}
              </button>
            )}
            <ConfirmAction
              title={copy.stopImport}
              description={copy.stopImportDetails}
              disabled={busy}
              onConfirm={reset}
            >
              {copy.cancel}
            </ConfirmAction>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
