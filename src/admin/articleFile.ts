import { stringify } from 'yaml'
import type { Story, Tree } from '../model'
import { readYaml } from './config'
export function articleFile({ title, category, date, people, branches, relatedSources, text }: Story) {
  return '---\n' + stringify({ title, category, date, people, branches, relatedSources }) + '---\n' + text
}
export function readArticle(raw: string, tree: Tree) {
  const match = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .match(/^---\n([\s\S]+?)\n---\n([\s\S]*)$/)
  if (!match) throw Error('Kies een artikel met een titel tussen twee regels met drie streepjes.')
  const meta = readYaml(match[1], 'article').toJS()
  for (const [ids, rows] of [
    [meta.people, tree.people],
    [meta.branches, tree.site.branches ?? []],
    [meta.relatedSources, tree.sources],
  ] as [string[] | undefined, { id: string }[]][]) {
    if (ids?.some((id) => !rows.some((r) => r.id === id)))
      throw Error('Controleer de personen, takken en bronnen. Een koppeling ontbreekt op deze website.')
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
