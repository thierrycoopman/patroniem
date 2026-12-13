// Administration shell, record lists, person and content editors, publishing.
// Counts read naturally for one as well as for many: '1 persoon', '2 personen'.
const some = (n: number, one: string, many: string) =>
  n.toLocaleString('nl-BE') + ' ' + (n === 1 ? one : many)

export const admin = {
  // Shown wherever a person has neither a first nor a last name.
  nameUnknown: 'Naam onbekend',
  // Labels of the saved versions in the history list.
  history: {
    changed: (name: string) => name + ' aangepast',
    added: (name: string) => name + ' toegevoegd',
  },
  nav: {
    overview: 'Overzicht',
    guide: 'Handleiding',
    importFile: 'Stamboombestand inlezen',
    workshop: 'GEDCOM-werkplaats',
    media: 'Foto’s en documenten',
    website: 'Website',
    corrections: 'Meldingen',
    versions: 'Vorige versies',
    backup: 'Reservekopie',
    publish: 'Publiceren',
    headingContent: 'Inhoud',
    headingSite: 'Website en beheer',
  },
  shell: {
    opening: 'Het beheer wordt geopend…',
    saveFailed:
      'Opslaan is niet gelukt. Controleer uw internetverbinding en probeer het opnieuw. Uw invoer staat nog op het scherm.',
    helpForScreen: 'Uitleg bij dit scherm',
    notPublished: 'Nog niet gepubliceerd: nakijken',
    allOnline: 'Alles staat online',
    signOut: 'Afmelden',
    reviewAndPublish: 'Nakijken en publiceren',
    viewWebsite: 'Website bekijken',
    openArchive: 'Het volledige privéarchief openen in de werkplaats',
    published: 'Gepubliceerd. Bezoekers zien nu de nieuwe versie.',
    unknownScreen: 'Dit scherm bestaat niet',
    backToOverview: 'Terug naar het overzicht',
  },
  dashboard: {
    title: 'Wat wilt u doen?',
    pending: 'Er staan wijzigingen klaar die bezoekers nog niet zien',
    pendingDetail: 'Uw werk is veilig opgeslagen als concept. Kijk het na en publiceer wanneer u klaar bent.',
    onlineDetail: 'Bezoekers zien de laatste versie. Wat u nu wijzigt, blijft een concept tot u publiceert.',
    findPerson: 'Een persoon opzoeken of toevoegen',
    peopleDetail: (people: number, restricted: number) =>
      people.toLocaleString('nl-BE') +
      (people === 1 ? ' persoon' : ' personen') +
      ', waarvan ' +
      restricted.toLocaleString('nl-BE') +
      ' privé',
    writeStory: 'Een verhaal schrijven',
    storiesPrivate: (n: number) =>
      n.toLocaleString('nl-BE') + (n === 1 ? ' verhaal is' : ' verhalen zijn') + ' nog privé',
    storiesDetail: 'Een herinnering, een nieuwtje of een stukje familiegeschiedenis',
    addMedia: 'Een foto of document toevoegen',
    sourcesPrivate: (n: number) =>
      n.toLocaleString('nl-BE') + (n === 1 ? ' bron is' : ' bronnen zijn') + ' nog privé',
    mediaDetail: 'Foto’s, akten, bidprentjes en andere documenten',
    importFile: 'Een stamboombestand inlezen',
    importDetail: 'Neem gegevens over uit een ander stamboomprogramma (GEDCOM)',
    editWebsite: 'De website aanpassen',
    websiteDetail: 'Startpagina, menu, pagina’s en vormgeving',
    openGuide: 'Hulp nodig? Open de handleiding',
    guideDetail: 'Uitleg in kleine stappen, ook om af te drukken',
    lastSaved: 'Laatst opgeslagen',
    allVersions: 'Alle vorige versies',
    nothingSaved: 'Hier ziet u straks wat u het laatst hebt opgeslagen.',
  },
  records: {
    people: {
      add: 'Persoon toevoegen',
      count: (n: number) => n.toLocaleString('nl-BE') + (n === 1 ? ' persoon' : ' personen'),
      intro:
        'Zoek eerst of iemand al in de stamboom staat. Zo voorkomt u dat dezelfde persoon er twee keer in komt. Kies een naam om de fiche te openen.',
      back: 'Terug naar personen',
      search: 'Zoek op naam, plaats of jaartal',
    },
    sources: {
      add: 'Bron toevoegen',
      count: (n: number) => n.toLocaleString('nl-BE') + (n === 1 ? ' bron' : ' bronnen'),
      intro:
        'Een bron is een akte, foto, bidprentje of ander document dat iets over de familie vertelt of bewijst. Hier staan ze in een lijst. Bij Foto’s en documenten ziet u dezelfde bronnen als afbeeldingen.',
      back: 'Terug naar bronnen',
      search: 'Zoek op titel',
    },
    stories: {
      add: 'Verhaal schrijven',
      count: (n: number) => n.toLocaleString('nl-BE') + (n === 1 ? ' verhaal' : ' verhalen'),
      intro:
        'Verhalen zijn teksten voor bezoekers: een herinnering, een nieuwtje of een stuk familiegeschiedenis. Kies een titel om verder te schrijven.',
      back: 'Terug naar verhalen',
      search: 'Zoek op titel',
    },
    notFound: 'Niet gevonden',
    notFoundWhy: 'Deze fiche bestaat niet meer. Misschien is ze intussen aangepast of teruggezet.',
    filterLabel: 'Wat wilt u zien?',
    filterAll: 'Alles tonen',
    filterPrivate: 'Alleen wat privé is',
    filterPublic: 'Alleen wat bezoekers zien',
    noMatch: 'Niets gevonden. Controleer de schrijfwijze of kies ‘Alles tonen’.',
    // `add` is the label of the button that adds a record of this kind.
    empty: (add: string) => 'Hier staat nog niets. Kies ‘' + add + '’ om te beginnen.',
    showNext: (n: number) => 'Volgende ' + n + ' tonen',
  },
  publish: {
    upToDate: 'De meest recente versie staat online.',
    upToDateDetail:
      'Er zijn geen wijzigingen die wachten. Zodra u iets opslaat, kunt u het hier nakijken en publiceren.',
    intro:
      'Publiceren zet uw concept online. Tot dan zien bezoekers de vorige versie. Volg deze drie stappen.',
    summary: (people: number, sources: number, stories: number) =>
      [
        some(people, 'persoon', 'personen'),
        some(sources, 'bron', 'bronnen'),
        some(stories, 'verhaal', 'verhalen'),
      ].join(' · '),
    stepPreview: 'Bekijk het voorbeeld',
    // `summary` is empty while the preview is still being prepared.
    previewText: (summary: string) =>
      'Zo ziet de website eruit na het publiceren: ' +
      (summary || 'het voorbeeld wordt klaargemaakt…') +
      '. Het voorbeeld opent in een nieuw tabblad.',
    stepChanges: 'Lees wat er verandert',
    changesIntro: 'Dit is opgeslagen sinds de vorige publicatie:',
    stepConfirm: 'Bevestig en publiceer',
    privacyNote:
      'Bezoekers zien alleen personen, bronnen en verhalen die u zelf zichtbaar hebt gemaakt. Let ook op namen van levende personen in teksten en op foto’s: die verbergt Patroniem niet vanzelf.',
    confirmCheck: 'Ik heb de wijzigingen nagekeken en de privacy van de betrokken personen gecontroleerd.',
    publishNow: 'Nu publiceren',
    checkFirst: 'Vink eerst het vakje hierboven aan.',
  },
  workshop: {
    intro:
      'GEDCOM is het bestandsformaat waarmee stamboomprogramma’s gegevens uitwisselen. In de werkplaats kunt u zo’n bestand rustig bekijken, controleren, vergelijken of opsplitsen.',
    sandbox:
      'De werkplaats is een oefenruimte. Wat u daar doet, verandert niets aan de website of aan uw concept. Het bestand blijft op uw eigen computer.',
    open: 'Werkplaats openen',
    download: 'Downloaden voor gebruik zonder internet',
    // {link} is the link to the import screen, labelled with nav.importFile.
    importInstead: 'Wilt u de gegevens uit een bestand echt aan de website toevoegen? Kies dan {link}.',
  },
  versions: {
    intro:
      'Elke keer dat u opslaat, bewaart Patroniem een versie. Is er iets misgelopen? Zet dan een eerdere versie terug. Die wordt uw nieuwe concept: de website zelf verandert pas als u opnieuw publiceert.',
    line: (date: string, id: number, current: boolean, online: boolean) =>
      date +
      ' · versie ' +
      id +
      (current ? ' · dit is uw huidige concept' : '') +
      (online ? ' · staat online' : ''),
    confirmRestore: (id: number, date: string) =>
      'Wilt u teruggaan naar versie ' +
      id +
      ' van ' +
      date +
      '?\n\nAlles wat daarna is opgeslagen, verdwijnt uit het concept. Bronnen en verhalen worden weer privé tot u ze hebt nagekeken. De versies van nu blijven bewaard in deze lijst.',
    restored: (id: number) => 'Versie ' + id + ' is teruggezet als concept. Kijk alles na voor u publiceert.',
    restore: 'Deze versie terugzetten',
  },
  person: {
    add: 'Persoon toevoegen',
    intro:
      'Vul in wat u weet. Alleen een naam is verplicht: de rest kunt u later aanvullen. Onderaan kiest u of bezoekers deze persoon mogen zien.',
    nameRequired: 'Vul minstens een voornaam of een familienaam in.',
    livingWithDeath:
      'Er is een overlijdensdatum ingevuld, maar onderaan staat dat deze persoon nog leeft. Pas een van de twee aan.',
    partnerIsRelative:
      'Dezelfde persoon staat bij Partners en ook bij Ouders of Kinderen. Haal die persoon op één van beide plaatsen weg.',
    ownAncestor:
      'Met deze ouders en kinderen zou iemand zijn eigen voorouder worden. Kijk na wie u bij Ouders en Kinderen hebt gekozen.',
    firstNames: 'Voornamen',
    lastName: 'Familienaam',
    sex: 'Geslacht',
    sexUnknown: 'Onbekend',
    sexFemale: 'Vrouw',
    sexMale: 'Man',
    occupation: 'Beroep',
    birthDate: 'Geboortedatum',
    birthPlace: 'Geboorteplaats',
    birthPlaceHint: 'De gemeente of het dorp, bijvoorbeeld Lokeren.',
    deathDate: 'Overlijdensdatum',
    deathPlace: 'Overlijdensplaats',
    aliases: 'Andere namen of schrijfwijzen',
    aliasesHint:
      'Bijvoorbeeld een roepnaam of de spelling uit een oude akte. Zet een komma tussen twee namen. Bezoekers vinden de persoon ook op deze namen.',
    photo: 'Portretfoto',
    photoHint:
      'Kiest u een nieuwe foto, dan wordt deze persoon eerst weer privé. Zo kunt u de foto nakijken voor bezoekers hem zien.',
    photoChanged: 'U hebt de foto gewijzigd.',
    bio: 'Korte levensbeschrijving',
    bioHint: 'Enkele zinnen over wie deze persoon was. Een langer verhaal schrijft u bij Verhalen.',
    family: 'Gezin',
    familyIntro:
      'Verbind deze persoon met familieleden die al in de stamboom staan. Staat iemand er nog niet in? Sla deze fiche dan eerst op en voeg die persoon toe bij Personen.',
    parents: 'Ouders',
    partners: 'Partners',
    partnersHint: 'Een echtgenoot, echtgenote of andere levenspartner. Meer dan één partner kan.',
    children: 'Kinderen',
    events: 'Gebeurtenissen in dit leven',
    eventsIntro:
      'Bijvoorbeeld een doop, huwelijk, verhuizing of begrafenis. Geboorte en overlijden vult u bovenaan in. Hebt u een akte of foto die de gebeurtenis bewijst? Kies die dan als bron.',
    // Suggestions offered for the kind of event; the editor may type anything else.
    eventTypes: [
      'Doop',
      'Huwelijk',
      'Echtscheiding',
      'Begrafenis',
      'Verhuizing',
      'Beroep',
      'Militaire dienst',
      'Emigratie',
    ],
    eventType: 'Wat gebeurde er?',
    eventTypePlaceholder: 'Bijvoorbeeld Huwelijk',
    eventDate: 'Datum',
    eventPlace: 'Plaats',
    eventSource: 'Bron (akte, foto of document)',
    eventNoSource: 'Nog geen bron',
    eventNote: 'Toelichting (mag leeg blijven)',
    removeEvent: 'Deze gebeurtenis weghalen',
    addEvent: 'Gebeurtenis toevoegen',
    branchesIntro: 'Vink aan bij welke tak of takken deze persoon hoort. Dit mag ook leeg blijven.',
    visibility: 'Wie mag deze persoon zien?',
    deceasedQuestion: 'Is deze persoon overleden?',
    statusChanged: 'U hebt gewijzigd of deze persoon overleden is.',
    deceased: 'Ja, overleden',
    living: 'Nee, nog in leven',
    statusUnknown: 'Dat weet ik niet zeker',
    showCheck: 'Ik heb de gegevens en de foto nagekeken. Toon deze persoon aan bezoekers.',
    // `reason` is photoChanged or statusChanged.
    hiddenAgain: (reason: string) =>
      reason + ' Daarom staat deze persoon weer op privé. Vink het vakje opnieuw aan als alles klopt.',
    willBeVisible: 'Na de volgende publicatie kan iedereen deze persoon op de website zien.',
    onlyAdmins: 'Zolang het vakje uit staat, zien alleen de beheerders deze persoon.',
    staysPrivate:
      'Deze persoon blijft privé. Om de privacy te beschermen toont de website nooit levende personen, en ook niemand van wie u niet zeker weet of die overleden is.',
  },
  content: {
    writeStory: 'Verhaal schrijven',
    addSource: 'Bron toevoegen',
    sourceIntro:
      'Een bron is een akte, foto, bidprentje of ander document. Geef het een duidelijke titel, voeg het bestand toe en kies wie erop of erin voorkomt.',
    unsavedInTab:
      'Nog niet opgeslagen. Uw werk staat tijdelijk in dit tabblad. Kies Concept opslaan om het echt te bewaren.',
    unsaved: 'Nog niet opgeslagen. Kies Concept opslaan om uw werk te bewaren.',
    recovery: 'U was hier eerder aan het werk en hebt toen niet opgeslagen. Wilt u daarmee verdergaan?',
    resume: 'Verder schrijven',
    startOver: 'Nee, opnieuw beginnen',
    title: 'Titel',
    storyTitlePlaceholder: 'Bijvoorbeeld: Een zondag op de hoeve',
    sourceTitlePlaceholder: 'Bijvoorbeeld: Bidprentje van Marie de Wilde, 1942',
    storyImage: 'Foto bovenaan het verhaal',
    collection: 'In welke verzameling hoort dit?',
    collectionAuto: 'Laat Patroniem kiezen',
    documentDate: 'Datum van het document',
    place: 'Plaats',
    placeHint: 'Waar het document is opgemaakt of de foto is genomen.',
    citation: 'Bronvermelding',
    citationHint:
      'Waar wordt het origineel bewaard? Bijvoorbeeld: Rijksarchief Gent, burgerlijke stand Lokeren, huwelijken 1898, akte 24. Of: familiealbum van tante Lea.',
    fileSummary: 'Voor gevorderden: het verhaal als tekstbestand bewaren of inlezen',
    fileIntro:
      'U kunt het verhaal downloaden als Markdown-bestand (.md), een eenvoudig tekstbestand, en het later weer inlezen. De titel, de tekst en de koppelingen gaan mee. De foto en uw keuze over zichtbaarheid niet.',
    downloadStory: 'Verhaal downloaden',
    readStory: 'Een verhaal uit een bestand inlezen',
    fileTooLarge: 'Dit bestand is te groot. Kies een tekstbestand tot 500 kB.',
    confirmReplace:
      'De titel, tekst en koppelingen die er nu staan, worden vervangen door die uit het bestand. Doorgaan?',
    fileUnreadable: 'Dit bestand kan niet worden gelezen. Kies een Markdown-bestand (.md).',
    transcription: 'Transcriptie',
    transcriptionHint:
      'Typ hier over wat er in het document staat. Zo kunnen bezoekers een moeilijk leesbaar handschrift toch lezen. Dit mag leeg blijven.',
    people: 'Betrokken personen',
    storyPeopleHint: 'Over wie gaat dit verhaal? Het verschijnt dan ook op hun persoonspagina.',
    sourcePeopleHint: 'Wie staat op de foto of wordt in het document genoemd?',
    roleOf: (name: string) => 'Rol van ' + name,
    rolePlaceholder: 'Bijvoorbeeld bruid, getuige of overledene',
    // Stands in the list of names below for a linked person who no longer exists.
    unknownPerson: 'een onbekende persoon',
    // `names` are the linked people who are still private.
    restricted: (isStory: boolean, names: string[]) =>
      (isStory ? 'Dit verhaal' : 'Deze bron') +
      ' blijft privé, omdat ' +
      names.join(', ') +
      ' ' +
      (names.length === 1 ? 'zelf nog privé is' : 'zelf nog privé zijn') +
      '. Maak eerst die ' +
      (names.length === 1 ? 'persoon' : 'personen') +
      ' zichtbaar, of haal de koppeling weg.',
    showCheck: 'Tekst, afbeeldingen en rechten zijn nagekeken. Toon dit aan bezoekers.',
    showCheckHint:
      'Vink dit pas aan als er geen levende personen herkenbaar in voorkomen en u de foto of tekst mag delen. Zolang het vakje uit staat, zien alleen de beheerders dit.',
  },
  picker: {
    removeNamed: (name: string) => name + ' weghalen',
    removeTitle: 'De persoon zelf blijft bestaan. Alleen deze koppeling verdwijnt.',
    remove: 'Weghalen',
    chooseOther: 'Iemand anders kiezen: typ een naam of jaartal',
    addSomeone: 'Typ een naam of jaartal om iemand toe te voegen',
    // Accessible name of the search box; `title` is the heading of the picker.
    searchName: (title: string) => title + ': zoek op naam of jaartal',
    nobody:
      'Niemand gevonden. Controleer de schrijfwijze. Staat de persoon nog niet in de stamboom? Voeg die dan eerst toe bij Personen.',
  },
  form: {
    publishReminder: 'Bezoekers zien uw wijzigingen pas nadat u publiceert.',
  },
  picture: {
    label: 'Afbeelding',
    replace: (label: string) => label + ' vervangen',
    chosen: (label: string) => 'Gekozen: ' + label.toLowerCase(),
    unusable: 'Dit bestand kan niet worden gebruikt. Kies een foto (JPG, PNG of WebP) tot 12 MB.',
    unreadable: 'Deze foto kan niet worden geopend. Probeer een ander bestand.',
    remove: 'Foto weghalen',
  },
  writer: {
    textLabel: 'Tekst van het verhaal',
    toolbar: 'Tekst opmaken',
    bold: 'Vet',
    italic: 'Cursief',
    heading: 'Tussenkop',
    list: 'Lijst',
    quote: 'Citaat',
    undo: 'Ongedaan maken',
    redo: 'Opnieuw',
    category: 'Rubriek (mag leeg blijven)',
    categoryPlaceholder: 'Bijvoorbeeld Nieuws of Reünies',
    date: 'Datum van het verhaal',
    preview: 'Voorbeeld: zo lezen bezoekers het verhaal',
  },
  // Problems found while reading a story file (.md).
  article: {
    noHeader: 'Kies een artikel met een titel tussen twee regels met drie streepjes.',
    missingLink: 'Controleer de personen, takken en bronnen. Een koppeling ontbreekt op deze website.',
  },
  // Problems found while reading a YAML settings file.
  yaml: {
    tooLong: 'Gebruik een instellingenbestand van hoogstens 200.000 tekens.',
    invalid: (line?: number) =>
      'Ongeldige YAML' +
      (line ? ' op regel ' + line : '') +
      '. Controleer dubbele sleutels, aanhalingstekens en inspringing.',
    plainValues: 'Gebruik gewone waarden zonder verwijzingen, ankers of speciale tags.',
    textKeys: 'Gebruik tekst voor iedere sleutel.',
    finiteNumber: 'Gebruik een eindig getal.',
    // `path` is where the setting sits in the file, `detail` the name of the offending key.
    notAllowed: (path: string, detail: string) =>
      'Controleer de instelling bij ' + path + ' ' + detail + '. De waarde ontbreekt of is niet toegestaan.',
  },
}
