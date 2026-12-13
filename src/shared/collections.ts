import type { Collection, Source } from '../model.ts'

export function effectiveCollectionId(
  source: Source,
  collections: readonly Collection[],
): string | undefined {
  if (source.collectionId) return collections.find(({ id }) => id === source.collectionId)?.id
  const layout = source.image || source.files?.some(({ view }) => !view.endsWith('.pdf')) ? 'gallery' : 'list'
  return (collections.find((collection) => collection.layout === layout) ?? collections[0])?.id
}
