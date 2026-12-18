// Visitor site: header, home, search, indexes, reading pages, corrections, reading preferences.
import { formatNumber, plural } from '../../shared/format.ts'

// Counts read naturally for one as well as for many: '1 persoon', '2 personen'.
const some = (n: number, one: string, many: string) => formatNumber(n) + ' ' + plural(n, one, many)

export const site = {
  shell: {
    siteName: 'Patroniem',
    defaultTitle: 'Familiegeschiedenis',
    documentTitle: (title: string) => title + ' · Patroniem',
    skipToContent: 'Naar de inhoud',
    // {link} is the previewBack link.
    previewNotice: 'Dit is een voorbeeld. Zo ziet de website eruit nadat u publiceert. · {link}',
    previewBack: 'Terug naar het beheer',
    menu: 'Menu',
    mainNavigation: 'Hoofdnavigatie',
    madeWith: (title: string) => title + ' · Gemaakt met Patroniem',
    madeWithPatroniem: 'Gemaakt met Patroniem',
    footerNavigation: 'Over deze website',
    retry: 'Opnieuw proberen',
    unexpectedError: 'Deze pagina kan niet worden weergegeven.',
    loadError: 'De familiegegevens konden niet worden geladen.',
    previewError: 'Het voorbeeld van het concept kon niet worden geladen.',
  },
  // The door to the administration, shown before an administrator is signed in.
  access: {
    unavailable: 'Het beheer is nu niet bereikbaar. Probeer het over enkele minuten opnieuw.',
    title: 'Beheer van deze website',
    localIntro:
      'Dit is een proefversie op uw eigen computer. U kunt vrij oefenen: personen aanpassen, een verhaal schrijven en publiceren. Niemand anders ziet wat u hier doet.',
    openLocal: 'Lokaal beheer openen',
    adminsOnly:
      'Dit deel is alleen voor de beheerders van de familiegeschiedenis. Bent u beheerder en lukt het aanmelden niet? Neem dan contact op met de persoon die de website heeft opgezet.',
  },
  appearance: {
    title: 'Leesvoorkeuren',
    tooltip: 'Leesvoorkeuren: lettergrootte en vormgeving',
    close: 'Sluiten',
    description: 'Kies wat voor u het prettigst leest. Uw keuze geldt alleen op dit toestel.',
    size: 'Lettergrootte',
    sizeNormal: 'Gewoon',
    sizeLarge: 'Groot',
    sizeExtraLarge: 'Extra groot',
    theme: 'Vormgeving',
    themeDefault: 'Standaard van deze website',
    themeLinde: 'Linde · warm en klassiek',
    themeInkt: 'Inkt · helder en strak',
    done: 'Klaar',
  },
  // Names of the content blocks an editor can place on a page.
  blocks: {
    text: 'Tekst',
    quote: 'Citaat',
    story: 'Verhaal',
    latest: 'Nieuwste verhalen',
    source: 'Foto of document',
    collection: 'Verzameling',
    branches: 'Overzicht van alle familietakken',
    branch: 'Eén familietak',
    person: 'Persoon',
    family: 'Gezin',
    tree: 'Stamboom',
    timeline: 'Levensloop',
    kinship: 'Verwantschap',
    search: 'Zoekvak',
    names: 'Knop naar Familienamen',
    places: 'Knop naar Plaatsen',
    statistics: 'Knop naar Statistieken',
    page: 'Andere pagina',
  },
  searchForm: {
    nameLabel: 'Naam of familienaam',
    criteria: 'Zoek nauwkeuriger (u hoeft niet alles in te vullen)',
    place: 'Plaats',
    placePlaceholder: 'Bijvoorbeeld Lokeren',
    birthYear: 'Geboren rond het jaar',
    birthYearPlaceholder: 'Bijvoorbeeld 1874',
    birthYearHint: 'We zoeken ook vijf jaar vroeger en later.',
    relative: 'Naam van partner of ouder',
    relativePlaceholder: 'Bijvoorbeeld Jozef Maes',
  },
  home: {
    // Labels under the counts on the start page: '1 Persoon', '22 Personen'.
    tiles: {
      persons: (n: number) => (n === 1 ? 'Persoon' : 'Personen'),
      names: (n: number) => (n === 1 ? 'Familienaam' : 'Familienamen'),
      places: (n: number) => (n === 1 ? 'Plaats' : 'Plaatsen'),
      sources: (n: number) => (n === 1 ? 'Bron' : 'Bronnen'),
    },
    heading: 'Wie zoekt u?',
    statisticsLink: 'De stamboom in cijfers →',
    fromTheTree: 'Uit de stamboom',
    viewTreeOf: (name: string) => 'Stamboom van ' + name + ' bekijken',
  },
  results: {
    none: 'Geen personen gevonden.',
    noneTips: [
      'Zoek alleen op de familienaam, of probeer een andere schrijfwijze, zoals De Wilde of Dewilde.',
      'Laat het jaartal of de plaats weg en zoek opnieuw.',
      'Levende personen staan niet op deze website.',
    ],
    clearFilters: 'Wis alle filters',
    searchAgain: 'Opnieuw zoeken',
    people: (n: number) => some(n, 'persoon', 'personen'),
    compareHint: 'Vink twee personen aan om ze naast elkaar te zien.',
    nameColumn: 'Naam',
    placeColumn: 'Geboorteplaats',
    relationColumn: 'Partner of beroep',
    remove: 'Verwijderen',
    born: (details: string) => 'Geboren: ' + details,
    died: (details: string) => 'Overleden: ' + details,
    parents: (names: string) => 'Ouders: ' + names,
    partner: (names: string) => 'Partner: ' + names,
    stopComparing: 'Niet meer vergelijken',
    partnerOf: (names: string) => 'Partner van ' + names,
    compare: 'Vergelijk',
    compareWith: (name: string) => 'Vergelijk ' + name,
    previous: 'Vorige',
    next: 'Volgende',
    pageOf: (page: number, pages: number) =>
      'Pagina ' + formatNumber(page) + ' van ' + formatNumber(pages),
    lived: (period: string) => 'Leefde in ' + period,
    bornFrom: (year: number) => 'Vanaf ' + year,
    bornUntil: (year: number) => 'Tot en met ' + year,
    clearPeriod: 'Periode wissen',
    // {period} is the year or range the visitor typed, {link} is withoutYear.
    periodOnly: 'Alleen personen die leefden in {period} · {link}',
    withoutYear: 'Zonder jaartal zoeken',
  },
  // The lists of family names and places.
  index: {
    unknownName: 'Onbekend',
    backToAll: (title: string) => '← Alle ' + title.toLowerCase(),
    placesIntro:
      'Alle plaatsen waar iemand uit de stamboom geboren is, gewoond heeft of overleden is. Het getal toont hoeveel personen er voorkomen.',
    namesIntro:
      'Alle familienamen in de stamboom, van A tot Z. Het getal toont hoeveel personen die naam dragen.',
    filter: (title: string) => 'Filter ' + title,
    filterPlaceholder: (title: string) => 'Zoek in ' + title.toLocaleLowerCase('nl'),
    none: 'Geen resultaten gevonden.',
  },
  collections: {
    intro:
      'De akten, foto’s en andere documenten waarop deze familiegeschiedenis steunt. Open een document om het te bekijken en te zien wie erin voorkomt.',
    none: 'Er zijn nog geen bronnen beschikbaar in deze verzameling.',
  },
  branches: {
    discover: 'Ontdek uw familietak',
    all: (n: number) => 'Alle takken (' + formatNumber(n) + ')',
    intro: 'Zoek op een naam, plaats of tak. Een persoon kan bij meer dan één tak horen.',
    filterLabel: 'Zoek een familietak',
    filterPlaceholder: 'Naam, plaats of tak',
    seeMembers: 'Bekijk de leden',
    none: 'Geen familietakken gevonden.',
    backToAll: 'Alle familietakken',
    memberFilterLabel: 'Zoek in deze tak',
    memberFilterPlaceholder: 'Naam of plaats in deze tak',
  },
  statistics: {
    intro: 'Alleen de zichtbare personen tellen mee. De aantallen per tak kunnen overlappen.',
    birthsPerCentury: 'Geboortejaar per eeuw',
    bornBetween: (count: number, from: number, to: number) =>
      some(count, 'persoon', 'personen') + ' geboren tussen ' + from + ' en ' + to,
  },
  // Content blocks as visitors see them.
  content: {
    figures: 'De familie in cijfers',
    inStory: 'In dit verhaal',
    latestStories: 'Recente verhalen',
    partners: 'Partners',
    locationCount: (n: number) => some(n, 'plaats', 'plaatsen'),
    statisticsTitle: 'De stamboom in cijfers',
    statisticsDetail: (people: number, places: number) =>
      some(people, 'persoon', 'personen') + ' · ' + some(places, 'plaats', 'plaatsen'),
    familyDetail: (partners: string, children: string) =>
      'Partners: ' + partners + ' · Kinderen: ' + children,
  },
  corrections: {
    summary: 'Klopt er iets niet? Meld een fout of vraag een verwijdering aan',
    sent: 'Dank u. De beheerder heeft uw melding ontvangen en kijkt ze na. De website verandert pas nadat de beheerder de gegevens heeft gecontroleerd.',
    notSent: 'Uw melding is niet verstuurd. Probeer het over enkele minuten opnieuw.',
    invalid: 'Omschrijf de melding in 5 tot 1.500 tekens.',
    privacy:
      'Alleen de beheerder leest uw melding. Ze verschijnt niet op de website. Wilt u een antwoord? Schrijf er dan bij hoe de beheerder u kan bereiken.',
    kind: 'Wat wilt u vragen?',
    kindImprove: 'Een fout verbeteren of iets aanvullen',
    kindRemove: 'Gegevens laten verwijderen',
    whatShouldChange: (name: string) => 'Wat moet er veranderen bij ' + name + '?',
    textPlaceholder: 'Bijvoorbeeld: de geboortedatum is 14 maart 1874, volgens de geboorteakte van Lokeren.',
    sending: 'Versturen…',
    send: 'Melding versturen',
    // The administrator's list of visitor messages.
    inbox: {
      loadFailed:
        'De meldingen kunnen nu niet worden opgehaald. Vernieuw de pagina om het opnieuw te proberen.',
      removeError: 'De melding kon niet worden verwijderd.',
      title: 'Meldingen van bezoekers',
      intro:
        'Bezoekers kunnen op elke persoonspagina een fout melden of een verwijdering vragen. Een melding verandert nooit vanzelf iets: u beslist wat u ermee doet.',
      empty: 'Er zijn geen openstaande meldingen.',
      heading: (removal: boolean, date: string) =>
        (removal ? 'Vraag om verwijdering' : 'Voorstel tot verbetering') + ' · ' + date,
      openPerson: (name: string) => 'Fiche van ' + name + ' openen',
      confirmDone: 'Deze afgehandelde melding verwijderen?',
      done: 'Afgehandeld en verwijderen',
    },
  },
}
