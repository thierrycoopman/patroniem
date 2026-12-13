// Website settings, page blocks, media library, backup and file import.
// Counts read naturally for one as well as for many: '1 persoon', '2 personen'.
const some = (n: number, one: string, many: string) =>
  n.toLocaleString('nl-BE') + ' ' + (n === 1 ? one : many)

export const adminSite = {
  // Reordering rows, in the menu editor and the block editor.
  order: {
    up: 'Omhoog',
    down: 'Omlaag',
    moveUp: (name: string) => name + ' omhoog',
    moveDown: (name: string) => name + ' omlaag',
  },
  settings: {
    heading: 'Website aanpassen',
    intro:
      'Kies hieronder wat u wilt aanpassen. Vergeet niet onderaan op Concept opslaan te drukken: bezoekers zien de wijziging pas nadat u publiceert.',
    tabsLabel: 'Onderdelen van de website',
    // Tabs that have no identical word in the shared vocabulary.
    tabs: {
      home: 'Startpagina',
      menu: 'Menu',
      pages: 'Pagina’s',
      theme: 'Vormgeving',
    },
    saved: 'Website-instellingen aangepast',
    previewTitle: 'Het voorbeeld toont wat u het laatst hebt opgeslagen',
    previewHint: 'Sla eerst op: het voorbeeld toont de laatst opgeslagen versie.',
    errors: {
      duplicateBranch:
        'Twee familietakken hebben dezelfde interne code. Verwijder de laatst toegevoegde tak en maak hem opnieuw.',
      missingRoot: (branch: string) =>
        'De startpersoon van ' + branch + ' bestaat niet meer. Kies bij Familietakken iemand anders.',
      duplicatePageOrCollection:
        'Twee pagina’s of verzamelingen hebben dezelfde interne code. Verwijder de laatst toegevoegde en maak ze opnieuw.',
      menuMissingPage: (id: string) =>
        'In het menu staat een pagina die niet meer bestaat (' + id + '). Haal ze uit het menu.',
      homeMissingCollection:
        'Op de startpagina staat een verzameling die niet meer bestaat. Vink ze uit bij Startpagina.',
      blockEmpty: (page: string) =>
        'Op ‘' + page + '’ is een onderdeel nog niet ingevuld. Maak een keuze of haal het onderdeel weg.',
      blockMissingCollection: (page: string) =>
        'Op ‘' + page + '’ staat een verzameling die niet meer bestaat. Kies een andere.',
      blockMissingStory: (page: string) =>
        'Op ‘' + page + '’ staat een verhaal dat niet meer bestaat. Kies een ander.',
      invalid: 'Er klopt iets niet in de instellingen. Er is niets opgeslagen.',
      fileTooLarge: 'Dit bestand is te groot (meer dan 200 kB).',
    },
    home: {
      siteName: 'Naam van de website',
      siteNameHint: 'Bijvoorbeeld Familie Lindendael. Staat onder meer in het tabblad van de browser.',
      heading: 'Grote titel boven het zoekvak',
      headingHint: 'De eerste zin die bezoekers lezen, bijvoorbeeld: Wie zoekt u?',
      brand: 'Korte naam linksboven',
      brandHint: 'Eén of twee woorden naast het boompje, bijvoorbeeld Lindendael.',
      welcome: 'Welkomstwoord',
      welcomeHint: 'Eén of twee zinnen die bezoekers op weg helpen.',
      blocksHeading: 'Extra onderdelen op de startpagina',
      blocksIntro:
        'Bouw de startpagina verder op met blokken, zoals een tekst, een verhaal of een familietak. Ze verschijnen onder het zoekvak, in deze volgorde.',
      collectionsHeading: 'Verzamelingen op de startpagina',
      collectionsIntro:
        'Vink aan welke verzamelingen met foto’s of documenten onderaan de startpagina komen.',
    },
    branches: {
      intro:
        'Een familietak is een deel van de familie dat u apart wilt voorstellen, bijvoorbeeld de Maesen uit Zele. Geef de tak een naam en kies bij wie de stamboom van die tak begint.',
      note: 'Wie bij een tak hoort, kiest u per persoon: open iemands fiche bij Personen en vink daar de tak aan.',
      name: 'Naam van de tak',
      place: 'Plaats of streek (mag leeg blijven)',
      description: 'Korte beschrijving voor bezoekers',
      root: 'Startpersoon',
      rootHint: 'De stamvader of stammoeder van deze tak. Daar begint de stamboom.',
      remove: 'Deze tak verwijderen',
      removeBlocked:
        'Verwijderen kan pas als er geen personen meer bij deze tak horen. Vink de tak eerst uit op hun fiche.',
      // Title stored for a newly added branch.
      newTitle: 'Nieuwe tak',
      add: 'Familietak toevoegen',
    },
    theme: {
      intro:
        'Kies de kleuren en letters van de website. Bezoekers kunnen zelf een andere vormgeving of grotere letters kiezen via Leesvoorkeuren.',
      linde: { name: 'Linde', description: 'Warm en klassiek, om rustig te lezen' },
      inkt: { name: 'Inkt', description: 'Helder en strak, om snel op te zoeken' },
    },
    tree: {
      generations: 'Hoeveel generaties toont de stamboom bij het openen?',
      mobile: 'Hoe opent de stamboom op een telefoon?',
      mobileList: 'Als lijst (leest makkelijker op een klein scherm)',
      mobileChart: 'Als schema',
      portraits: 'Portretfoto’s tonen in de stamboom',
    },
    menu: {
      intro:
        'Dit is het menu bovenaan elke pagina, van links naar rechts. Zet het belangrijkste vooraan en houd het kort: vijf tot zeven knoppen leest het prettigst.',
      remove: 'Uit het menu',
      removeLabel: (name: string) => name + ' uit het menu halen',
      removeTitle: 'De pagina zelf blijft bestaan.',
      notInMenu: 'Nog niet in het menu',
      add: (name: string) => name + ' toevoegen',
    },
    pages: {
      intro:
        'Een pagina bouwt u op uit onderdelen: een tekst, een verhaal, een stamboom, een verzameling foto’s… Een nieuwe pagina komt meteen in het menu te staan.',
      untitled: (number: number) => 'Pagina ' + number,
      title: 'Paginatitel',
      introduction: 'Inleiding bovenaan de pagina (mag leeg blijven)',
      confirmRemove: (title: string) =>
        'De pagina ‘' +
        title +
        '’ verwijderen? Ze verdwijnt ook uit het menu. De verhalen en bronnen die erop staan, blijven bestaan.',
      remove: 'Deze pagina verwijderen',
      // Title stored for a newly added page.
      newTitle: 'Nieuwe pagina',
      add: 'Pagina toevoegen',
    },
    collections: {
      intro:
        'Een verzameling is een map voor bronnen die bij elkaar horen, bijvoorbeeld Bidprentjes, Familiefoto’s of Akten. Bij elke bron kiest u zelf in welke verzameling ze hoort.',
      name: 'Naam van de verzameling',
      layout: 'Hoe tonen we deze verzameling?',
      layoutGallery: 'Met afbeeldingen (voor foto’s en prentjes)',
      layoutList: 'Als lijst met titels (voor akten)',
      // Title stored for a newly added collection.
      newTitle: 'Nieuwe verzameling',
      add: 'Verzameling toevoegen',
    },
    advanced: {
      summary: 'Voor gevorderden',
      intro: 'Instellingen rechtstreeks als tekst bewerken, bewaren of overnemen.',
      yamlTab: 'Instellingenbestand (YAML)',
      profileTab: 'Inleesprofiel (YAML)',
      note: 'Dit scherm is voor wie vertrouwd is met YAML-bestanden. Voor het gewone beheer hebt u het niet nodig: alles kan ook via de knoppen hierboven.',
      profileIntro:
        'Een inleesprofiel bevat regels voor stamboombestanden uit één bepaald programma, bijvoorbeeld hoe getuigen of bijnamen daarin genoteerd staan. Bij het inlezen kiest u zelf welke voorstellen u overneemt.',
      yamlIntro:
        'Hier staan alle instellingen van de website als tekst. Handig om ze te bewaren of over te nemen van een andere installatie.',
      profileLabel: 'Inleesprofiel in YAML',
      yamlLabel: 'Website in YAML',
      openFile: 'Instellingen uit een bestand openen',
      check: 'Op fouten controleren',
      download: 'Downloaden',
      undo: 'Mijn wijzigingen hier ongedaan maken',
      noErrors: 'Geen fouten gevonden. U kunt opslaan.',
    },
  },
  blocks: {
    remove: 'Weghalen',
    removeLabel: (name: string) => name + ' weghalen',
    removeTitle: 'Het verhaal, de bron of de persoon zelf blijft bestaan.',
    person: 'Persoon',
    choose: (name: string) => name + ' kiezen',
    chooseFromList: 'Kies uit de lijst…',
    latestCategory: 'Alleen verhalen uit deze rubriek',
    latestCategoryHint: 'Laat leeg om de recentste verhalen uit alle rubrieken te tonen.',
    empty: 'Er staan hier nog geen onderdelen.',
    kind: 'Soort onderdeel',
    add: 'Onderdeel toevoegen',
    hidePreview: 'Voorbeeld sluiten',
    showPreview: 'Voorbeeld van de onderdelen tonen',
    previewNote:
      'Zo zien bezoekers deze onderdelen. Ontbreekt er iets? Dan is die persoon, die bron of dat verhaal nog privé.',
  },
  media: {
    uploadFailed:
      'Het bestand is niet toegevoegd. Controleer uw internetverbinding en probeer het opnieuw. Lukt het nog niet? Meld u dan af en opnieuw aan.',
    unusable: (file: string) =>
      '‘' +
      file +
      '’ kan niet worden gebruikt. Kies een foto (JPG, PNG of WebP) of een PDF, tot 25 MB per bestand.',
    cannotProcess: 'Deze foto kan niet worden verwerkt. Probeer een ander bestand.',
    adding: (file: string) => 'Even geduld: ‘' + file + '’ wordt toegevoegd…',
    ready: 'Bestanden klaar. Kies onderaan Concept opslaan om ze te bewaren.',
    cannotOpen: 'Dit bestand kan niet worden geopend. Probeer een ander bestand.',
    filesLegend: 'Foto’s of scans van dit document',
    filesIntro:
      'Voeg de foto of scan toe. Heeft één document meer kanten, zoals de voor- en achterkant van een bidprentje? Voeg ze dan hier samen toe. Maak voor elk ander document een aparte bron.',
    caption: (number: number) => 'Bijschrift ' + number,
    captionPlaceholder: 'Wat is hierop te zien?',
    downloadOriginal: 'Origineel downloaden',
    remove: 'Weghalen',
    chooseFiles: 'Bestanden kiezen op uw computer (foto of PDF, tot 25 MB per bestand)',
    heading: 'Foto’s en documenten',
    add: 'Foto of document toevoegen',
    intro:
      'Alle foto’s, akten, bidprentjes en andere documenten die u hebt toegevoegd. Kies een afbeelding om de beschrijving aan te passen, personen te koppelen of te kiezen of bezoekers ze mogen zien.',
    searchByTitle: 'Zoek op titel',
    collection: 'Verzameling',
    allCollections: 'Alle verzamelingen',
    privateOnly: 'Alleen tonen wat nog privé is',
    count: (n: number) => n.toLocaleString('nl-BE') + (n === 1 ? ' bestand' : ' bestanden'),
    nothingFound: 'Niets gevonden. Pas uw zoekterm of keuze aan.',
    empty: 'Er zijn nog geen foto’s of documenten. Kies ‘Foto of document toevoegen’ om te beginnen.',
    // Shown on a tile that has no image to preview.
    pdf: 'PDF',
    privateToReview: 'Privé · nog na te kijken',
    showNext: (n: number) => 'Volgende ' + n + ' tonen',
    relatedSummary: 'Bronnen en familietakken verbinden',
    relatedIntro:
      'Hoort er een foto of document bij dit verhaal? Vink het aan: bezoekers vinden het dan onder het verhaal.',
    searchSource: 'Zoek een bron op titel',
  },
  backup: {
    invalidFileName:
      'Een van de bestanden heeft een ongeldige naam. De reservekopie is niet gemaakt. Vraag hulp aan de technische beheerder.',
    fetchingArchive: 'Privéarchief ophalen…',
    archiveUnavailable:
      'Het privéarchief kan nu niet worden opgehaald. Er is geen reservekopie gemaakt. Probeer het later opnieuw.',
    archiveDamaged:
      'Het stamboombestand is onderweg beschadigd geraakt. Er is geen reservekopie gemaakt. Probeer het opnieuw.',
    fetchingFile: (number: number, total: number) =>
      'Even geduld: bestand ' + number + ' van ' + total + ' wordt opgehaald…',
    fileUnavailable:
      'Een foto of document kon niet worden opgehaald. Er is geen reservekopie gemaakt. Probeer het opnieuw.',
    fileDamaged:
      'Een foto of document is onderweg beschadigd geraakt. Er is geen reservekopie gemaakt. Probeer het opnieuw.',
    done: 'De reservekopie is klaar. U vindt ze in uw map Downloads. Bewaar ze op een veilige plaats, bijvoorbeeld op een externe schijf.',
    notABackup:
      'Dit bestand is geen reservekopie van Patroniem. Kies het ZIP-bestand dat u hier eerder hebt gedownload.',
    otherSite:
      'Deze reservekopie hoort bij een andere website of bij een andere versie van Patroniem. Er is niets teruggezet.',
    confirmRestore: (people: number, sources: number, stories: number) =>
      'In deze reservekopie ' +
      (people === 1 ? 'zit ' : 'zitten ') +
      some(people, 'persoon', 'personen') +
      ', ' +
      some(sources, 'bron', 'bronnen') +
      ' en ' +
      some(stories, 'verhaal', 'verhalen') +
      '.\n\nWilt u uw huidige concept hierdoor vervangen? Alle bronnen en verhalen worden weer privé tot u ze hebt nagekeken. De website zelf verandert pas als u publiceert.',
    fileMissing: 'In de reservekopie ontbreekt een foto of document. Er is niets teruggezet.',
    checkingFile: (number: number, total: number) =>
      'Even geduld: bestand ' + number + ' van ' + total + ' wordt nagekeken…',
    fileChanged:
      'Een foto of document in de reservekopie is beschadigd of gewijzigd. Er is niets teruggezet.',
    // Label of the saved version in the history.
    restoredLabel: 'Reservekopie teruggezet',
    restoreFailed: 'Terugzetten is niet gelukt. Uw huidige concept is ongewijzigd.',
    restored: 'Teruggezet als concept. Kijk de bronnen en verhalen opnieuw na voor u publiceert.',
    unreadable: 'Dit bestand kan niet worden gelezen. Er is niets gewijzigd.',
    heading: 'Reservekopie',
    intro:
      'Een reservekopie is één bestand met alles erin: de personen, verhalen, foto’s, documenten en de instellingen van de website. Gaat er ooit iets mis, dan kunt u alles terugzetten.',
    habit: 'Maak er een gewoonte van: bijvoorbeeld elke maand, en altijd voor u een stamboombestand inleest.',
    privacyNote:
      'De reservekopie bevat ook privégegevens van levende personen en is niet beveiligd met een wachtwoord. Bewaar ze dus op een veilige plaats en stuur ze niet zomaar door.',
    archiveNote:
      'Ook het oorspronkelijke stamboombestand van het privéarchief zit erbij (origineel.ged). Als u later een reservekopie terugzet, blijft dat oorspronkelijke bestand ongewijzigd.',
    download: 'Reservekopie downloaden',
    restoreHeading: 'Een reservekopie terugzetten',
    restoreIntro:
      'Hiermee vervangt u het hele concept door de inhoud van een reservekopie. Gebruik alleen een kopie die u hier zelf hebt gedownload en die niet is aangepast. Bronnen en verhalen worden weer privé, ook als ze al online stonden. U krijgt eerst te zien wat erin zit en moet nog bevestigen.',
    undoHint: 'Wilt u alleen een recente fout ongedaan maken? Dat gaat eenvoudiger via {link}.',
    undoHintLink: 'Vorige versies',
    chooseFile: 'Kies de reservekopie op uw computer (een ZIP-bestand)',
    restore: 'Kopie nakijken en terugzetten',
  },
  importer: {
    // Person details that can differ between the file and Patroniem.
    fields: {
      first: 'Voornamen',
      last: 'Familienaam',
      birth: 'Geboortedatum',
      birthPlace: 'Geboorteplaats',
      death: 'Overlijdensdatum',
      deathPlace: 'Overlijdensplaats',
      occupation: 'Beroep',
      sex: 'Geslacht',
    },
    errors: {
      sameTarget:
        'U hebt twee personen uit het bestand aan dezelfde persoon in Patroniem gekoppeld. Ga terug met Vorige keuze en pas één van beide aan.',
      ancestryCycle:
        'Met deze keuzes zou iemand zijn eigen voorouder worden. Ga terug met Vorige keuze en kijk na wie u aan wie hebt gekoppeld. Er is niets opgeslagen.',
      originExists:
        'Er bestaat al een herkomst met deze naam. Kies die in de lijst hierboven, of geef een andere naam.',
      alreadyImported: 'Precies dit bestand hebt u al eens ingelezen. Er is niets gewijzigd.',
      noPeople: 'In dit bestand staan geen personen. Controleer of u het juiste bestand hebt gekozen.',
      unreadable:
        'Dit bestand kan niet worden gelezen. Kies een GEDCOM-bestand (.ged) uit uw stamboomprogramma.',
      failed: 'Het inlezen is niet gelukt. Er is niets opgeslagen.',
    },
    // Label of the saved version in the history.
    savedLabel: (origin: string) => 'Bestand ingelezen · ' + origin,
    heading: 'Stamboombestand inlezen',
    stop: 'Stoppen zonder iets te wijzigen',
    difference: {
      inFile: (lifetime: string, birthPlace?: string) =>
        'In het bestand: ' + lifetime + ' · ' + (birthPlace || 'geboorteplaats onbekend'),
      question: 'Staat deze persoon al in Patroniem?',
      advice:
        'Vergelijk de jaartallen en de plaats. Twijfelt u? Kies dan de laatste keuze: liever twee fiches die u later samenvoegt dan twee mensen op één fiche.',
      // sameHint: the file carries the same reference number as at the previous import.
      yes: (description: string, sameHint: boolean) =>
        'Ja, dit is ' + description + (sameHint ? ' (zelfde kenmerk als bij de vorige keer inlezen)' : ''),
      no: 'Nee, dit is iemand anders. Voeg toe als nieuwe persoon.',
      differs:
        'Het bestand zegt hier en daar iets anders dan Patroniem. Vink aan wat u uit het bestand wilt overnemen. Wat u niet aanvinkt, blijft zoals het is.',
      same: 'De gegevens in het bestand zijn dezelfde als in Patroniem. Er valt niets te kiezen.',
      previously: (value: string) => 'Bij de vorige keer inlezen: ' + value,
      current: (value: string) => 'Nu in Patroniem: ' + value,
      replace: (value: string) => 'Vervangen door de waarde uit het bestand: ' + value,
      alwaysAdded:
        'Nieuwe familiebanden, andere namen en gebeurtenissen uit het bestand komen er altijd bij. De fiche wordt privé tot u ze hebt nagekeken.',
      next: 'Keuze opslaan en volgende',
      chooseFirst: 'Maak eerst een keuze hierboven.',
    },
    suggestions: {
      heading: 'Voorstellen uit uw inleesprofiel',
      intro:
        'Uw inleesprofiel herkent extra gegevens in dit bestand. Vink aan wat u wilt overnemen. Elk voorstel geldt voor alle vermeldingen die gevonden zijn. De betrokken fiches blijven privé tot u ze hebt nagekeken.',
      none: 'In dit bestand is niets gevonden waarop uw regels van toepassing zijn.',
      adopt: (n: number, label: string) =>
        n + ' ' + (n === 1 ? 'vermelding' : 'vermeldingen') + ' overnemen als ' + label.toLowerCase(),
      entry: (name: string, detail: string, line: number) => name + ' · ' + detail + ' · regel ' + line,
      next: 'Verder naar vergelijken',
    },
    start: {
      intro:
        'Houdt u of een familielid de stamboom bij in een ander programma? Bewaar hem daar als GEDCOM-bestand (.ged), het formaat dat alle stamboomprogramma’s kennen, en lees dat bestand hier in.',
      steps: [
        'Patroniem vergelijkt het bestand met wat er al staat.',
        'Lijkt iemand al in Patroniem te staan? Dan beslist u zelf, persoon per persoon.',
        'Pas op het einde slaat u op. Tot dan verandert er niets.',
      ],
      privacyNote:
        'Alles wat u inleest, blijft privé tot u het hebt nagekeken. Overgenomen worden: personen, familiebanden, gebeurtenissen en bronnen. Foto’s en notities blijven in uw eigen programma: bewaar het oorspronkelijke bestand dus goed.',
      chooseFile: 'Kies het stamboombestand op uw computer',
      origin: 'Van wie of uit welk programma komt dit bestand?',
      firstTime: 'Het is de eerste keer dat ik hiervan iets inlees',
      newerVersion: (origin: string) => 'Een nieuwere versie van: ' + origin,
      originName: 'Geef deze herkomst een naam (mag leeg blijven)',
      originNameHint:
        'Bijvoorbeeld ‘Stamboom van tante Lea’. Leest u later een nieuwere versie in, dan herkent Patroniem wat er veranderd is. Laat u dit leeg, dan gebruiken we de bestandsnaam.',
      newerVersionNote:
        'Kies dit alleen voor een nieuwere versie van dezelfde stamboom uit hetzelfde programma. Patroniem toont dan alleen wat er veranderd is. Personen die in het nieuwe bestand ontbreken, blijven in Patroniem staan.',
      useProfile: 'Voor gevorderden: ook de voorstellen uit mijn inleesprofiel bekijken',
      reading: 'Even geduld, het bestand wordt gelezen…',
      check: 'Bestand controleren',
      chooseFirst: 'Kies eerst een bestand.',
      workshop: 'Wilt u het bestand eerst rustig bekijken zonder iets te wijzigen? {link}',
      workshopLink: 'Open de GEDCOM-werkplaats',
    },
    review: {
      contents: (origin: string, people: number, sources: number) =>
        'In ‘' +
        origin +
        (people === 1 ? '’ staat ' : '’ staan ') +
        some(people, 'persoon', 'personen') +
        ' en ' +
        some(sources, 'bron', 'bronnen') +
        '.',
      progress: (number: number, total: number) => 'Persoon ' + number + ' van ' + total + ' om na te kijken',
      readyHeading: 'Klaar om op te slaan',
      reviewed: (n: number) =>
        'U hebt ' +
        n +
        (n === 1 ? ' persoon' : ' personen') +
        ' nagekeken. De andere personen uit het bestand zijn nieuw, of ongewijzigd sinds de vorige keer.',
      nothingToReview:
        'U hoeft niets na te kijken. Wie nog niet in Patroniem staat, komt erbij als nieuwe fiche. Wie ongewijzigd is sinds de vorige keer, blijft zoals hij is.',
      privacyNote:
        'Nieuwe en gewijzigde fiches en de ingelezen bronnen blijven privé tot u ze hebt nagekeken. Bezoekers merken dus nog niets.',
      apply: 'Toevoegen aan het concept',
      previous: 'Vorige keuze',
    },
  },
  // Import profile: rules that recognise extra data in a family tree file.
  profile: {
    // Also stored as the type of the event a rule creates.
    labels: {
      alternateName: 'Andere naam',
      witness: 'Getuige',
      occupation: 'Beroep',
      marriage: 'Huwelijk',
    },
    overlappingRules: (path: string) => 'Twee regels gelden voor hetzelfde veld bij ' + path + '.',
    personFieldRequired: (path: string) => 'Kies voor een naam of beroep een persoonsveld bij ' + path + '.',
    dialectMismatch: (dialect: string) =>
      'Dit profiel verwacht GEDCOM ' + dialect + '. Open het bestand opnieuw zonder inleesprofiel.',
    encodingMismatch: 'De tekenset wijkt af van het profiel. Controleer het bestand in de werkplaats.',
  },
}
