import { stringify } from 'yaml'
import type { Story, Tree } from '../model.ts'
import { editorText as text } from '../locales/nl/admin.ts'
import { validateArticleMeta } from '../shared/validate.ts'
import { readYaml } from './config.ts'

export function articleFile({
  title,
  category,
  date,
  people,
  branches,
  relatedSources,
  placements,
  text,
  format,
}: Story) {
  const body = format === 'markdown' ? text : text.replace(/([\\`*_[\]{}()<>#+.!~|-])/g, '\\$1')
  return (
    '---\n' +
    stringify({ title, category, date, people, branches, relatedSources, placements }) +
    '---\n' +
    body
  )
}
export function readArticle(raw: string, tree: Tree) {
  const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  if (!lines.startsWith('---\n')) throw Error(text.articleHeading)
  for (let at = 4; at <= lines.length;) {
    const newline = lines.indexOf('\n', at)
    const end = newline === -1 ? lines.length : newline
    if (lines.slice(at, end) === '---') return article(tree, lines.slice(4, at), lines.slice(end + 1))
    if (newline === -1) break
    at = newline + 1
  }
  throw Error(text.articleHeading)
}

function article(tree: Tree, frontmatter: string, body: string) {
  const meta: unknown = readYaml(frontmatter, 'article').toJS()
  validateArticleMeta(meta)
  for (const [ids, rows] of [
    [meta.people, tree.people],
    [meta.branches, tree.site.branches ?? []],
    [meta.relatedSources, tree.sources],
  ] as const) {
    const known = new Set(rows.map(({ id }) => id))
    if (ids?.some((id) => !known.has(id))) throw Error(text.articleReference)
  }
  for (const entry of meta.placements ?? []) {
    const targets = entry.type === 'story' ? tree.stories : tree.sources
    if (
      !targets.some((t) => t.id === entry.ref) ||
      (entry.type === 'source' && entry.detail && !tree.sources.some((s) => s.id === entry.detail))
    )
      throw Error(text.articleReference)
  }
  return {
    placements: meta.placements ?? [],
    title: meta.title,
    category: meta.category ?? '',
    date: meta.date ?? '',
    people: meta.people ?? [],
    branches: meta.branches ?? [],
    relatedSources: meta.relatedSources ?? [],
    format: 'markdown' as const,
    text: body,
  }
}
