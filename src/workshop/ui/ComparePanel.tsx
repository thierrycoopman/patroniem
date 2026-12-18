import { useState } from 'react'
import { workshop } from '../../locales/nl/workshop.ts'
import { parse, type Dataset } from '../codec.ts'
import { example } from '../example.ts'
import { combine } from '../operations.ts'
import { ChooseFile } from './ChooseFile.tsx'
import { DiagnosticList } from './DiagnosticList.tsx'
import { MatchList } from './MatchList.tsx'
import type { Apply } from './types.ts'

const copy = workshop.compare

export function ComparePanel({ tree, apply }: { tree: Dataset; apply: Apply }) {
  const [other, setOther] = useState<{ tree: Dataset; name: string }>()
  const [combinedFrom, setCombinedFrom] = useState<Dataset>()
  if (!other)
    return (
      <>
        <ChooseFile title={copy.open} onLoad={(data, name) => setOther({ tree: data, name })} />
        <button
          type="button"
          className="btn"
          onClick={() => {
            const data = parse(example.replace('12 MAY 1874', '23 JUN 1878').replace('Lokeren', 'Gent'))
            setOther({ tree: data, name: copy.exampleFilename })
          }}
        >
          {copy.example}
        </button>
      </>
    )

  const alreadyCombined = combinedFrom && tree !== combinedFrom
  const unavailable = alreadyCombined || tree.blocked || other.tree.blocked
  return (
    <>
      <h2>{other.name}</h2>
      <p>
        {copy.summary(
          other.tree.version,
          other.tree.people.length,
          other.tree.families.length,
          other.tree.issueCount,
        )}
      </p>
      <p>{copy.explanation(other.tree.people.length)}</p>
      <div className="wk-actions">
        <button
          type="button"
          className="btn primary"
          aria-disabled={!!unavailable}
          onClick={() => {
            if (unavailable) return
            if (apply(() => combine(tree, other.tree), copy.combined)) setCombinedFrom(tree)
          }}
        >
          {copy.combine}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setOther(undefined)
            setCombinedFrom(undefined)
          }}
        >
          {copy.replace}
        </button>
      </div>
      {alreadyCombined && (
        <>
          {tree.issueCount > tree.issues.length && (
            <p>{copy.summary(tree.version, tree.people.length, tree.families.length, tree.issueCount)}</p>
          )}
          <DiagnosticList entries={tree.issues} />
        </>
      )}
      <MatchList tree={tree} other={other.tree} />
    </>
  )
}
