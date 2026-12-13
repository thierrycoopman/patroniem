import { stringify } from 'yaml'
import type { Story, Tree } from '../model'
import { readYaml } from './config'
import { admin } from '../locale/nl/admin.ts'
export function articleFile({ title, category, date, people, branches, relatedSources, text }: Story) {
  return '---\n' + stringify({ title, category, date, people, branches, relatedSources }) + '---\n' + text
}
export function readArticle(raw: string, tree: Tree) {
  const match = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .match(/^---\n([\s\S]+?)\n---\n([\s\S]*)$/)
  if (!match) throw Error(admin.article.noHeader)
  const meta = readYaml(match[1], 'article').toJS()
  for (const [ids, rows] of [
    [meta.people, tree.people],
    [meta.branches, tree.site.branches ?? []],
    [meta.relatedSources, tree.sources],
  ] as [string[] | undefined, { id: string }[]][]) {
    if (ids?.some((id) => !rows.some((r) => r.id === id))) throw Error(admin.article.missingLink)
  }
  return {
    title: meta.title,
    category: meta.category ?? '',
    date: meta.date ?? '',
    people: meta.people ?? [],
    branches: meta.branches ?? [],
    relatedSources: meta.relatedSources ?? [],
    format: 'markdown' as const,
    text: match[2],
  }
}
