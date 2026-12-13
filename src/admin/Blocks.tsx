import { adminCopy as copy } from '../locales/nl/admin'
import { useId, useState } from 'react'
import { ArrowDown, ArrowUp, X, Plus } from 'lucide-react'
import type { Block, BlockType, Site, Tree } from '../model'
import { blocks, personTypes } from '../blocks'
import { PeoplePicker, Field } from './fields'
import { ConfirmAction } from './ConfirmDialog'
import { adminText, settingsText } from '../locales/nl/admin'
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
  const [type, choose] = useState<BlockType>('text')
  const categoryId = useId()
  const categories = [...new Set(tree.stories.flatMap(({ category }) => (category ? [category] : [])))]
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
      <datalist id={categoryId}>
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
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
                  className="ad-icon"
                  disabled={!i}
                  aria-label={name + copy.raiseSuffix}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp size={18} />
                </button>
                <button
                  type="button"
                  className="ad-icon"
                  disabled={i === items.length - 1}
                  aria-label={name + copy.lowerSuffix}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown size={18} />
                </button>
                <ConfirmAction
                  className="ad-icon"
                  label={name + copy.removeSuffix}
                  title={settingsText.removeHeading}
                  description={settingsText.draftOnly}
                  disabled={!!page && items.length === 1}
                  onConfirm={() => change(items.filter((_, j) => j !== i))}
                >
                  <X size={18} />
                </ConfirmAction>
              </div>
            </div>
            {personTypes.includes(block.type) ? (
              <PeoplePicker
                people={tree.people}
                title={copy.person}
                selected={block.ref ? [block.ref] : []}
                change={(ids) => set(ids.at(-1) ?? '')}
              />
            ) : ['text', 'quote'].includes(block.type) ? (
              <Field label={name} rows={4} value={block.ref} onChange={set} />
            ) : ['collection', 'source', 'story', 'branch', 'page'].includes(block.type) ? (
              <label className="ad-field">
                {name} {copy.chooseSuffix}
                <select value={block.ref} onChange={(e) => set(e.target.value)}>
                  <option value="">{copy.selectOption}</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                      {'approved' in o && (!o.approved || o.withdrawn) ? ' · ' + adminText.private : ''}
                    </option>
                  ))}
                </select>
              </label>
            ) : block.type === 'latest' ? (
              <Field label={copy.allStoryCategories} value={block.ref} onChange={set} list={categoryId} />
            ) : null}
          </div>
        )
      })}
      <div className="ad-controls">
        <select
          aria-label={copy.blockType}
          value={type}
          onChange={(e) => choose(e.target.value as BlockType)}
        >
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
          {copy.addBlock}
        </button>
      </div>
      <button type="button" className="ad-link" aria-expanded={preview} onClick={() => toggle(!preview)}>
        {preview ? copy.closePreview : copy.blockPreview}
      </button>
      {view && (
        <div className="block-preview" inert>
          <p>{copy.approvedPreview}</p>
          <ContentBlocks tree={view} items={view.site.highlights ?? []} />
        </div>
      )}
    </div>
  )
}
