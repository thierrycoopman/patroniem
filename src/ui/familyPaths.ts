import type { Branch, Person } from '../model'

export const profile = (person: Person) => '/persoon/' + encodeURIComponent(person.id)
export const familyTree = (person: Person) => '/stamboom/' + encodeURIComponent(person.id)
export const kinship = (person: Person) => '/verwantschap/' + encodeURIComponent(person.id)
export const sourceUrl = (id: string, fromId?: string, event?: number) => {
  const base = '/bron/' + encodeURIComponent(id)
  if (!fromId && event === undefined) return base
  const params = new URLSearchParams()
  if (fromId) params.set('van', fromId)
  if (event !== undefined) params.set('feit', String(event))
  return base + '?' + params
}
export const storyUrl = (id: string) => '/verhaal/' + encodeURIComponent(id)
export const branchUrl = (id: string) => '/takken/' + encodeURIComponent(id)
export const pageUrl = (id: string) => '/pagina/' + encodeURIComponent(id)
export const placeUrl = (name: string) => '/plaats/' + encodeURIComponent(name)
export const surnameUrl = (name: string) => '/familienaam/' + encodeURIComponent(name || '__onbekend__')
export const collectionUrl = (id: string) => '/collectie/' + encodeURIComponent(id)
export const branchLabel = (branch: Pick<Branch, 'title' | 'place'>) =>
  [branch.title, branch.place].filter(Boolean).join(' · ')
