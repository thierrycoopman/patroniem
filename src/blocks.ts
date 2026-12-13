export const blocks = {
  text: 'Tekst',
  quote: 'Citaat',
  story: 'Verhaal',
  latest: 'Recente verhalen',
  source: 'Foto of document',
  collection: 'Verzameling',
  branches: 'Familietakken',
  branch: 'Eén familietak',
  person: 'Persoon',
  family: 'Gezin',
  tree: 'Stamboom',
  timeline: 'Levensloop',
  kinship: 'Verwantschap',
  search: 'Zoekvak',
  names: 'Familienamen',
  places: 'Plaatsen',
  statistics: 'Statistieken',
  page: 'Andere pagina',
} as const
export type BlockType = keyof typeof blocks
export const personTypes: readonly BlockType[] = ['person', 'family', 'tree', 'timeline', 'kinship']
