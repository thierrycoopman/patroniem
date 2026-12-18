import { adminCopy as copy, settingsText as text } from '../../locales/nl/admin'
import type { Site, Tree } from '../../model'
import { BlockEditor } from '../Blocks'
import { Field } from '../fields'

export function HomeTab({
  tree,
  site,
  update,
}: {
  tree: Tree
  site: Site
  update: (change: Partial<Site>) => void
}) {
  const homeSearch = site.home.find((block) => block.type === 'search')
  return (
    <>
      <Field label={copy.siteName} value={site.title} onChange={(title) => update({ title })} />
      <Field
        label={copy.searchHeading}
        value={homeSearch?.heading}
        onChange={(heading) =>
          update({ home: site.home.map((b) => (b.type === 'search' ? { ...b, heading } : b)) })
        }
      />
      <Field
        label={copy.brand}
        value={site.brand}
        hint={text.emptyBrand}
        onChange={(brand) => update({ brand: brand.trim() ? brand : undefined })}
      />
      <Field
        label={copy.introduction}
        rows={3}
        value={site.introduction}
        onChange={(introduction) => update({ introduction })}
      />
      <h3>{copy.homepageBlocks}</h3>
      <BlockEditor
        tree={tree}
        site={site}
        items={site.highlights ?? []}
        change={(highlights) => update({ highlights })}
      />
      <h3>{copy.featuredCollections}</h3>
      {site.collections.map((c) => {
        const selected = site.home.some((b) => b.type === 'collection' && b.collection === c.id)
        return (
          <label key={c.id} className="ad-check">
            <input
              type="checkbox"
              checked={selected}
              disabled={site.home.length >= 8 && !selected}
              onChange={(e) =>
                update({
                  home: e.target.checked
                    ? [...site.home, { type: 'collection', collection: c.id }]
                    : site.home.filter((b) => b.type !== 'collection' || b.collection !== c.id),
                })
              }
            />
            {c.title}
          </label>
        )
      })}
    </>
  )
}
