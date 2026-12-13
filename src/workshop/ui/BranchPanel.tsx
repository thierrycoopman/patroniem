import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { formatWorkshopError, workshop } from '../../locales/nl/workshop.ts'
import { formatNumber } from '../../shared/format.ts'
import type { Dataset } from '../codec.ts'
import { convert } from '../export.ts'
import { branch, extract, type Direction } from '../operations.ts'
import { DiagnosticList } from './DiagnosticList.tsx'
import { download, downloadName } from './download.ts'
import { PeopleList, PersonCard } from './PeopleList.tsx'
import { PrivateCopy } from './PrivateCopy.tsx'

const copy = workshop.branch
const depths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, Infinity]

type Outcome =
  | {
      selection: object
      omittedCount: number
      omissions: ReturnType<typeof extract>['omissions']
      diagnostics: ReturnType<typeof convert>['diagnostics']
    }
  | { selection: object; error: string }

export function BranchPanel({ tree, filename }: { tree: Dataset; filename: string }) {
  const [startId, setStartId] = useState('')
  const [direction, setDirection] = useState<Direction>('ancestors')
  const [depth, setDepth] = useState(3)
  const [partners, setPartners] = useState(true)
  const [outcome, setOutcome] = useState<Outcome>()
  const start = tree.byId.get(startId)

  const selection = useMemo(() => {
    if (!start) return undefined
    try {
      return { ids: branch(tree, start.id, direction, depth, partners) }
    } catch (reason) {
      return { error: formatWorkshopError(reason) }
    }
  }, [tree, start, direction, depth, partners])
  const remaining = useMemo(
    () =>
      selection?.ids
        ? new Set(tree.people.filter(({ id }) => id && !selection.ids.has(id)).map(({ id }) => id))
        : new Set<string>(),
    [tree, selection],
  )
  const reply = outcome?.selection === selection ? outcome : undefined

  if (!start || !selection)
    return (
      <>
        <h2>{copy.choose}</h2>
        <PeopleList tree={tree} choose={({ id }) => setStartId(id)} />
      </>
    )

  const save = (ids: Set<string>, suffix: string) => {
    try {
      const result = extract(tree, ids)
      const conversion = convert(result)
      download(conversion.text, downloadName(filename, suffix))
      setOutcome({
        selection,
        omittedCount: result.omittedCount,
        omissions: result.omissions,
        diagnostics: conversion.diagnostics,
      })
    } catch (reason) {
      setOutcome({ selection, error: formatWorkshopError(reason) })
    }
  }

  return (
    <>
      <h2>{copy.title}</h2>
      <PersonCard tree={tree} person={start} clear={() => setStartId('')} />
      <div className="wk-pair">
        <label>
          {copy.direction}
          <select
            value={direction}
            onChange={(event) => setDirection(event.currentTarget.value as Direction)}
          >
            {Object.entries(copy.directions).map(([name, label]) => (
              <option value={name} key={name}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {copy.depth}
          <select value={depth} onChange={(event) => setDepth(Number(event.currentTarget.value))}>
            {depths.map((number) => (
              <option value={number} key={number}>
                {Number.isFinite(number) ? formatNumber(number) : copy.unlimited}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="wk-check">
        <input
          type="checkbox"
          checked={partners}
          onChange={(event) => setPartners(event.currentTarget.checked)}
        />
        {copy.partners}
      </label>
      {selection.ids ? (
        <>
          <h3>{copy.total(selection.ids.size)}</h3>
          <p>{copy.explanation}</p>
          <PrivateCopy scope={selection}>
            <button
              type="button"
              className="btn primary"
              onClick={() => save(selection.ids, copy.branchSuffix)}
            >
              <Download size={18} />
              {copy.save}
            </button>
            {remaining.size > 0 && (
              <button type="button" className="btn" onClick={() => save(remaining, copy.otherSuffix)}>
                {copy.saveOther(remaining.size)}
              </button>
            )}
          </PrivateCopy>
          {reply &&
            ('error' in reply ? (
              <p role="alert">{reply.error}</p>
            ) : (
              <div className="wk-note">
                <p role="status">{copy.saved}</p>
                {reply.omittedCount > 0 && <p>{copy.omissions(reply.omittedCount)}</p>}
                <DiagnosticList entries={reply.omissions} />
                <DiagnosticList entries={reply.diagnostics} />
              </div>
            ))}
          <PeopleList tree={tree} only={selection.ids} />
        </>
      ) : (
        <p role="alert">{selection.error}</p>
      )}
    </>
  )
}
