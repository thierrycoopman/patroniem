import type { Story, Tree } from '../model'
import { safeImageUrl } from '../shared/urls'

/** Only call with the visitor projection. Never persist a copy of the derived URL. */
export function storyCover(story: Story, tree: Tree) {
  const cover = safeImageUrl(story.image)
  if (cover) return cover
  for (const item of story.placements ?? []) {
    if (item.type !== 'source') continue
    const image =
      (item.detail && safeImageUrl(tree.sources.find((s) => s.id === item.detail)?.image)) ||
      safeImageUrl(tree.sources.find((s) => s.id === item.ref)?.image)
    if (image) return image
  }
}
