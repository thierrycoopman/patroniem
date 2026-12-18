import { adminCopy as copy } from '../locales/nl/admin'
import { useId, useState, type ReactNode } from 'react'
import { X, Plus } from 'lucide-react'
import type { Block, BlockType, Site, Tree } from '../model'
import { blocks } from '../blocks'
import { PeoplePicker, Field } from './fields'
import { ConfirmAction } from './ConfirmDialog'
import { moveItem, ReorderControls } from './ReorderControls'
import { adminText, settingsText } from '../locales/nl/admin'
import { ContentBlocks } from '../visitors'
import { project } from '../shared/publication'
import { isPublished } from '../shared/visibility'
import * as t from '../locales/index.ts'

type BlockContext = {
  block: Block
  name: string
  tree: Tree
  site: Site
  page?: string
  categoryId: string
  set: (ref: string) => void
}

function renderPicker(
  { name, block, set }: BlockContext,
  options: ReadonlyArray<{ id: string; title: string; approved?: boolean; withdrawn?: boolean }>,
) {
  return (
    <label className="ad-field">
      {t.adminSite.blocks.choose(name)}
      <select value={block.ref} onChange={(e) => set(e.target.value)}>
        <option value="">{t.adminSite.blocks.chooseFromList}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.title}
            {'approved' in o && !isPublished({ approved: !!o.approved, withdrawn: o.withdrawn })
              ? ' · ' + adminText.private
              : ''}
          </option>
        ))}
      </select>
    </label>
  )
}

const renderPerson = ({ tree, block, set }: BlockContext) => (
  <PeoplePicker
    people={tree.people}
    title={copy.person}
    selected={block.ref ? [block.ref] : []}
    change={(ids) => set(ids.at(-1) ?? '')}
  />
)
const renderText = ({ name, block, set }: BlockContext) => (
  <Field label={name} rows={4} value={block.ref} onChange={set} />
)
const renderNone = () => null

const blockEditors: Record<BlockType, (context: BlockContext) => ReactNode> = {
  text: renderText,
  quote: renderText,
  latest: ({ block, set, categoryId }) => (
    <Field label={copy.allStoryCategories} value={block.ref} onChange={set} list={categoryId} />
  ),
  story: (ctx) => renderPicker(ctx, ctx.tree.stories),
  collection: (ctx) => renderPicker(ctx, ctx.site.collections),
  branch: (ctx) => renderPicker(ctx, ctx.site.branches ?? []),
  source: (ctx) => renderPicker(ctx, ctx.tree.sources),
  page: (ctx) =>
    renderPicker(
      ctx,
      ctx.site.pages.filter((p) => p.id !== ctx.page),
    ),
  person: renderPerson,
  family: renderPerson,
  tree: renderPerson,
  timeline: renderPerson,
  kinship: renderPerson,
  branches: renderNone,
  search: renderNone,
  names: renderNone,
  places: renderNone,
  statistics: renderNone,
}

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

  function move(from: number, to: number) {
    change(moveItem(items, from, to))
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
        const blockType = block.type as BlockType
        const name = blocks[blockType]
        const set = (ref: string) => change(items.map((b, j) => (i === j ? { ...b, ref } : b)))
        const renderField = blockEditors[blockType]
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
                <ReorderControls index={i} length={items.length} name={name} onMove={move} />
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
            {renderField?.({ block, name, tree, site, page, categoryId, set })}
          </div>
        )
      })}
      {!items.length && <p>{t.adminSite.blocks.empty}</p>}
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
          {t.adminSite.blocks.add}
        </button>
      </div>
      <button type="button" className="ad-link" aria-expanded={preview} onClick={() => toggle(!preview)}>
        {preview ? t.adminSite.blocks.hidePreview : t.adminSite.blocks.showPreview}
      </button>
      {view && (
        <div className="block-preview" inert>
          <p>{t.adminSite.blocks.previewNote}</p>
          <ContentBlocks tree={view} items={view.site.highlights ?? []} />
        </div>
      )}
    </div>
  )
}
