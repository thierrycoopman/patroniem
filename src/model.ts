import type { BlockType } from './blocks'

export type { BlockType } from './blocks'

export interface Person {
  id: string
  first: string
  last: string
  sex: 'M' | 'F' | 'U'
  birth: string
  death: string
  birthPlace: string
  deathPlace: string
  branches?: string[]
  parents: string[]
  partners: string[]
  status: 'living' | 'unknown' | 'deceased'
  private: boolean
  /** Withdrawn records stay in the draft for provenance but are never published. */
  withdrawn?: boolean
  photo?: string
  occupation?: string
  bio?: string
  aliases?: string[]
  events: { type: string; date: string; place: string; sourceId?: string; description?: string }[]
}
export type MediaFile = { original?: string; view: string; caption: string }
export type Block = { type: BlockType; ref: string }
export interface Source {
  files?: MediaFile[]
  collectionId?: string
  id: string
  title: string
  date: string
  place: string
  citation: string
  text: string
  image?: string
  participants: { personId: string; role: string }[]
  approved: boolean
  /** Withdrawn records stay in the draft for provenance but are never published. */
  withdrawn?: boolean
}
export type Placement = { after: number } & (
  { type: 'source'; ref: string; detail?: string } | { type: 'story'; ref: string }
)
export interface Story {
  placements?: Placement[]
  category?: string
  date?: string
  format?: 'markdown' | 'plain'
  relatedSources?: string[]
  branches?: string[]
  id: string
  title: string
  text: string
  image?: string
  people: string[]
  approved: boolean
  /** Withdrawn records stay in the draft for provenance but are never published. */
  withdrawn?: boolean
}
export type Theme = 'linde' | 'inkt'
export type CollectionLayout = 'list' | 'gallery'
export type HomeBlock = { type: 'search'; heading: string } | { type: 'collection'; collection: string }
export interface Branch {
  id: string
  title: string
  place: string
  description?: string
  root?: string
}
export interface Page {
  id: string
  title: string
  introduction?: string
  blocks: Block[]
}
export interface Collection {
  id: string
  title: string
  layout: CollectionLayout
}
export interface ChartSettings {
  initialGenerations: number
  showPortraits: boolean
  mobile: 'list' | 'chart'
}
/** Mirrors schemas/site.v1.schema.json. */
export interface Site {
  highlights?: Block[]
  brand?: string
  introduction?: string
  branches?: Branch[]
  version: 1
  title: string
  language: 'nl'
  theme: Theme
  navigation: string[]
  home: HomeBlock[]
  pages: Page[]
  charts: ChartSettings
  collections: Collection[]
}
interface ImportIdentity {
  name: string
  digest: string
}

export interface ImportSnapshot extends ImportIdentity {
  people: Person[]
  matches: Record<string, string>
  /** Stable external keys (RFN, REFN, UID, EXID) per imported record, used to suggest matches. */
  hints?: Record<string, string[]>
}

interface ImportHistory extends ImportIdentity {
  people?: never
  matches?: never
  hints?: never
}

export interface Tree {
  siteYaml?: string
  importYaml?: string
  imports?: (ImportSnapshot | ImportHistory)[]
  people: Person[]
  sources: Source[]
  stories: Story[]
  site: Site
}

export interface Revision {
  id: number
  date: string
  label: string
  data: Tree
  live: number
  actor?: string
}

/** The kinds offered by the visitor correction form and accepted by the corrections endpoint. */
export type CorrectionKind = 'Verbetering' | 'Verwijdering'
export interface Correction {
  id: string
  date: string
  personId: string
  kind: CorrectionKind
  text: string
}
