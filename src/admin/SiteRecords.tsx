import { adminCopy as copy } from '../locales/nl/admin'
import type { CollectionLayout, Site, Tree } from '../model'
import { effectiveCollectionId } from '../shared/collections'
import { settingsText as text } from '../locales/nl/admin'
import { BlockEditor } from './Blocks'
import { ConfirmAction } from './ConfirmDialog'
import { Field, PeoplePicker } from './fields'

type Props = { tree: Tree; site: Site; update: (patch: Partial<Site>) => void }
function hasBlockReference(site: Site, type: 'branch' | 'collection' | 'page', id: string) {
  return (
    (site.highlights ?? []).some((block) => block.type === type && block.ref === id) ||
    site.pages.some((page) => page.blocks.some((block) => block.type === type && block.ref === id))
  )
}

export function Branches({ tree, site, update }: Props) {
  return (
    <>
      <p>{copy.branchHint}</p>
      {(site.branches ?? []).map((b, i) => {
        const change = (patch: Partial<typeof b>) =>
          update({ branches: site.branches!.map((v, n) => (n === i ? { ...v, ...patch } : v)) })
        return (
          <details key={b.id}>
            <summary>{[b.title, b.place].filter(Boolean).join(' · ')}</summary>
            <Field label={copy.title} value={b.title} onChange={(title) => change({ title })} />
            <Field label={copy.place} value={b.place} onChange={(place) => change({ place })} />
            <Field
              label={copy.description}
              rows={3}
              value={b.description}
              onChange={(description) => change({ description })}
            />
            <PeoplePicker
              title={copy.rootPerson}
              people={tree.people}
              selected={b.root ? [b.root] : []}
              change={(ids) => change({ root: ids.at(-1) })}
            />
            <ConfirmAction
              title={text.removeBranch}
              description={text.draftOnly}
              disabled={
                tree.people.some((p) => p.branches?.includes(b.id)) ||
                tree.stories.some((story) => story.branches?.includes(b.id)) ||
                hasBlockReference(site, 'branch', b.id)
              }
              onConfirm={() => update({ branches: site.branches?.filter((v) => v.id !== b.id) })}
            >
              {copy.deleteEmptyBranch}
            </ConfirmAction>
          </details>
        )
      })}
      <button
        type="button"
        className="btn"
        onClick={() =>
          update({
            branches: [
              ...(site.branches ?? []),
              { id: 'tak-' + crypto.randomUUID(), title: copy.newBranch, place: '' },
            ],
          })
        }
      >
        {copy.addBranch}
      </button>
    </>
  )
}

export function Pages({ tree, site, update }: Props) {
  return (
    <>
      {site.pages.map((page, i) => {
        function setPage(value: Partial<Site['pages'][number]>) {
          update({ pages: site.pages.map((p, j) => (i === j ? { ...p, ...value } : p)) })
        }
        return (
          <fieldset key={page.id}>
            <legend>
              {copy.pagePrefix}
              {i + 1}
            </legend>
            <Field label={copy.pageTitle} value={page.title} onChange={(title) => setPage({ title })} />
            <Field
              label={copy.pageIntro}
              rows={4}
              value={page.introduction}
              onChange={(introduction) => setPage({ introduction })}
            />
            <BlockEditor
              items={page.blocks}
              change={(blocks) => setPage({ blocks })}
              page={page.id}
              tree={tree}
              site={site}
            />
            <ConfirmAction
              className="ad-link"
              title={text.removePage}
              description={text.draftOnly}
              disabled={
                hasBlockReference(site, 'page', page.id) ||
                (site.navigation.length === 1 && site.navigation[0] === 'page:' + page.id)
              }
              onConfirm={() =>
                update({
                  pages: site.pages.filter((p) => p.id !== page.id),
                  navigation: site.navigation.filter((target) => target !== 'page:' + page.id),
                })
              }
            >
              {copy.deletePage}
            </ConfirmAction>
          </fieldset>
        )
      })}
      <button
        type="button"
        className="btn"
        onClick={() => {
          const id = 'pagina-' + crypto.randomUUID().slice(0, 8)
          update({
            pages: [
              ...site.pages,
              {
                id,
                title: copy.newPage,
                blocks: [{ type: 'text', ref: '' }],
              },
            ],
            navigation: [...site.navigation, 'page:' + id],
          })
        }}
      >
        {copy.addPage}
      </button>
    </>
  )
}

export function Collections({ tree, site, update }: Props) {
  return (
    <>
      {site.collections.map((item, i) => (
        <div className="ad-grid" key={item.id}>
          <Field
            label={copy.name}
            value={item.title}
            onChange={(title) =>
              update({ collections: site.collections.map((c, j) => (i === j ? { ...c, title } : c)) })
            }
          />
          <label className="ad-field">
            {copy.layout}
            <select
              value={item.layout}
              onChange={(e) =>
                update({
                  collections: site.collections.map((c, j) =>
                    i === j ? { ...c, layout: e.target.value as CollectionLayout } : c,
                  ),
                })
              }
            >
              <option value="gallery">{copy.gallery}</option>
              <option value="list">{copy.list}</option>
            </select>
          </label>
          <ConfirmAction
            className="ad-link"
            title={text.removeCollection}
            description={text.draftOnly}
            disabled={
              tree.sources.some((source) => effectiveCollectionId(source, site.collections) === item.id) ||
              site.home.some((block) => block.type === 'collection' && block.collection === item.id) ||
              hasBlockReference(site, 'collection', item.id)
            }
            onConfirm={() => update({ collections: site.collections.filter(({ id }) => id !== item.id) })}
          >
            {copy.deleteEmptyCollection}
          </ConfirmAction>
        </div>
      ))}
      <button
        type="button"
        className="btn"
        onClick={() =>
          update({
            collections: [
              ...site.collections,
              {
                title: copy.newCollection,
                id: 'map-' + crypto.randomUUID().slice(0, 8),
                layout: 'gallery',
              },
            ],
          })
        }
      >
        {copy.addCollection}
      </button>
    </>
  )
}
