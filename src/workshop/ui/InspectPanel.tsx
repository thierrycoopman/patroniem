import { useState } from 'react'
import { formatWorkshopError, workshop } from '../../locales/nl/workshop.ts'
import { formatNumber } from '../../shared/format.ts'
import type { Dataset } from '../codec.ts'
import { repair } from '../operations.ts'
import { DiagnosticList } from './DiagnosticList.tsx'
import { PeopleList } from './PeopleList.tsx'
import type { Apply } from './types.ts'

const copy = workshop.inspect

export function InspectPanel({ tree, apply }: { tree: Dataset; apply: Apply }) {
  const [preview, setPreview] = useState<{ source: Dataset; result: Dataset }>()
  const [error, setError] = useState('')
  const fixed = preview?.source === tree ? preview.result : undefined

  function prepare() {
    setError('')
    try {
      setPreview({ source: tree, result: repair(tree) })
    } catch (reason) {
      setError(formatWorkshopError(reason))
    }
  }

  return (
    <>
      <h2>{copy.title}</h2>
      <p>
        {copy.summary(
          tree.lines,
          tree.families.length,
          tree.records.filter(({ tag }) => tag === 'SOUR').length,
        )}
      </p>
      <div className="wk-note">
        <strong>{copy.issues(tree.issueCount)}</strong>
        <p>{copy.description}</p>
        <DiagnosticList entries={tree.issues} open />
        {!!tree.extensions.size && (
          <details>
            <summary>{copy.extensions(tree.extensions.size)}</summary>
            <p>
              {Array.from(tree.extensions, ([key, count]) => key + ' × ' + formatNumber(count)).join(' · ')}
            </p>
          </details>
        )}
        {(tree.canRepair || preview) && (
          <>
            <button
              type="button"
              className={'btn' + (fixed && fixed.lines !== tree.lines ? ' primary' : '')}
              aria-disabled={!tree.canRepair || (!!fixed && fixed.lines === tree.lines)}
              onClick={() => {
                if (!tree.canRepair) return
                if (!fixed) prepare()
                else if (fixed.lines !== tree.lines) apply(() => fixed, copy.repaired)
              }}
            >
              {fixed && fixed.lines !== tree.lines ? copy.add(fixed.lines - tree.lines) : copy.findRepairs}
            </button>
            {fixed && fixed.lines === tree.lines && <p>{copy.noneNeeded}</p>}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <h3>{copy.people}</h3>
      <PeopleList tree={tree} />
    </>
  )
}
