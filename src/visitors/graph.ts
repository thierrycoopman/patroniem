import { useMemo } from 'react'
import { indexTree, type Graph } from '../family/graph'
import type { Person, Tree } from '../model'

const indexes = new WeakMap<Tree, Graph>()

export function useVisitorGraph(tree: Tree, workspace?: Graph) {
  return useMemo(() => {
    if (workspace) return workspace
    const existing = indexes.get(tree)
    if (existing) return existing
    const graph = indexTree(tree)
    indexes.set(tree, graph)
    return graph
  }, [tree, workspace])
}

export function personPlaces(person: Person, graph: Graph) {
  return [
    person.birthPlace,
    person.deathPlace,
    ...person.events
      .filter(({ sourceId }) => graph.isPrivate || !sourceId || graph.sources.has(sourceId))
      .map(({ place }) => place),
  ].filter(Boolean)
}
