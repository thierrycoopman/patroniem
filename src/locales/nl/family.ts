// Person pages, family tree, pedigree and kinship.
import { formatNumber, plural } from '../../shared/format.ts'

export const family = {
  nameUnknown: 'Naam onbekend',
  // Short form of an approximate date in a lifespan, e.g. "ca. 1874".
  circa: (year: string) => 'ca. ' + year,
  // How one person relates to the next, keyed by the sex of the relative (M, F, unknown).
  relation: {
    parent: { M: 'Vader', F: 'Moeder', U: 'Ouder' },
    child: { M: 'Zoon', F: 'Dochter', U: 'Kind' },
    partner: 'Partner',
  },
  // "Vader van Jan": a relation word followed by the person it refers to.
  relationOf: (relation: string, name: string) => relation + ' van ' + name,
  backTo: (name: string) => 'Terug naar ' + name,
  // Back link from a source to the event it documents; the event type is already in lower case.
  backToEvent: (event: string, name: string) => 'Terug naar ' + event + ' van ' + name,
  list: {
    showLess: 'Minder tonen',
    showAll: (count: number) => 'Toon alle ' + formatNumber(count),
  },
  actions: {
    copyLinkTitle: 'Kopieer het adres van deze pagina om het te delen of te bewaren',
    linkCopied: 'Link gekopieerd',
    copyLink: 'Link kopiëren',
    manualCopy: 'Selecteer en kopieer deze link',
  },
  source: {
    shrinkImage: 'Afbeelding verkleinen',
    enlargeImage: 'Afbeelding vergroten',
    imageRegion: 'Afbeelding van de bron',
    downloadPdf: (title: string) => title + ' · downloaden als PDF',
    imageUnavailable: 'De afbeelding kan nu niet worden getoond. Probeer het later opnieuw.',
    transcription: 'Transcriptie',
    transcriptionHint: 'De tekst van het document, overgetypt zodat hij makkelijker leest.',
    citation: 'Bronvermelding',
    citationHint: 'Waar het oorspronkelijke document bewaard wordt.',
    participants: 'Wie komt in dit document voor?',
  },
  timeline: {
    title: 'Levensloop',
    hint: 'Wat we over dit leven weten, in volgorde van tijd. Staat er een document bij een gebeurtenis, dan kunt u het openen.',
    // Event types shown when a person has a birth or death date but no such event.
    birth: 'Geboorte',
    death: 'Overlijden',
    empty: 'Van deze persoon zijn nog geen gebeurtenissen bekend.',
    dateUnknown: 'Datum onbekend',
    closeDocument: 'Document sluiten',
    viewDocument: (title: string) => 'Bekijk ' + title,
    openDocument: 'Geopend document',
    openOnOwnPage: 'Openen op een eigen pagina',
  },
  household: {
    parents: 'Ouders',
    siblings: 'Broers en zussen',
    about: (name: string) => 'Over ' + name,
    born: 'Geboren',
    died: 'Overleden',
    // A date followed by a linked place; the date may be empty.
    dateInPlace: '{date} in {place}',
    atPlace: 'in',
    occupation: 'Beroep',
    aliases: 'Ook bekend als',
    nothingKnown: 'Over deze persoon is nog niet meer bekend.',
    wholeTimeline: 'Hele levensloop bekijken',
    familyWith: (names: string[]) => 'Gezin met ' + names.join(' en '),
    children: 'Kinderen',
    otherParent: 'Andere ouder',
    sourcesHint: 'De akten, foto’s en documenten waarin deze persoon voorkomt.',
  },
  tabs: {
    label: 'Over deze persoon',
    household: 'Gezin',
    // Browser tab title of a person's sub-page: 'Levensloop · Marie de Wilde'.
    pageTitle: (parts: string[]) => parts.join(' · '),
    timeline: 'Levensloop',
    kinship: 'Verwantschap',
  },
  sources: {
    hint: 'Bronnen zijn de akten, foto’s en documenten waarop de gegevens over deze persoon steunen.',
    empty: 'Er zijn nog geen bronnen bij deze persoon.',
    count: (count: number) => formatNumber(count) + ' ' + plural(count, 'bron', 'bronnen'),
  },
  tree: {
    showMore: (count: number) => 'Nog ' + count + ' tonen',
    alsoInBranch: 'Ook in deze tak',
    toggleChildren: 'Kinderen',
    toggleParents: 'Ouders',
    toggleChildrenLabel: (open: boolean, name: string) =>
      open ? 'Verberg kinderen van ' + name : 'Toon kinderen van ' + name,
    toggleParentsLabel: (open: boolean, name: string) =>
      open ? 'Verberg ouders van ' + name : 'Toon ouders van ' + name,
    toggleLabel: (open: boolean, relatives: string, name: string) =>
      (open ? 'Verberg ' : 'Toon ') + relatives.toLocaleLowerCase('nl') + ' van ' + name,
    recenterTitle: (name: string) => 'Teken de stamboom opnieuw vanaf ' + name,
    recenterLabel: (name: string) => 'Hier beginnen: maak ' + name + ' het vertrekpunt',
    recenter: 'Hier beginnen',
    // Headings per generation in the list view, starting with the chosen person.
    ancestorGenerations: ['Vertrekpunt', 'Ouders', 'Grootouders', 'Overgrootouders'],
    descendantGenerations: ['Vertrekpunt', 'Kinderen', 'Kleinkinderen', 'Achterkleinkinderen'],
    generation: (number: number) => 'Generatie ' + formatNumber(number),
    ancestors: 'Voorouders',
    descendants: 'Nakomelingen',
    pedigree: 'Kwartierstaat',
    fan: 'Waaier',
    pedigreeFan: 'Kwartierwaaier',
    viewTitle: (view: string, name: string) => view + ' van ' + name,
    zoomOut: 'Uitzoomen',
    resetZoom: (percent: string) => percent + ', terug naar de oorspronkelijke grootte',
    zoomIn: 'Inzoomen',
    fit: 'Alles in beeld',
    asChart: 'Als schema',
    asList: 'Als lijst',
    descendantsHint: (name: string) =>
      'De kinderen, kleinkinderen en verdere nakomelingen van ' +
      name +
      '. Kies een naam om die persoon te bekijken. Met + en − toont of verbergt u een generatie.',
    ancestorsHint: (name: string) =>
      'De ouders, grootouders en verdere voorouders van ' +
      name +
      '. Kies een naam om die persoon te bekijken. Met + en − toont of verbergt u een generatie.',
    noChildren: (name: string) => 'Van ' + name + ' zijn op deze website geen kinderen bekend.',
    noParents: (name: string) => 'Van ' + name + ' zijn op deze website geen ouders bekend.',
    noRelatives: (relatives: string, name: string) =>
      'Er zijn geen ' + relatives.toLocaleLowerCase('nl') + ' bekend voor ' + name + '.',
    chartRegion: 'Stamboomschema. Schuif om meer te zien.',
  },
  kinship: {
    title: 'Hoe zijn ze verwant?',
    choose: (name: string) =>
      'Kies een tweede persoon. U ziet dan stap voor stap hoe die verwant is met ' + name + '.',
    searchPlaceholder: 'Naam, plaats of jaar',
    noResults: 'Niemand gevonden. Probeer een andere schrijfwijze of alleen de familienaam.',
    morePeople: 'Meer personen tonen',
    pair: (first: string, second: string) => first + ' en ' + second,
    // steps is 0 or less when no path was found.
    route: (from: string, to: string, steps: number) =>
      'Van ' +
      from +
      ' naar ' +
      to +
      (steps > 0 ? ' in ' + steps + (steps === 1 ? ' stap' : ' stappen') : ''),
    chooseOther: 'Iemand anders kiezen',
    noPath: (limit: number) =>
      'Binnen ' +
      limit +
      ' stappen vonden we geen verband tussen deze twee personen. Dat betekent niet dat ze geen familie zijn: misschien ontbreekt een schakel in de stamboom.',
    sharedDocuments: 'Documenten waarin ze samen voorkomen',
    searchFurther: 'Verder zoeken (tot 16 stappen)',
  },
  pedigree: {
    generations: ['Vertrekpunt', 'Ouders', 'Grootouders', 'Overgrootouders', 'Betovergrootouders'],
    fanLabel:
      'Kwartierwaaier. Open een naam om de persoon te bekijken. Onder de waaier staat de volledige lijst.',
    fanTitle: (name: string) => 'Kwartierwaaier van ' + name,
    chartTitle: (name: string) => 'Kwartierstaat van ' + name,
    depth: 'Aantal generaties',
    printFan: 'Kwartierwaaier afdrukken',
    printChart: 'Kwartierstaat afdrukken',
    hint: (name: string) =>
      'Een kwartierstaat toont alle voorouders van één persoon, generatie per generatie. ' +
      name +
      ' is nummer 1. Een vader krijgt het dubbele nummer van zijn kind, een moeder het dubbele plus één. Zo is 2 de vader, 3 de moeder en 4 de grootvader langs vaderskant (Kekulé-nummering).',
    unnumbered:
      'Niet alle ouders passen in deze nummering, bijvoorbeeld als het geslacht onbekend is. Kies ‘Voorouders’ om iedereen te zien.',
    samePerson: (number: number) => 'Dezelfde persoon als nummer ' + number,
    born: (date: string, place: string) => 'Geboren ' + date + ' ' + place,
    died: (date: string, place: string) => 'Overleden ' + date + ' ' + place,
  },
}
