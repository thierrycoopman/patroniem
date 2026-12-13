import { useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { workshop } from '../../locales/nl/workshop.ts'
import type { Dataset, Field } from '../codec.ts'
import { candidates } from '../operations.ts'
import { PersonCard } from './PeopleList.tsx'

const copy = workshop.matches
const pageSize = 8

export function MatchList({
  tree,
  other,
  choose,
}: {
  tree: Dataset
  other?: Dataset
  choose?: (a: Field, b: Field) => void
}) {
  const { matches, truncated } = useMemo(() => candidates(tree, other), [tree, other])
  const [limit, setLimit] = useState(pageSize)
  return (
    <>
      <h3>{copy.possible(matches.length, truncated)}</h3>
      <p>{copy.description}</p>
      {matches.slice(0, limit).map(({ left, right, reasonCode }) => (
        <div className="wk-match" key={left.id + ':' + left.line + ':' + right.id + ':' + right.line}>
          <strong>{copy.reasons[reasonCode]}</strong>
          <div className="wk-pair">
            <PersonCard tree={tree} person={left} />
            <PersonCard tree={other ?? tree} person={right} />
          </div>
          {choose && left.id && right.id && (
            <button type="button" className="btn" onClick={() => choose(left, right)}>
              {copy.compare} <ArrowRight size={16} />
            </button>
          )}
        </div>
      ))}
      {matches.length > limit && (
        <button type="button" className="btn" onClick={() => setLimit(limit + pageSize)}>
          {copy.more}
        </button>
      )}
      {truncated && <p>{copy.truncated}</p>}
    </>
  )
}
