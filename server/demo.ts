import type { Person, Tree, Source } from '../src/model.ts'
import type { Store } from './api.ts'

function person(
  id: string,
  name: string,
  sex: Person['sex'],
  birth: string,
  death: string,
  birthPlace: string,
  parents: string[] = [],
  partners: string[] = [],
  occupation = '',
  photo?: string,
): Person {
  const [first, ...rest] = name.split(' ')
  return {
    id,
    first,
    last: rest.join(' '),
    sex,
    birth,
    death,
    birthPlace,
    deathPlace: birthPlace,
    parents,
    partners,
    status: death ? 'deceased' : 'unknown',
    private: false,
    occupation,
    photo,
    events: [],
  }
}

export function demo(): Tree {
  const people = [
    person(
      'marie',
      'Marie de Wilde',
      'F',
      '14 maart 1874',
      '6 mei 1942',
      'Lokeren',
      ['gust', 'anna'],
      ['jozef'],
      'Naaister',
      '/marie.webp',
    ),
    person(
      'jozef',
      'Jozef Maes',
      'M',
      '9 oktober 1871',
      '12 juni 1939',
      'Zele',
      ['jan', 'louise'],
      ['marie'],
      'Meubelmaker',
      '/jozef.webp',
    ),
    person(
      'anna',
      'Anna Lindendael',
      'F',
      '1845',
      '1920',
      'Lokeren',
      ['louis', 'leonie'],
      ['gust'],
      'Weefster',
      '/anna.webp',
    ),
    person(
      'gust',
      'Gustaaf de Wilde',
      'M',
      '1840',
      '1912',
      'Gent',
      ['theo', 'sophie'],
      ['anna'],
      'Bakker',
      '/gust.webp',
    ),
    person(
      'louis',
      'Louis Lindendael',
      'M',
      '1810',
      '1891',
      'Eksaarde',
      ['petrus', 'catharina'],
      ['leonie'],
      'Landbouwer',
    ),
    person('leonie', 'Leonie Vermeulen', 'F', '1817', '1893', 'Zele', [], ['louis']),
    person('theo', 'Theodoor de Wilde', 'M', '1805', '1880', 'Gent', [], ['sophie']),
    person('sophie', 'Sophie Peeters', 'F', '1808', '1885', 'Gent', [], ['theo']),
    person('jan', 'Jan Maes', 'M', '1837', '1901', 'Zele', [], ['louise']),
    person('louise', 'Louise Van Damme', 'F', '1841', '1921', 'Gent', [], ['jan']),
    person(
      'karel',
      'Karel Lindendael',
      'M',
      '1847',
      '1918',
      'Lokeren',
      ['louis', 'leonie'],
      ['ella'],
      'Spoorwegarbeider',
    ),
    person('ella', 'Elisabeth De Vos', 'F', '1850', '1925', 'Antwerpen', [], ['karel']),
    person('rose', 'Roza Lindendael', 'F', '1881', '1968', 'Antwerpen', ['karel', 'ella']),
    person('albert', 'Albert Maes', 'M', '1900', '1971', 'Lokeren', ['jozef', 'marie'], ['lisa'], 'Drukker'),
    person('lisa', 'Elisa De Smet', 'F', '1903', '1988', 'Sint-Niklaas', [], ['albert']),
    person('alice', 'Alice Maes', 'F', '1903', '1986', 'Lokeren', ['jozef', 'marie'], [], 'Onderwijzeres'),
    person('rene', 'René Maes', 'M', '1907', '1981', 'Lokeren', ['jozef', 'marie']),
    person('leo', 'Leo Maes', 'M', '1926', '2005', 'Sint-Niklaas', ['albert', 'lisa']),
    person('petrus', 'Petrus Lindendael', 'M', '1776', '1842', 'Eksaarde', [], ['catharina']),
    person('catharina', 'Catharina Van den Bossche', 'F', '1779', '1850', 'Gent', [], ['petrus']),
    person('marie2', 'Marie de Wilde', 'F', 'rond 1875', '1938', 'Zele', [], ['pieter']),
    person('pieter', 'Pieter De Smet', 'M', '1873', '1941', 'Zele', [], ['marie2']),
    person('privaat', 'Eliane Maes', 'F', '1936', '', 'Gent', ['albert', 'lisa']),
  ]
  people.at(-1)!.status = 'living'
  people[0].aliases = ['Maria de Wilde']
  people[0].bio =
    'Marie groeide op in de bakkerij van haar ouders in Lokeren. Ze leerde naaien van haar moeder en opende later een eigen atelier aan huis.'
  const sources: Source[] = [
    {
      id: 'huwelijk',
      title: 'Huwelijksakte van Marie en Jozef',
      date: '18 april 1898',
      place: 'Lokeren',
      citation: 'Burgerlijke stand Lokeren · Huwelijken 1898 · akte 24 (voorbeeld)',
      text: 'Op achttien april traden Jozef Maes, meubelmaker te Zele, en Marie de Wilde, naaister te Lokeren, in het huwelijk. Karel Lindendael, oom van de bruid, was getuige.',
      participants: [
        { personId: 'marie', role: 'Bruid' },
        { personId: 'jozef', role: 'Bruidegom' },
        { personId: 'karel', role: 'Getuige' },
      ],
      approved: true,
    },
    {
      id: 'gezin',
      title: 'Het gezin Maes bij de hoeve',
      date: '1910',
      place: 'Lokeren',
      citation: 'Familiealbum · foto 3 (illustratie)',
      text: 'Familiebijeenkomst op de binnenplaats van de hoeve.',
      image: '/familie.webp',
      participants: [
        { personId: 'marie', role: 'Moeder' },
        { personId: 'jozef', role: 'Vader' },
        { personId: 'alice', role: 'Dochter' },
      ],
      approved: true,
    },
  ]
  for (const source of sources)
    for (const participant of source.participants) {
      const member = people.find((p) => p.id === participant.personId)!
      member.events.push({
        type:
          source.id === 'gezin'
            ? 'Familiefoto'
            : participant.role === 'Getuige'
              ? 'Getuige bij huwelijk'
              : 'Huwelijk',
        date: source.date,
        place: source.place,
        sourceId: source.id,
      })
    }
  return {
    people: people.map((p) => ({ ...p, branches: ['west'] })),
    sources,
    stories: [
      {
        id: 'hoeve',
        title: 'Een zondag op de hoeve',
        approved: true,
        image: '/familie.webp',
        people: ['marie', 'jozef', 'alice'],
        text: 'Lokeren, zomer 1910. Voor de grote familiefoto haalden de kinderen de stoelen naar buiten. Marie had de zondagse kleren al de avond voordien klaargelegd.\n\nOp de binnenplaats kwamen drie generaties samen. Jozef was met de fiets gekomen. Na de foto liep iedereen naar de lange tafel in de keuken, waar het brood uit de bakkerij van Gustaaf al klaarstond.',
      },
      {
        id: 'atelier',
        title: 'Het atelier van Marie',
        approved: true,
        image: '/marie.webp',
        people: ['marie', 'anna'],
        text: 'In het voorste kamertje aan de straat stond een naaimachine. Bij het raam was het licht goed genoeg om de fijnste steken te zien.\n\nMarie leerde de knepen van het vak van haar moeder Anna. Terwijl Anna aan het weefgetouw werkte, maakte Marie haar eerste schorten.',
      },
    ],
    site: {
      version: 1,
      title: 'Familie Lindendael',
      brand: 'Lindendael',
      branches: [{ id: 'west', title: 'Tak West', place: 'Lokeren', root: 'marie' }],
      language: 'nl',
      theme: 'linde',
      navigation: ['home', 'branches', 'people', 'places', 'page:verhalen', 'collections'],
      home: [
        { type: 'search', heading: 'Wie zoekt u?' },
        { type: 'collection', collection: 'album' },
      ],
      pages: [
        {
          id: 'verhalen',
          title: 'Verhalen',
          blocks: [
            { type: 'story', ref: 'hoeve' },
            { type: 'story', ref: 'atelier' },
          ],
        },
      ],
      charts: { initialGenerations: 3, showPortraits: true, mobile: 'list' },
      collections: [
        { id: 'album', title: 'Familiealbum', layout: 'gallery' },
        { id: 'akten', title: 'Akten', layout: 'list' },
      ],
    },
  }
}

export function seedDemo(store: Pick<Store, 'insert'>, label: string) {
  return store.insert({
    id: 1,
    live: 1,
    date: new Date().toISOString(),
    actor: 'system',
    label,
    data: demo(),
  })
}
