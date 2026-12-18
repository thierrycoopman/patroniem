import { adminCopy as copy } from '../locales/nl/admin'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Check, LockKeyhole } from 'lucide-react'
import type { Tree } from '../model'
import { readTree } from '../workshop/bridge'
import { readInput } from '../workshop/browser'
import { parse } from '../workshop/codec'
import { sha256Hex } from '../shared/hash'
import * as t from '../locales/index.ts'
import { rich } from '../locales/rich.tsx'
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
              <details>
                <summary>{copy.technicalDetails}</summary>
                <code>{rule.path}</code>
              </details>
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
              onChange={(e) => {
                const picked = e.target.files?.[0]
                e.target.value = ''
                if (picked) setFile(picked)
              }}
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
          <button
            type="button"
            className="btn primary"
            disabled={!file || reading}
            onClick={() => void inspect()}
          >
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
