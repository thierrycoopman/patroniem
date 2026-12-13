import type { Person } from '../model'

export const profile = (person: Person) => '/persoon/' + encodeURIComponent(person.id)
export const familyTree = (person: Person) => '/stamboom/' + encodeURIComponent(person.id)
export const kinship = (person: Person) => '/verwantschap/' + encodeURIComponent(person.id)
