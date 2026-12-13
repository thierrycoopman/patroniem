// Messages returned by the server.
export const server = {
  signInToManage: 'Meld u aan om de website te beheren.',
  signInRequired: 'Aanmelden vereist.',
  notSetUp: 'De website is nog niet ingericht.',
  noPublishedVersion: 'Geen gepubliceerde versie gevonden.',
  invalidRequest: 'Ongeldige aanvraag.',
  conflict:
    'Iemand anders heeft intussen iets opgeslagen, of u werkt in twee tabbladen. Vernieuw de pagina en voer uw wijziging opnieuw in.',
  versionGone: 'Deze versie bestaat niet meer.',
  unknownAction: 'Onbekende actie.',
  duplicatePersonId:
    'Twee personen hebben hetzelfde interne nummer. Er is niets opgeslagen. Vraag hulp aan de technische beheerder.',
  requestFailed: 'De aanvraag kon niet worden verwerkt. Controleer uw gegevens.',
  // Labels of entries in the version history.
  revision: {
    published: 'Gepubliceerd',
    restored: (id: number) => 'Versie ' + id + ' teruggezet',
    example: 'Voorbeeldfamilie',
  },
  media: {
    unavailable: 'Bestand niet beschikbaar.',
    notConnected: 'De mediabibliotheek is nog niet aangesloten.',
    tooLarge: 'Kies een bestand tot 25 MB.',
    wrongFormat: 'Kies een JPG-, PNG-, WebP- of PDF-bestand.',
    uploadTooLarge: 'Bestand te groot.',
  },
  corrections: {
    invalid: 'Controleer de melding.',
  },
}
