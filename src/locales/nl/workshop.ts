import { GedcomError, type Diagnostic, type DiagnosticCode } from '../../workshop/codec.ts'
import { formatNumber, plural } from '../../shared/format.ts'

type DiagnosticMessages = { [Code in DiagnosticCode]: (params: Diagnostic<Code>['params']) => string }

const diagnosticText = {
  'file-too-large': () => 'Het bestand is groter dan 64 MB.',
  'invalid-zip': () => 'Kies een geldig archief met één GEDCOM-bestand in de hoofdmap.',
  'unsupported-zip64': () => 'Kies een gewoon ZIP-archief zonder ZIP64.',
  'unsupported-zip-entry': () => 'Kies een ZIP-archief zonder versleuteling, met gewone ZIP-compressie.',
  'missing-zip-entry': () => 'Geen GEDCOM-bestand gevonden in het archief.',
  'invalid-archive': () => 'Het privéarchief is beschadigd.',
  'ansel-character': ({ byte }: { byte: number }) =>
    'Onbekend ANSEL-teken op byte ' + formatNumber(byte) + '. Exporteer als UTF-8.',
  'ansel-incomplete': () => 'Onvolledig ANSEL-teken aan het einde van het bestand.',
  'unknown-encoding': ({ encoding }: { encoding: string }) =>
    'Onbekende tekenset: ' + encoding + '. Exporteer als UTF-8.',
  'invalid-encoding': () => 'De tekenset komt niet overeen met het bestand. Exporteer als UTF-8.',
  'version-7-encoding': () => 'GEDCOM 7 gebruikt UTF-8. Exporteer het bestand opnieuw.',
  'line-limit': () => 'Het bestand heeft meer dan 2,5 miljoen regels.',
  'invalid-line': () => 'Controleer de regel en het inspringniveau.',
  'missing-head': () => 'Het bestand begint niet met een GEDCOM-kop (0 HEAD).',
  'unsupported-version': () => 'Deze versie is onbekend. Kies GEDCOM 5.5, 5.5.1 of 7.0.',
  'missing-trailer': () => 'De afsluitregel (0 TRLR) ontbreekt.',
  'misplaced-header-trailer': () => 'Controleer de plaats van de kop en de afsluitregel.',
  'invalid-header-trailer': () =>
    'De kop en afsluitregel hebben geen nummer of waarde. De afsluitregel staat alleen.',
  'invalid-id': ({ id }: { id: string }) => 'Dubbel of ongeldig nummer ' + id,
  'missing-pointer': ({ value }: { value: string }) => 'Verwijzing naar ontbrekend gegeven ' + value,
  'pointer-type': ({ tag, value }: { tag: string; value: string }) =>
    'Onjuist type verwijzing bij ' + tag + ' naar ' + value,
  'required-pointer': ({ tag }: { tag: string }) => 'Vul een geldige verwijzing in bij ' + tag + '.',
  'unexpected-pointer': ({ tag }: { tag: string }) => 'Controleer de verwijzing bij ' + tag + '.',
  'void-pointer': () => 'Deze lege verwijzing is alleen toegestaan in GEDCOM 7.',
  'legacy-conc': () => 'Samengevoegde regel (CONC) is verouderd in GEDCOM 7.',
  'missing-person-link': ({ id }: { id: string }) => 'De persoon mist een koppeling terug naar gezin ' + id,
  'missing-family-link': ({ id }: { id: string }) => 'Het gezin mist een koppeling terug naar persoon ' + id,
  'invalid-output-line': () => 'Een veld bevat een ongeldig nummer, label of regeleinde.',
  'blocked-dataset': () => 'Herstel de blokkerende meldingen in het origineel en open het opnieuw.',
  'incompatible-versions': () => 'Zet beide bestanden eerst om naar dezelfde GEDCOM-versie.',
  'custom-grammar': () => 'Archieven met een eigen tagwoordenboek vereisen een handmatige vergelijking.',
  'dangling-pointer': () =>
    'Controleer eerst de ontbrekende verwijzingen om verkeerde koppelingen te voorkomen.',
  'conflicting-place-form': () =>
    'De plaatsindeling verschilt. De combinatie houdt de plaatsindeling van het eerste bestand.',
  'invalid-person': () => 'Kies een persoon met een geldig nummer.',
  'invalid-depth': () => 'Kies een heel aantal stappen.',
  'empty-branch': () => 'Deze tak bevat geen personen.',
  'invalid-merge': () => 'Kies twee verschillende personen.',
  'related-by-descent': () => 'Deze personen zijn voorouder en nakomeling van elkaar.',
  'related-as-partners': () => 'Deze personen zijn partners.',
  'conflicting-sex': () =>
    'De geregistreerde geslachten verschillen. Controleer de oorspronkelijke gegevens.',
  'invalid-split-name': () => 'Vul een geldige tweede naam in.',
  'invalid-split-fields': () =>
    'Selecteer geldige velden. De eerste naam hoort bij de oorspronkelijke persoon.',
  'output-line-too-long': ({ tag }: { tag: string }) =>
    'Het veld ' + tag + ' past niet op één regel in GEDCOM 5.5.1.',
  'invalid-target': () => 'Kies GEDCOM 5.5.1 of 7.0 als uitvoerformaat.',
  'incompatible-field': ({ tag }: { tag: string }) => 'Controleer ' + tag + ' in de gekozen GEDCOM-versie.',
  'preserved-extension': ({ tag }: { tag: string }) =>
    'Het oorspronkelijke veld ' + tag + ' blijft bewaard als uitbreiding.',
  'converted-field': ({ tag }: { tag: string }) => 'Het veld ' + tag + ' is aangepast.',
  'omitted-record': ({ tag }: { tag: string }) => 'Het gegeven ' + tag + ' valt buiten deze tak.',
  'omitted-pointer': ({ tag }: { tag: string }) => 'De koppeling ' + tag + ' valt buiten deze tak.',
  'duplicate-display-id': () => 'Controleer de persoons- en bronnummers. Sommige nummers zijn dubbel.',
} satisfies DiagnosticMessages

export function formatWorkshopDiagnostic(detail: Diagnostic): string {
  const format = diagnosticText[detail.code] as (params: Diagnostic['params']) => string
  return format(detail.params)
}

export function formatWorkshopError(error: unknown, fallback = 'Er ging iets mis.'): string {
  if (error instanceof GedcomError) return formatWorkshopDiagnostic(error.diagnostic)
  return error instanceof Error && error.message ? error.message : fallback
}

const count = (value: number, single: string, multiple: string) =>
  formatNumber(value) + ' ' + plural(value, single, multiple)

export const workshop = {
  title: 'GEDCOM-werkplaats',
  offlineTitle: 'Offline werkplaats',
  privacyLead: 'Uw bestanden blijven in deze browser. Download uw wijzigingen voordat u de pagina verlaat.',
  toolNavigation: 'Gereedschap',
  openTree: 'Open uw stamboom',
  openExample: 'Probeer een voorbeeldbestand',
  exampleFilename: 'Familie Lindendael.ged',
  privateArchive: 'Privéarchief',
  loadingArchive: 'Privéarchief controleren en openen…',
  archiveError: 'Het privéarchief kon niet worden gecontroleerd. Open het opnieuw.',
  statusAfterEdit: (change: string) => change + '. Download uw bijgewerkte bestand via Omzetten.',
  lastChangeUndone: 'Laatste wijziging ongedaan gemaakt.',
  undoTruncated:
    'U kunt de laatste vijf wijzigingen ongedaan maken. Een eerdere wijziging valt buiten deze reeks.',
  earlierChangesRemain:
    'Eerdere wijzigingen zijn nog aanwezig. Download uw bijgewerkte bestand via Omzetten.',
  undo: 'Ongedaan maken',
  close: 'Sluiten',
  confirmClose: 'Sluiten en de wijzigingen in deze werkruimte wissen?',
  loadError: 'De werkplaats is tijdelijk niet beschikbaar. Open het bestand opnieuw.',
  fileSummary: (version: string, people: number) =>
    'GEDCOM ' + (version || '—') + ' · ' + count(people, 'persoon', 'personen'),
  tasks: {
    browse: { title: 'Stamboom bekijken', description: 'Zoek personen en volg hun familiebanden.' },
    inspect: { title: 'Controleren', description: 'Bekijk personen en controleer verwijzingen.' },
    compare: { title: 'Vergelijken', description: 'Leg twee stambomen naast elkaar.' },
    branch: { title: 'Tak opslaan', description: 'Maak een kopie van een deel van de familie.' },
    merge: { title: 'Samenvoegen', description: 'Onderzoek mogelijke dubbele personen.' },
    split: { title: 'Opsplitsen', description: 'Verdeel gegevens over twee personen.' },
    export: { title: 'Omzetten', description: 'Bewaar een nieuw GEDCOM-bestand.' },
  },
  file: {
    hint: 'Sleep uw .ged, .gedcom, .gdz of .zip hierheen. Maximaal 64 MB.',
    reading: 'Bezig met lezen…',
    choose: 'Bestand kiezen',
  },
  people: {
    search: 'Personen doorzoeken',
    placeholder: 'Zoek op naam, plaats, jaar of nummer',
    none: 'Geen personen gevonden.',
    previous: 'Vorige',
    next: 'Volgende',
    page: (page: number, pages: number) => formatNumber(page) + ' van ' + formatNumber(pages),
    line: (line: number) => 'Regel ' + formatNumber(line),
    noName: 'Onbekende naam',
    another: 'Andere persoon kiezen',
    raw: 'Gegevens bekijken',
  },
  diagnostics: {
    title: 'Bekijk de meldingen (maximaal 100)',
    blocking: 'Blokkerend',
    line: (line: number) => (line > 0 ? 'Regel ' + formatNumber(line) + ' — ' : ''),
  },
  inspect: {
    title: 'Bestandscontrole',
    summary: (lines: number, families: number, sources: number) =>
      [
        count(lines, 'regel', 'regels'),
        count(families, 'gezin', 'gezinnen'),
        count(sources, 'bronrecord', 'bronrecords'),
      ].join(' · '),
    issues: (value: number) =>
      value
        ? count(value, 'aandachtspunt', 'aandachtspunten')
        : 'Geen problemen gevonden bij de basiscontrole.',
    description: 'Controle op de bestandsopbouw, dubbele nummers en ontbrekende verwijzingen.',
    extensions: (total: number) => 'Uitbreidingen van de maker (' + formatNumber(total) + ')',
    findRepairs: 'Zoek ontbrekende gezinskoppelingen en afsluitregel',
    noneNeeded: 'Geen aanvullingen nodig.',
    add: (value: number) => count(value, 'ontbrekende regel', 'ontbrekende regels') + ' aanvullen',
    repaired: 'Ontbrekende regels aangevuld',
    people: 'Personen in dit bestand',
  },
  matches: {
    possible: (total: number, truncated: boolean) =>
      'Mogelijke overeenkomsten (' + formatNumber(total) + (truncated ? '+' : '') + ')',
    description:
      'Op basis van een unieke code of dezelfde naam en geboortedatum. Controleer iedere persoon afzonderlijk.',
    reasons: {
      identity: 'Overeenkomend extern persoonsnummer',
      'name-and-date': 'Overeenkomende naam en geboortedatum',
    },
    compare: 'Vergelijken',
    more: 'Meer tonen',
    truncated: 'De resultaten zijn beperkt tot de eerste 500 paren en 20 personen per zoekterm.',
  },
  compare: {
    open: 'Open een tweede bestand',
    example: 'Voorbeeldbestand gebruiken',
    exampleFilename: 'Oude kopie.ged',
    summary: (version: string, people: number, families: number, issues: number) =>
      [
        'Tweede bestand',
        'GEDCOM ' + (version || '—'),
        count(people, 'persoon', 'personen'),
        count(families, 'gezin', 'gezinnen'),
        count(issues, 'melding', 'meldingen'),
      ].join(' · '),
    explanation: (people: number) =>
      'De combinatie behoudt de eerste bestandskop en voegt ' +
      count(people, 'persoon', 'personen') +
      ' met nieuwe nummers toe. Beoordeel daarna eventuele dubbels onder Samenvoegen.',
    combine: 'Stambomen combineren',
    replace: 'Ander bestand',
    combined: 'Bestanden gecombineerd',
  },
  identity: {
    splitTitle: 'Wie wilt u opsplitsen?',
    mergeTitle: 'Dubbele personen samenvoegen',
    choose: 'Kies zelf een persoon',
    confirm: 'Is dit dezelfde persoon?',
    chooseSecond: 'Kies de tweede persoon',
    mergeExplanation: (keep: string, other: string) =>
      'Gegevens van beide personen blijven bij ' +
      keep +
      '. Alle verwijzingen naar ' +
      other +
      ' gaan naar ' +
      keep +
      '. Controleer dubbele feiten vóór verder gebruik.',
    merge: 'Ja, samenvoegen',
    cancel: 'Annuleren',
    merged: 'Personen samengevoegd',
    split: 'Opsplitsen',
    splitDone: 'Persoon opgesplitst',
    splitFields: 'Gegevens verdelen',
    secondName: 'Naam van de tweede persoon',
    namePlaceholder: 'Voornaam /Familienaam/',
    splitExplanation:
      'Kies wat verhuist. Gezinskoppelingen verhuizen mee. Privacykenmerken gelden voor beiden. Controleer andere verwijzingen achteraf.',
    availableAgain: 'Kies personen om een volgende wijziging te maken.',
    startAgain: 'Opnieuw kiezen',
    rawField: 'Technische details',
    unrecognisedField: 'Ander gegeven',
    fields: {
      NAME: 'Naam',
      SEX: 'Geslacht',
      BIRT: 'Geboorte',
      DEAT: 'Overlijden',
      BURI: 'Begrafenis',
      CHR: 'Doop',
      BAPM: 'Doop',
      OCCU: 'Beroep',
      RESI: 'Woonplaats',
      NOTE: 'Notitie',
      SNOTE: 'Gedeelde notitie',
      SOUR: 'Bron',
      OBJE: 'Afbeelding of document',
      FAMC: 'Gezin als kind',
      FAMS: 'Gezin als partner of ouder',
      ALIA: 'Andere naam',
      EDUC: 'Opleiding',
      RELI: 'Geloof',
      TITL: 'Titel',
      NATI: 'Nationaliteit',
      ADOP: 'Adoptie',
      IMMI: 'Immigratie',
      EMIG: 'Emigratie',
      EVEN: 'Gebeurtenis',
      RFN: 'Extern persoonsnummer',
      REFN: 'Referentienummer',
      UID: 'Unieke code',
      EXID: 'Externe code',
      _UID: 'Unieke code',
      ASSO: 'Betrokken persoon',
      _LIVING: 'Levensstatus',
      _LIV: 'Levensstatus',
      _PRIVATE: 'Privacykenmerk',
      RESN: 'Toegangsbeperking',
      _RESN: 'Toegangsbeperking',
      CHAN: 'Laatste wijziging',
    },
  },
  privateCopy:
    'Ik maak een privékopie voor eigen onderzoek. Deze kan gegevens over levende personen en privénotities bevatten. Mediabestanden worden niet meegeleverd.',
  branch: {
    choose: 'Bij wie begint de tak?',
    title: 'Familietak opslaan',
    direction: 'Richting',
    directions: { ancestors: 'Voorouders', descendants: 'Nakomelingen', connected: 'Alle verbindingen' },
    depth: 'Stappen vanaf de gekozen persoon',
    unlimited: 'Onbeperkt',
    partners: 'Partners meenemen',
    total: (people: number) => count(people, 'persoon', 'personen') + ' in deze tak',
    explanation:
      'Verwijzingen buiten de selectie vervallen. Gedeelde bronnen kunnen in beide bestanden voorkomen. Personen zonder nummer vallen buiten de selectie.',
    save: 'Tak opslaan',
    saveOther: (people: number) => 'Overige ' + count(people, 'persoon', 'personen') + ' opslaan',
    saved: 'De download van uw privékopie is gestart.',
    omissions: (total: number) => count(total, 'veld valt', 'velden vallen') + ' buiten deze selectie.',
    branchSuffix: 'familietak',
    otherSuffix: 'overige-personen',
  },
  export: {
    title: 'Een kopie maken',
    fileVersion: 'Bestandsversie',
    explanation:
      'Bij een versiewissel passen we de bestandskop, tekstregels en gedeelde notities aan. Controleer de overige gegevens in uw doelprogramma. Bewaar ook het origineel.',
    prepare: 'Kopie voorbereiden',
    compatibility: 'Controleer deze velden op compatibiliteit',
    download: 'Kopie downloaden',
  },
  deathReview: {
    title: 'Overlijden beoordelen',
    help: 'Deze aanwijzingen komen alleen uit het geopende bestand. Ze wijzigen geen gegevens en maken niemand zichtbaar op de website.',
    thresholds: 'Onderzoeksregels',
    years: 'Vermoedelijk overleden na meer dan (jaar)',
    yearsHelp: 'Gerekend vanaf de geboorte of, zonder geboortedatum, vanaf het overlijden van beide ouders.',
    lead: 'Onderzoeken als beide ouders minstens zo lang overleden zijn (jaar)',
    invalid:
      'Kies een gehele leeftijd van 100 tot 150 jaar en een kortere onderzoekstermijn van minstens 1 jaar.',
    reset: 'Standaardwaarden herstellen',
    group: 'Selectie',
    search: 'Zoek op naam of nummer',
    more: 'Meer tonen',
    shown: (n: number, total: number) => formatNumber(n) + ' van ' + count(total, 'persoon', 'personen'),
    labels: {
      lead: 'Nader onderzoeken · ouders',
      birth: 'Vermoedelijk overleden · geboorte',
      parents: 'Vermoedelijk overleden · ouders',
      burial: 'Nader onderzoeken · begrafenis',
      dated: 'Overlijden met datum of jaar',
      marked: 'Overleden zonder datum',
      unknown: 'Onvoldoende gegevens',
    },
    reason: {
      lead: 'Overlijdens van de ouders',
      parents: 'Overlijdens van de ouders',
      birth: 'Geboorte',
      burial: 'Begrafenis',
      dated: 'Overlijden',
      marked: 'Als overleden aangeduid in het bestand',
      unknown: 'Geen eenduidige aanwijzing',
    },
    excluded: (n: number) =>
      count(n, 'persoon valt', 'personen vallen') +
      ' buiten de beoordeling wegens afscherming, een levensmelding of tegenstrijdige gegevens.',
  },
  research: {
    title: 'Privéonderzoek',
    search: 'Zoeken',
    names: 'Familienamen',
    places: 'Plaatsen',
    previous: 'Vorige',
    unavailable: 'Dit bestand kan niet als stamboom worden weergegeven.',
    missing: 'Deze pagina is niet beschikbaar.',
  },
  // Event labels by GEDCOM tag.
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
  calendarLabels: {
    GREGORIAN: 'gregoriaans',
    JULIAN: 'juliaans',
    FRENCH_R: 'republikeins',
    'FRENCH R': 'republikeins',
    HEBREW: 'hebreeuws',
  },
  sourceTitle: (id: string) => 'Bron ' + id,
  sourceQuality: (quality: string) => 'Bronkwaliteit ' + quality,
} as const
