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
  photo?: string
  occupation?: string
  bio?: string
  aliases?: string[]
  events: { type: string; date: string; place: string; sourceId?: string; description?: string }[]
}
export interface Source {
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
}
export interface Story {
  id: string
  title: string
  text: string
  image?: string
  people: string[]
  approved: boolean
}
export interface Site {
  brand?: string
  introduction?: string
  branches?: { id: string; title: string; place: string; description?: string; root?: string }[]
  version: number
  title: string
  language: string
  theme: string
  navigation: string[]
  home: { type: string; heading?: string; collection?: string }[]
  pages: { id: string; title: string; introduction?: string; blocks: { type: string; ref: string }[] }[]
  charts: { initialGenerations: number; showPortraits: boolean; mobile: string }
  collections: { id: string; title: string; layout: string }[]
}
export interface Tree {
  siteYaml?: string
  importYaml?: string
  imports?: { name: string; people: Person[]; matches: Record<string, string>; digest: string }[]
  people: Person[]
  sources: Source[]
  stories: Story[]
  site: Site
}

export interface Correction {
  id: string
  date: string
  personId: string
  kind: string
  text: string
}
