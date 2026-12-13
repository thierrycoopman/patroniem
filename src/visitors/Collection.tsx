import { Link } from 'react-router'
import { effectiveCollectionId } from '../shared/collections'
import { safeImageUrl } from '../shared/urls'
import type { Tree } from '../model'

export function Collection({ tree, id, titled = true }: { tree: Tree; id: string; titled?: boolean }) {
  const group = tree.site.collections.find((item) => item.id === id)
  const items = tree.sources.filter((source) => effectiveCollectionId(source, tree.site.collections) === id)
  if (!items.length || !group) return null
  return (
    <section className={titled ? 'shelf' : undefined}>
      {titled && <h2>{group.title}</h2>}
      <div className="tiles">
        {items.map((source) => {
          const image = group.layout === 'gallery' ? safeImageUrl(source.image) : undefined
          const detail = [source.date, source.place].filter(Boolean).join(' · ')
          return (
            <Link key={source.id} to={'/bron/' + encodeURIComponent(source.id)}>
              {image && <img src={image} alt="" loading="lazy" />}
              <strong>{source.title}</strong>
              {detail && <small>{detail}</small>}
            </Link>
          )
        })}
      </div>
    </section>
  )
}
