import { useState } from 'react'
import type { Tree, Story, Placement } from '../model'
import { paragraphs } from '../shared/paragraphs'
import { simplify } from '../shared/format'
import { placementText as t } from '../locales/nl/admin'

export function Placements({
  story,
  tree,
  change,
  disabled,
}: {
  story: Story
  tree: Tree
  change: (patch: Partial<Story>) => void
  disabled: boolean
}) {
  const [editing, setEditing] = useState<number | null>(null)
  const [kind, setKind] = useState<Placement['type']>('source')
  const [filter, setFilter] = useState('')
  const [ref, setRef] = useState('')
  const [after, setAfter] = useState(0)
  const parts = paragraphs(story.text)
  const clampedAfter = Math.min(after, parts.length)
  const entries = story.placements ?? []
  const candidates = (kind === 'story' ? tree.stories : tree.sources).filter(
    (row) =>
      !row.withdrawn &&
      (kind !== 'story' || row.id !== story.id) &&
      simplify(row.title).includes(simplify(filter)),
  )
  function position(at: number, update: (value: number) => void) {
    return (
      <label className="ad-field">
        {t.position}
        <select value={Math.min(at, parts.length)} onChange={(e) => update(Number(e.target.value))}>
          <option value={0}>{t.start}</option>
          {parts.map((part, i) => (
            <option key={i} value={i + 1}>
              {t.after(i + 1)} · {part.slice(0, 55)}
            </option>
          ))}
        </select>
      </label>
    )
  }
  function replace(index: number, item: Placement) {
    change({ placements: entries.map((v, i) => (index === i ? item : v)) })
  }
  function move(index: number, offset: number) {
    const next = entries.slice()
    const other = index + offset
    ;[next[index], next[other]] = [next[other], next[index]]
    change({ placements: next })
    setEditing(other)
  }
  return (
    <details>
      <summary>
        {t.title} ({entries.length})
      </summary>
      <fieldset disabled={disabled} className="placement-list">
        <legend>{t.kind}</legend>
        <p>{t.help}</p>
        <div className="ad-grid">
          <label className="ad-field">
            {t.kind}
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value === 'story' ? 'story' : 'source')
                setRef('')
              }}
            >
              <option value="source">{t.source}</option>
              <option value="story">{t.story}</option>
            </select>
          </label>
          <label className="ad-field">
            {t.find}
            <input
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value)
                setRef('')
              }}
            />
          </label>
          <label className="ad-field">
            {t[kind]}
            <select value={ref} onChange={(e) => setRef(e.target.value)}>
              <option value="">{t.choose}</option>
              {candidates.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title}
                  {!row.approved ? ' · ' + t.private : ''}
                </option>
              ))}
            </select>
          </label>
          {position(clampedAfter, setAfter)}
        </div>
        <button
          type="button"
          className="btn"
          disabled={!ref || entries.length >= 500}
          onClick={() => {
            change({ placements: [...entries, { type: kind, ref, after: clampedAfter }] })
            setRef('')
          }}
        >
          {t.add}
        </button>
        {entries.map((item, i) => {
          const target = (item.type === 'source' ? tree.sources : tree.stories).find(
            (row) => row.id === item.ref,
          )
          return (
            <fieldset key={`${item.type}:${item.ref}:${i}`}>
              <legend>
                {i + 1}. {target?.title}
              </legend>
              <button
                type="button"
                className="btn"
                aria-expanded={editing === i}
                onClick={() => setEditing(editing === i ? null : i)}
              >
                {item.after ? t.after(item.after) : t.start} · {t.edit}
              </button>
              {editing === i && (
                <>
                  {position(item.after, (n) => replace(i, { ...item, after: n }))}
                  {item.type === 'source' && (
                    <label className="ad-field">
                      {t.detail}
                      <select
                        value={item.detail ?? ''}
                        onChange={(e) => replace(i, { ...item, detail: e.target.value || undefined })}
                      >
                        <option value="">{t.same}</option>
                        {tree.sources
                          .filter((s) => s.id !== item.ref && (!s.withdrawn || s.id === item.detail))
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                  <div className="ad-tools">
                    <button className="btn" type="button" disabled={!i} onClick={() => move(i, -1)}>
                      {t.up}
                    </button>
                    <button
                      className="btn"
                      type="button"
                      disabled={i === entries.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      {t.down}
                    </button>
                    <button
                      className="btn"
                      type="button"
                      onClick={() => {
                        setEditing(null)
                        change({ placements: entries.filter((_, index) => index !== i) })
                      }}
                    >
                      {t.remove}
                    </button>
                  </div>
                </>
              )}
            </fieldset>
          )
        })}
      </fieldset>
    </details>
  )
}
