import { useState } from 'react'
import { workshop } from '../../locales/nl/workshop.ts'
import { all, content, first, isPointer, type Dataset, type Field } from '../codec.ts'
import { mergePeople, splitPerson } from '../operations.ts'
import { MatchList } from './MatchList.tsx'
import { displayName, PeopleList, PersonCard, RawField } from './PeopleList.tsx'
import type { Apply } from './types.ts'

const copy = workshop.identity
const privateTags = new Set(['_LIVING', '_LIV', '_PRIVATE', 'RESN', '_RESN'])

function personFieldSummary(field: Field, tree: Dataset) {
  const title = copy.fields[field.tag as keyof typeof copy.fields] ?? copy.unrecognisedField
  let value = ''
  if (field.tag === 'FAMS' || field.tag === 'FAMC') {
    const family = tree.byId.get(field.value)
    if (family?.tag === 'FAM')
      value = [...all(family, 'HUSB'), ...all(family, 'WIFE')]
        .flatMap((link) => {
          const person = tree.byId.get(link.value)
          return person?.tag === 'INDI' ? [displayName(person, tree)] : []
        })
        .join(' · ')
  } else if (isPointer(field.value)) {
    const target = tree.byId.get(field.value)
    value = target?.tag === 'INDI' ? displayName(target, tree) : content(first(target, 'TITL'), tree.version)
  } else if (!privateTags.has(field.tag)) {
    value = [
      content(field, tree.version),
      content(first(field, 'DATE'), tree.version),
      content(first(field, 'PLAC'), tree.version),
    ]
      .filter(Boolean)
      .join(' · ')
      .replace(/\s+/gu, ' ')
      .trim()
    if (field.tag === 'NAME') value = value.replaceAll('/', '')
  }
  return value ? title + ' · ' + value : title
}

type Selection = { tree: Dataset; first: Field; second?: Field }

export function MergeSplitPanel({ tree, apply, split }: { tree: Dataset; apply: Apply; split: boolean }) {
  const [selection, setSelection] = useState<Selection>()
  const reset = () => setSelection(undefined)
  if (!selection)
    return (
      <>
        <h2>{split ? copy.splitTitle : copy.mergeTitle}</h2>
        {!split && (
          <MatchList tree={tree} choose={(first, second) => setSelection({ tree, first, second })} />
        )}
        <h3>{copy.choose}</h3>
        <PeopleList tree={tree} choose={(first) => setSelection({ tree, first })} />
      </>
    )

  const { first: person, second } = selection
  const stale = selection.tree !== tree
  if (split) return <SplitPerson tree={tree} person={person} apply={apply} reset={reset} stale={stale} />

  return (
    <>
      <h2>{second ? copy.confirm : copy.chooseSecond}</h2>
      <div className="wk-pair">
        <PersonCard tree={selection.tree} person={person} clear={reset} />
        {second && !stale && (
          <PersonCard tree={tree} person={second} clear={() => setSelection({ tree, first: person })} />
        )}
      </div>
      {second || stale ? (
        <>
          <p>{stale || !second ? copy.availableAgain : copy.mergeExplanation(person.id, second.id)}</p>
          <div className="wk-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                if (stale || !second) reset()
                else apply(() => mergePeople(tree, person.id, second.id), copy.merged)
              }}
            >
              {stale ? copy.startAgain : copy.merge}
            </button>
            <button type="button" className="btn" onClick={reset}>
              {copy.cancel}
            </button>
          </div>
        </>
      ) : (
        <PeopleList
          tree={tree}
          choose={(next) => setSelection({ tree, first: person, second: next })}
          omit={person}
        />
      )}
    </>
  )
}

function SplitPerson({
  tree,
  person,
  apply,
  reset,
  stale,
}: {
  tree: Dataset
  person: Field
  apply: Apply
  reset: () => void
  stale: boolean
}) {
  const [name, setName] = useState('')
  const [chosen, setChosen] = useState(new Set<number>())
  const primaryName = first(person, 'NAME')

  function toggle(index: number, checked: boolean) {
    setChosen((previous) => {
      const next = new Set(previous)
      if (checked) next.add(index)
      else next.delete(index)
      return next
    })
  }

  return (
    <>
      <h2>{copy.splitFields}</h2>
      <PersonCard tree={tree} person={tree.byId.get(person.id) ?? person} clear={reset} />
      <div hidden={stale}>
        <label>
          {copy.secondName}
          <input
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            placeholder={copy.namePlaceholder}
          />
        </label>
        <p>{copy.splitExplanation}</p>
        {person.children.map((item, index) => {
          const locked = privateTags.has(item.tag) || item === primaryName
          return (
            <div className="wk-split-field" key={item.tag + ':' + item.line + ':' + index}>
              <label className="wk-check">
                <input
                  type="checkbox"
                  disabled={locked}
                  checked={chosen.has(index)}
                  onChange={(event) => toggle(index, event.currentTarget.checked)}
                />
                <span>{personFieldSummary(item, tree)}</span>
              </label>
              <RawField field={item} summary={copy.rawField} />
            </div>
          )
        })}
      </div>
      {stale && <p>{copy.availableAgain}</p>}
      <button
        type="button"
        disabled={!stale && (!name.trim() || !chosen.size)}
        className="btn primary"
        onClick={() => {
          if (stale) reset()
          else apply(() => splitPerson(tree, person.id, name, chosen), copy.splitDone)
        }}
      >
        {stale ? copy.startAgain : copy.split}
      </button>
    </>
  )
}
