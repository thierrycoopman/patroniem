import type { Person } from '../model'
import type { Graph } from './graph'

export interface Branch {
  person: Person
  key: string
  parent?: Branch
  open: boolean
  branches: Branch[]
  remaining: number
  relativeCount: number
  repeated?: string
}

type Layout = {
  person: Person
  graph: Graph
  descendants: boolean
  initialGenerations: number
  expanded: Record<string, boolean>
  limits: Record<string, number>
}

function makeBranch(person: Person, key: string, parent?: Branch): Branch {
  return { person, key, parent, open: false, branches: [], remaining: 0, relativeCount: 0 }
}

function onPath(node: Branch, id: string) {
  for (let ancestor: Branch | undefined = node; ancestor; ancestor = ancestor.parent) {
    if (ancestor.person.id === id) return true
  }
  return false
}

export function branchLayout({ person, graph, descendants, initialGenerations, expanded, limits }: Layout) {
  const root = makeBranch(person, descendants ? 'kind' : 'ouder')
  const generations: Branch[][] = [[root]]
  const seen = new Map<string, string>()
  for (let depth = 0; depth < generations.length; depth++) {
    for (const node of generations[depth]) {
      const first = seen.get(node.person.id)
      if (first) {
        node.repeated = first
        continue
      }
      seen.set(node.person.id, node.key)
      const related = descendants ? graph.childrenOf(node.person) : graph.parentsOf(node.person)
      const relatives = related.filter((member) => !onPath(node, member.id))
      node.relativeCount = relatives.length
      node.open = expanded[node.key] ?? depth + 1 < initialGenerations
      if (!node.open || !relatives.length) continue

      node.branches = relatives
        .slice(0, limits[node.key] ?? 6)
        .map((member, index) => makeBranch(member, node.key + '-' + index, node))
      node.remaining = relatives.length - node.branches.length
      const next = (generations[depth + 1] ??= [])
      for (const branch of node.branches) next.push(branch)
    }
  }
  return { root, generations }
}
