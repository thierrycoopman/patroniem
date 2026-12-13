// Dutch catalogue of the GEDCOM workshop. It stays inside the workshop so the library and the
// offline tool remain self-contained.
const count = (n: number) => n.toLocaleString('nl-BE')
// Counts read naturally for one as well as for many: '1 persoon', '2 personen'.
const some = (n: number, one: string, many: string) => count(n) + ' ' + (n === 1 ? one : many)

export const workshop = {
  title: 'GEDCOM-werkplaats',
  lead: 'Een veilige oefenruimte voor stamboombestanden. Uw bestand blijft op deze computer en wordt nergens naartoe gestuurd. Wijzigingen bewaart u zelf: download het bestand voor u deze pagina sluit.',
  // Header line of the standalone offline tool.
  offlineTagline: 'Werkplaats · werkt zonder internet',
  failed: 'Dat is niet gelukt. Er is niets gewijzigd. Probeer het opnieuw.',
  versionAndPeople: (version: string, people: number) =>
    'GEDCOM ' + version + ' · ' + some(people, 'persoon', 'personen'),

  tasks: {
    browse: {
      title: 'Stamboom bekijken',
      description: 'Blader door de personen en volg hun familiebanden.',
    },
    inspect: {
      title: 'Controleren',
      description: 'Spoor fouten in het bestand op, zoals ontbrekende koppelingen.',
    },
    compare: {
      title: 'Vergelijken',
      description: 'Leg twee bestanden naast elkaar en voeg ze samen.',
    },
    branch: {
      title: 'Tak opslaan',
      description: 'Bewaar één deel van de familie als apart bestand.',
    },
    merge: {
      title: 'Samenvoegen',
      description: 'Maak van twee dubbele fiches weer één persoon.',
    },
    split: {
      title: 'Opsplitsen',
      description: 'Haal twee personen uit elkaar die op één fiche staan.',
    },
    export: {
      title: 'Opslaan of omzetten',
      description: 'Download het bijgewerkte bestand, eventueel in een andere GEDCOM-versie.',
    },
  },
  tasksLabel: 'Wat wilt u doen met dit bestand?',

  start: {
    openTree: 'Open uw stamboom',
    tryExample: 'Probeer een voorbeeldbestand',
    exampleName: 'Familie Lindendael.ged',
  },

  archive: {
    name: 'Privéarchief',
    opening: 'Even geduld, het privéarchief wordt geopend…',
    damaged:
      'Het privéarchief is niet goed aangekomen. Sluit dit tabblad en open het archief opnieuw vanuit Beheer.',
  },

  file: {
    dropHint:
      'Sleep een stamboombestand hierheen, of kies het op uw computer. Dat mag een .ged, .gedcom, .gdz of .zip zijn, tot 64 MB.',
    reading: 'Even geduld, het bestand wordt gelezen…',
    choose: 'Bestand kiezen',
    close: 'Bestand sluiten',
    confirmClose:
      'U hebt wijzigingen die u nog niet hebt gedownload. Als u het bestand sluit, gaan ze verloren. Toch sluiten?',
  },

  undo: 'Ongedaan maken',
  undone: 'Laatste wijziging ongedaan gemaakt.',
  // Status after a change; `what` is one of the `done` sentences below.
  applied: (what: string) =>
    what +
    '. Vergeet niet uw bijgewerkte bestand te downloaden via ‘Opslaan of omzetten’. Vergist u zich? Kies Ongedaan maken.',
  done: {
    repaired: 'Ontbrekende regels aangevuld',
    combined: 'Bestanden gecombineerd',
    merged: 'Personen samengevoegd',
    split: 'Persoon opgesplitst',
  },

  people: {
    searchLabel: 'Personen doorzoeken',
    searchPlaceholder: 'Zoek op naam, plaats, jaartal of nummer',
    noResults: 'Niemand gevonden. Probeer een andere schrijfwijze.',
    // Shown for a person without a record number.
    line: (line: number) => 'Regel ' + line,
    previous: 'Vorige',
    next: 'Volgende',
    pageOf: (page: number, pages: number) => page + ' van ' + count(pages),
    chooseOther: 'Andere persoon kiezen',
    showRaw: 'Alle gegevens tonen zoals ze in het bestand staan',
    unknownName: 'Onbekende naam',
  },

  inspect: {
    heading: 'Bestandscontrole',
    summary: (lines: number, families: number, sources: number) =>
      [
        some(lines, 'regel', 'regels'),
        some(families, 'gezin', 'gezinnen'),
        some(sources, 'bron', 'bronnen'),
      ].join(' · '),
    issues: (n: number) => count(n) + (n === 1 ? ' aandachtspunt' : ' aandachtspunten'),
    noIssues: 'Dit bestand ziet er goed uit. We vonden geen problemen.',
    whatWasChecked:
      'We keken na of het bestand correct is opgebouwd, of er geen nummers dubbel voorkomen en of alle koppelingen tussen personen, gezinnen en bronnen kloppen.',
    showIssues: 'Bekijk de meldingen (maximaal 200)',
    // Emphasised prefix of an issue that blocks further work; keep the trailing separator.
    blocking: 'Eerst op te lossen · ',
    issue: (line: number, message: string) => 'Regel ' + line + ' — ' + message,
    extensions: (n: number) =>
      'Technische details: eigen velden van het programma dat dit bestand maakte (' + n + ')',
    findMissingLinks: 'Ontbrekende gezinskoppelingen opsporen',
    nothingMissing: 'Er ontbreekt niets. U hoeft niets aan te vullen.',
    addMissingLines: (n: number) =>
      n === 1 ? '1 ontbrekende regel aanvullen' : count(n) + ' ontbrekende regels aanvullen',
    peopleHeading: 'Personen in dit bestand',
  },

  matches: {
    heading: (n: number, more: boolean) => 'Mogelijke overeenkomsten (' + n + (more ? '+' : '') + ')',
    intro:
      'Deze personen hebben dezelfde unieke code, of dezelfde naam en geboortedatum. Dat is nog geen bewijs: vergelijk ze één voor één.',
    compare: 'Vergelijken',
    showMore: 'Meer tonen',
    truncated: 'Er zijn er nog meer. We tonen de eerste 500 paren, en hoogstens 20 personen per naam.',
    sameUid: 'Zelfde unieke code',
    sameNameAndBirth: 'Zelfde naam en geboortedatum',
  },

  compare: {
    openSecond: 'Open een tweede bestand',
    tryExample: 'Proberen met een voorbeeldbestand',
    exampleName: 'Oude kopie.ged',
    summary: (version: string, people: number, families: number, issues: number) =>
      'Tweede bestand · GEDCOM ' +
      version +
      ' · ' +
      some(people, 'persoon', 'personen') +
      ' · ' +
      some(families, 'gezin', 'gezinnen') +
      ' · ' +
      some(issues, 'melding', 'meldingen'),
    explanation: (people: number) =>
      'Als u combineert, komen de ' +
      people +
      ' personen uit het tweede bestand bij uw eerste bestand. Ze krijgen nieuwe nummers. Wie in beide bestanden stond, staat er daarna twee keer in: los dat op bij Samenvoegen.',
    combine: 'Stambomen combineren',
    chooseOther: 'Een ander bestand kiezen',
  },

  merge: {
    heading: 'Dubbele personen samenvoegen',
    chooseTwo: 'Of kies zelf twee personen',
    chooseSecond: 'Kies de tweede persoon',
    samePerson: 'Is dit dezelfde persoon?',
    explanation: (otherName: string, otherId: string, keptName: string, keptId: string) =>
      'Vergelijk de ouders, partners, datums en plaatsen. Voegt u samen, dan blijft één persoon over met de gegevens van beide. Alles wat naar ' +
      otherName +
      ' (' +
      otherId +
      ') verwees, verwijst daarna naar ' +
      keptName +
      ' (' +
      keptId +
      '). Feiten kunnen dan dubbel voorkomen: kijk dat nadien na. Vergist u zich? Kies dan bovenaan Ongedaan maken.',
    confirm: 'Ja, dit is dezelfde persoon: samenvoegen',
    decline: 'Nee, dit zijn twee personen',
  },

  split: {
    heading: 'Welke fiche bevat twee personen?',
    intro:
      'Soms zijn twee naamgenoten per vergissing één persoon geworden. Kies die persoon: daarna verdeelt u de gegevens.',
    choosePerson: 'Kies de persoon',
    divideHeading: 'Gegevens verdelen',
    secondName: 'Naam van de tweede persoon',
    secondNamePlaceholder: 'Marie /De Wilde/',
    secondNameHint: 'Zet de familienaam tussen schuine strepen. Zo noteert GEDCOM een naam.',
    explanation:
      'Vink aan wat bij de tweede persoon hoort. Wat u niet aanvinkt, blijft bij de eerste. Koppelingen met een gezin verhuizen mee. Is de eerste persoon als privé of levend gemerkt, dan geldt dat ook voor de tweede.',
    submit: 'Opsplitsen in twee personen',
    incomplete: 'Vul eerst een naam in en vink minstens één gegeven aan.',
  },

  privateCopy:
    'Ik begrijp dat dit bestand gegevens over levende personen en privénotities kan bevatten. Ik gebruik het voor eigen onderzoek en deel het niet zomaar. Foto’s en scans zitten er niet in.',

  branch: {
    chooseStart: 'Bij wie begint de tak?',
    heading: 'Familietak opslaan',
    direction: 'Richting',
    ancestors: 'Voorouders',
    descendants: 'Nakomelingen',
    connected: 'Iedereen die verwant is',
    depth: 'Hoeveel generaties ver?',
    unlimited: 'Onbeperkt',
    includePartners: 'Ook de partners meenemen',
    size: (people: number) => some(people, 'persoon', 'personen') + ' in deze tak',
    explanation:
      'U maakt een kopie: uw eerste bestand blijft volledig. Koppelingen naar personen buiten deze tak vallen in de kopie weg. Bronnen die bij beide delen horen, gaan mee. Personen zonder nummer in het bestand kunnen we niet meenemen.',
    download: 'Deze tak downloaden',
    downloadOthers: (people: number) =>
      people === 1
        ? 'De ene overige persoon downloaden'
        : 'De overige ' + count(people) + ' personen downloaden',
  },

  export: {
    heading: 'Opslaan of omzetten',
    intro:
      'Hier downloadt u het bestand met al uw wijzigingen. Het komt in uw map Downloads. U kunt het daarna openen in uw stamboomprogramma of inlezen in Patroniem.',
    version: 'In welke versie van GEDCOM?',
    version7: 'GEDCOM 7.0 · de nieuwste versie',
    version551: 'GEDCOM 5.5.1 · werkt met bijna elk programma',
    versionHint:
      'Twijfelt u? Kies de versie waarin het bestand al stond: die is vooraf gekozen. Kiest u een andere versie, dan passen we de kop van het bestand, lange tekstregels en gedeelde notities aan. Kijk het resultaat na in uw stamboomprogramma en bewaar altijd ook het oorspronkelijke bestand.',
    prepare: 'Bestand klaarmaken',
    // `fields` is a list of GEDCOM tags with their counts.
    warnings: (fields: string) =>
      'Deze velden bestaan niet in elke GEDCOM-versie. Kijk ze na in uw stamboomprogramma: ' + fields + '.',
    download: 'Bestand downloaden',
  },

  // Browsing a file as a family tree.
  research: {
    siteTitle: 'Privéonderzoek',
    back: 'Terug',
    search: 'Zoeken',
    surnames: 'Familienamen',
    places: 'Plaatsen',
    unreadable:
      'Dit bestand kunnen we niet als stamboom tonen. Kies Controleren om te zien wat er misloopt met de nummers en koppelingen.',
  },

  // Errors thrown by the library while reading, checking or changing a file.
  errors: {
    unknownAnsel: (position: number) => 'Onbekend ANSEL-teken op byte ' + position + '. Exporteer als UTF-8.',
    incompleteAnsel: 'Onvolledig ANSEL-teken aan het einde van het bestand.',
    tooLarge: 'Het bestand is groter dan 64 MB.',
    archiveLayout: 'Kies een archief met één GEDCOM-bestand in de hoofdmap van maximaal 64 MB.',
    archiveEmpty: 'Geen GEDCOM-bestand gevonden in het archief.',
    unknownEncoding: (encoding: string) => 'Onbekende tekenset: ' + encoding + '. Exporteer als UTF-8.',
    encodingMismatch: 'De tekenset komt niet overeen met het bestand. Exporteer als UTF-8.',
    tooManyLines: 'Het bestand heeft meer dan 2,5 miljoen regels.',
    noHeader: 'Het bestand begint niet met een GEDCOM-kop (0 HEAD).',
    invalid: 'Ongeldig bestand.',
    duplicateIds: 'Controleer de persoons- en bronnummers. Sommige nummers zijn dubbel.',
    blocked: 'Herstel de blokkerende meldingen in het origineel en open het opnieuw.',
    blockedCopy: 'Controleer de blokkerende meldingen voor u een kopie maakt.',
    versionsDiffer: 'Zet beide bestanden eerst om naar dezelfde GEDCOM-versie.',
    ownSchema: 'Archieven met een eigen tagwoordenboek vereisen een handmatige vergelijking.',
    danglingReferences: 'Controleer eerst de ontbrekende verwijzingen om verkeerde koppelingen te voorkomen.',
    invalidStart: 'Kies een persoon met een geldig nummer.',
    emptyBranch: 'Deze tak bevat geen personen.',
    samePerson: 'Kies twee verschillende personen.',
    ancestorAndDescendant: 'Deze personen zijn voorouder en nakomeling van elkaar.',
    partners: 'Deze personen zijn partners.',
    noPersonToSplit: 'Kies de persoon die u wilt opsplitsen.',
    invalidSecondName: 'Vul een geldige tweede naam in.',
    invalidFields: 'Selecteer geldige velden. De eerste naam hoort bij de oorspronkelijke persoon.',
  },

  // Findings listed by the file check.
  issues: {
    malformedLine: 'Controleer de regel en het inspringniveau.',
    unknownVersion: 'Deze versie is onbekend. Kies GEDCOM 5.5, 5.5.1 of 7.0.',
    noTrailer: 'De afsluitregel (0 TRLR) ontbreekt.',
    repeatedHeader: 'Het bestand bevat meerdere koppen of afsluitregels.',
    duplicateId: (id: string) => 'Dubbel of ongeldig nummer ' + id,
    missingTarget: (id: string) => 'Verwijzing naar ontbrekend gegeven ' + id,
    wrongTargetType: (tag: string, id: string) => 'Onjuist type verwijzing bij ' + tag + ' naar ' + id,
    obsoleteConc: 'Samengevoegde regel (CONC) is verouderd in GEDCOM 7.',
    missingBackLink: (familyId: string) => 'De persoon mist een koppeling terug naar gezin ' + familyId,
  },

  // Event labels by GEDCOM tag. The family pages recognise 'Geboorte' and 'Overlijden' by name.
  events: {
    BIRT: 'Geboorte',
    DEAT: 'Overlijden',
    CHR: 'Doop',
    BAPM: 'Doop',
    BURI: 'Begrafenis',
    CREM: 'Crematie',
    RESI: 'Woonplaats',
    OCCU: 'Beroep',
    MARR: 'Huwelijk',
    MARB: 'Ondertrouw',
    DIV: 'Echtscheiding',
    EMIG: 'Emigratie',
    IMMI: 'Immigratie',
    ADOP: 'Adoptie',
    CENS: 'Volkstelling',
    FACT: 'Feit',
    WILL: 'Testament',
    PROB: 'Afwikkeling van nalatenschap',
    ENGA: 'Verloving',
    EVEN: 'Gebeurtenis',
  },
  // Months and qualifiers of a GEDCOM date, by keyword.
  dateWords: {
    JAN: 'januari',
    FEB: 'februari',
    MAR: 'maart',
    APR: 'april',
    MAY: 'mei',
    JUN: 'juni',
    JUL: 'juli',
    AUG: 'augustus',
    SEP: 'september',
    OCT: 'oktober',
    NOV: 'november',
    DEC: 'december',
    ABT: 'rond',
    CAL: 'berekend',
    EST: 'geschat',
    BEF: 'vóór',
    AFT: 'na',
    BET: 'tussen',
    AND: 'en',
    FROM: 'van',
    TO: 'tot',
  },
  // Title of a source that has none in the file.
  sourceTitle: (id: string) => 'Bron ' + id,
}
