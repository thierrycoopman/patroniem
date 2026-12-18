import { useState } from 'react'
import { mediaText as text } from '../locales/nl/admin'
import type { Story, Tree } from '../model'
import { simplify } from '../shared/format'
import { branchLabel } from '../ui/familyPaths'
import { toggleId } from './editModel'
import { SearchBox } from './fields'

export function Related({
  tree,
  story,
  change,
}: {
  tree: Tree
  story: Story
  change: (patch: Partial<Story>) => void
}) {
  const [filter, set] = useState('')
  const [limit, setLimit] = useState(18)
  const selectedIds = story.relatedSources ?? []
  const selected = new Set(selectedIds)
  const linked = tree.sources.filter((source) => selected.has(source.id))
  const query = simplify(filter)
  const available = tree.sources.filter(
    (source) => !selected.has(source.id) && simplify(source.title).includes(query),
  )
  function checkbox(source: Tree['sources'][number], checked: boolean) {
    return (
      <label key={source.id} className="ad-check">
        <input
          type="checkbox"
          checked={checked}
          onChange={() => change({ relatedSources: toggleId(selectedIds, source.id) })}
        />
        {source.title}
      </label>
    )
  }
  return (
    <details>
      <summary>{text.connect}</summary>
      {!!linked.length && (
        <fieldset>
          <legend>{text.connectedSources}</legend>
          {linked.map((source) => checkbox(source, true))}
        </fieldset>
      )}
      <fieldset>
        <legend>{text.matchingSources}</legend>
        <SearchBox
          label={text.findSource}
          value={filter}
          change={(value) => {
            set(value)
            setLimit(18)
          }}
        />
        {available.slice(0, limit).map((source) => checkbox(source, false))}
        {available.length > limit && (
          <button className="btn" type="button" onClick={() => setLimit(limit + 18)}>
            {text.more}
          </button>
        )}
      </fieldset>
      <h3>{text.branches}</h3>
      {tree.site.branches?.map((b) => (
        <label key={b.id} className="ad-check">
          <input
            type="checkbox"
            checked={story.branches?.includes(b.id) ?? false}
            onChange={() => change({ branches: toggleId(story.branches ?? [], b.id) })}
          />
          {branchLabel(b)}
        </label>
      ))}
    </details>
  )
}
