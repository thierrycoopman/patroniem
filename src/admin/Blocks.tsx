import { useState } from 'react'
import { ArrowDown, ArrowUp, X, Plus } from 'lucide-react'
import type { Block, Site, Tree } from '../model'
import { blocks, personTypes } from '../blocks'
import { PeoplePicker, Field } from './fields'
import { ContentBlocks } from '../visitors'
import { project } from '../../server/publication'

export function BlockEditor({
  items,
  tree,
  site,
  change,
  page,
}: {
  items: Block[]
  tree: Tree
  site: Site
  change: (blocks: Block[]) => void
  page?: string
}) {
  const [preview, toggle] = useState(false)
  const [drag, setDrag] = useState<number>()
  const [type, choose] = useState('text')
  function choices(key: string) {
    switch (key) {
      case 'story':
        return tree.stories
      case 'collection':
        return site.collections
      case 'branch':
        return site.branches ?? []
      case 'source':
        return tree.sources
      case 'page':
        return site.pages.filter((p) => p.id !== page)
      default:
        return []
    }
  }
  function move(from: number, to: number) {
    const result = items.slice()
    result.splice(to, 0, ...result.splice(from, 1))
    change(result)
  }
  const view = preview ? project({ ...tree, site: { ...site, highlights: items } }) : null
  return (
    <div className="block-editor">
      {items.map((block, i) => {
        const options = choices(block.type)
        const name = blocks[block.type as keyof typeof blocks]
        function set(ref: string) {
          change(items.map((b, j) => (i === j ? { ...b, ref } : b)))
        }
        return (
          <div
            className="block-row"
            key={i + block.type}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              if (drag !== undefined) move(drag, i)
              setDrag(undefined)
            }}
          >
            <div className="ad-heading">
              <strong draggable onDragStart={() => setDrag(i)} onDragEnd={() => setDrag(undefined)}>
                {i + 1}. {name}
              </strong>
              <div className="ad-tools">
                <button
                  type="button"
                  className="ad-link"
                  disabled={!i}
                  aria-label={name + ' omhoog'}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp size={18} /> Omhoog
                </button>
                <button
                  type="button"
                  className="ad-link"
                  disabled={i === items.length - 1}
                  aria-label={name + ' omlaag'}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown size={18} /> Omlaag
                </button>
                <button
                  type="button"
                  className="ad-link"
                  aria-label={name + ' weghalen'}
                  title="Het verhaal, de bron of de persoon zelf blijft bestaan."
                  onClick={() => change(items.filter((_, j) => j !== i))}
                >
                  <X size={18} /> Weghalen
                </button>
              </div>
            </div>
            {personTypes.includes(block.type) ? (
              <PeoplePicker
                people={tree.people}
                title="Persoon"
                single
                selected={block.ref ? [block.ref] : []}
                change={(ids) => set(ids.at(-1) ?? '')}
              />
            ) : ['text', 'quote'].includes(block.type) ? (
              <Field label={name} rows={4} value={block.ref} onChange={set} />
            ) : ['collection', 'source', 'story', 'branch', 'page'].includes(block.type) ? (
              <label className="ad-field">
                {name} kiezen
                <select value={block.ref} onChange={(e) => set(e.target.value)}>
                  <option value="">Kies uit de lijst…</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : block.type === 'latest' ? (
              <Field
                label="Alleen verhalen uit deze rubriek"
                hint="Laat leeg om de recentste verhalen uit alle rubrieken te tonen."
                value={block.ref}
                onChange={set}
              />
            ) : null}
          </div>
        )
      })}
      {!items.length && <p>Er staan hier nog geen onderdelen.</p>}
      <div className="ad-controls">
        <select aria-label="Soort onderdeel" value={type} onChange={(e) => choose(e.target.value)}>
          {Object.entries(blocks).map(([v, title]) => (
            <option key={v} value={v}>
              {title}
            </option>
          ))}
        </select>
        <button
          className="btn"
          type="button"
          disabled={items.length >= 20}
          onClick={() => change([...items, { type, ref: '' }])}
        >
          <Plus size={17} />
          Onderdeel toevoegen
        </button>
      </div>
      <button type="button" className="ad-link" aria-expanded={preview} onClick={() => toggle(!preview)}>
        {preview ? 'Voorbeeld sluiten' : 'Voorbeeld van de onderdelen tonen'}
      </button>
      {view && (
        <div className="block-preview" inert>
          <p>
            Zo zien bezoekers deze onderdelen. Ontbreekt er iets? Dan is die persoon, die bron of dat verhaal
            nog privé.
          </p>
          <ContentBlocks tree={view} items={view.site.highlights ?? []} />
        </div>
      )}
    </div>
  )
}
