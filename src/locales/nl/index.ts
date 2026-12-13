export const nl = {
  home: 'Start',
  branches: 'Familietakken',
  statistics: 'Statistieken',
  people: 'Familienamen',
  places: 'Plaatsen',
  collections: 'Collecties',
  admin: 'Beheer',
  workshop: 'Werkplaats',
  search: 'Zoeken',
  more: 'Uitgebreid zoeken',
  placeholder: 'Voornaam of familienaam',
  tree: 'Stamboom',
  stories: 'Verhalen',
  persons: 'Personen',
  portrait: 'Familieportretten',
  all: 'Alle personen',
  missing: 'Deze pagina is niet beschikbaar.',
  back: 'Terug naar de startpagina',
  waiting: 'Even geduld…',
}

export const validationText = {
  field: (path: string) => `Controleer de instelling bij ${path}. De waarde ontbreekt of is niet toegestaan.`,
  duplicate: (path: string) => `Gebruik een unieke code voor elk onderdeel bij ${path}.`,
  reference: (path: string) => `Een koppeling bij ${path} ontbreekt. Kies een bestaand onderdeel.`,
  pageCycle: 'Een pagina kan zichzelf niet rechtstreeks of via een andere pagina tonen.',
  selfLink: 'Een persoon kan niet aan zichzelf gekoppeld zijn.',
  ancestryCycle: 'Deze koppeling maakt iemand tot zijn eigen voorouder. Controleer de gezinsleden.',
  overlap: (path: string) => `Twee regels gelden voor hetzelfde veld bij ${path}.`,
  reservedKey: 'Deze sleutel is niet toegestaan. Kies een andere naam.',
  yamlSize: 'Gebruik een instellingenbestand van hoogstens 200.000 tekens.',
  invalidYaml: (line?: number) =>
    `Ongeldige YAML${line ? ' op regel ' + line : ''}. Controleer dubbele sleutels, aanhalingstekens en inspringing.`,
  yamlNodes: 'Gebruik gewone waarden zonder verwijzingen, ankers of speciale tags.',
  yamlKey: 'Gebruik tekst voor iedere sleutel.',
  finiteNumber: 'Gebruik een eindig getal.',
}

export const withdrawalText = {
  status: 'Offline gehaald',
  action: 'Meteen offline halen',
  confirm: 'Dit onderdeel meteen offline halen? De gegevens blijven beschikbaar in beheer.',
}
