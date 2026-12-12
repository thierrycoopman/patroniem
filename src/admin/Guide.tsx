import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowRight, Printer } from 'lucide-react'
import { SearchBox, simplify } from './fields'

const lessons = [
  [
    'begin',
    'Uw eerste bezoek',
    'Waar begin ik?',
    '',
    [
      'Open Beheer. Op de beveiligde familiesite vult u uw toegelaten e-mailadres in. Vul de code uit uw e-mail in op het aanmeldscherm. Deel deze code met niemand.',
      'Kies Overzicht. U ziet de laatste wijzigingen. Kies een taak in het beheermenu. Op een telefoon staat het menu boven de inhoud.',
      'Probeer eerst een verhaal. Bewaar het als concept zonder de controle aan te vinken. Alleen beheerders kunnen het dan lezen.',
      'Kies na het werk Afmelden onderaan. Sluit ook alle geopende voorbeelden en werkplaatsen.',
    ],
    'Kies bovenaan Leesvoorkeuren (Aa) om de tekst groter te maken. U kunt deze handleiding ook afdrukken.',
  ],
  [
    'verhalen',
    'Een verhaal of nieuwsbericht schrijven',
    'Tekst, opmaak en afbeeldingen',
    'verhalen/nieuw',
    [
      'Kies Verhalen en daarna Verhaal schrijven. Om iets aan te passen, kiest u de titel van een bestaand verhaal.',
      'Geef het verhaal een herkenbare titel. Kies eventueel een afbeelding. Vul een categorie in, bijvoorbeeld Reünies of Nieuws, en de datum van het artikel.',
      'Schrijf in het grote tekstvak. Selecteer een paar woorden en kies Vet of Cursief. Klik in een alinea en kies Tussenkop om een lang verhaal op te delen. Met Ongedaan maken draait u een stap terug.',
      'Open Bronnen en familietakken verbinden. Zoek bijvoorbeeld het bidprentje dat u eerder bewaarde. Vink de juiste bron of tak aan. Zoek onder Betrokken personen naar de mensen in het verhaal.',
      'Open Voorbeeld van het verhaal. Controleer de tekst en de foto. Vink de controle alleen aan als u zeker bent van de privacy en de rechten.',
      'Kies Concept opslaan. Voeg het verhaal bij Website toe aan een pagina of de startpagina. Controleer daarna het voorbeeld bij Publiceren.',
    ],
    'Via Artikel als Markdown-bestand kunt u de tekst apart bewaren of inlezen. Bij een onderbreking kunt u in hetzelfde tabblad Verder schrijven kiezen. Deze tijdelijke kopie verdwijnt als u het tabblad sluit. Bewaar daarom regelmatig uw concept.',
  ],
  [
    'media',
    'Een foto, document of bidprentje toevoegen',
    'Scans en bestanden bij elkaar bewaren',
    'media',
    [
      'Kies Mediabibliotheek en dan Bestand toevoegen. Geef een duidelijke titel, bijvoorbeeld Bidprentje van Marie, 1892.',
      'Kies bij Bestanden toevoegen een foto of PDF. Voor een bidprentje kiest u eerst de voorkant en daarna de achterkant. Wacht tot elke upload klaar is. Gebruik per document één bron.',
      'Typ bij elk bestand wat erop staat. Kies de verzameling, bijvoorbeeld Bidprentjes. Vul de plaats, de datum en de herkomst in. Bij Transcriptie kunt u de tekst van de scan overtypen.',
      'Zoek bij Betrokken personen de juiste naam en controleer de jaartallen. Klik de persoon aan en vermeld de rol, bijvoorbeeld overledene of getuige.',
      'Lees ook de achterkant. Staan er namen, adressen of gezichten van levende mensen op? Laat de controle dan uit. Een PDF wordt in zijn geheel gedeeld als u hem goedkeurt.',
      'Kies Concept opslaan. Zoek de titel terug in de Mediabibliotheek. Via de kaart kunt u later opnieuw bewerken.',
    ],
    'U kunt JPG, PNG, WebP en PDF gebruiken, tot 25 MB per bestand. Loskoppelen haalt een bestand uit de bron. Oude versies kunnen het nog bevatten.',
  ],
  [
    'pagina',
    'Een pagina samenstellen',
    'Tekst, een stamboom en een verzameling op één pagina',
    'website',
    [
      'Kies Website en daarna Pagina’s. Kies Pagina toevoegen of zoek de bestaande pagina.',
      'Vul de paginatitel en een korte inleiding in. Kies voor elk onderdeel wat u wilt tonen. Voor een stamboom zoekt u de startpersoon op naam en jaar.',
      'Kies Onderdeel toevoegen voor het volgende stuk. Gebruik de pijlen om de volgorde te wijzigen. Met het kruisje verwijdert u alleen deze plaatsing.',
      'Controleer het voorbeeld onder de onderdelen. Een nog niet goedgekeurde bron of een afgeschermde persoon ontbreekt in het bezoekersvoorbeeld.',
      'Kies Menu om de plaats in de navigatie te controleren. Kies Concept opslaan en daarna Publiceren om het volledige voorbeeld te openen.',
    ],
    'Gebruik een korte titel voor het menu. U hoeft geen technische instellingen of YAML te bewerken.',
  ],
  [
    'website',
    'De startpagina en het menu aanpassen',
    'Naam, inleiding, volgorde en vormgeving',
    'website',
    [
      'Kies Website en open Startpagina. De korte naam komt bovenaan te staan. De vraag boven het zoekvak en de inleiding helpen bezoekers op weg.',
      'Kies welke verzamelingen en extra onderdelen op de startpagina komen. Maak eerst een verzameling bij Verzamelingen. Voeg daarna de bronnen toe via Bronnen.',
      'Kies Menu. Klik op een onderdeel onder de lijst om het toe te voegen. Verplaats het met de pijlen. Het kruisje verwijdert een menuknop, de pagina blijft bestaan.',
      'Kies Vormgeving voor de kleuren en de letters. Kies Concept opslaan. Open Opgeslagen voorbeeld en bekijk de site ook op uw telefoon.',
    ],
    'Een wijziging aan het menu verandert alle pagina’s. Houd de belangrijkste keuzes bovenaan.',
  ],
  [
    'personen',
    'Een persoon en familieleden aanvullen',
    'Ouders, partners, gebeurtenissen en privacy',
    'personen',
    [
      'Zoek eerst op familienaam en geboortejaar. Vergelijk ook de partner of de ouders voordat u iemand toevoegt.',
      'Open de juiste persoon. Vul alleen gegevens in die u kunt verantwoorden. Laat onbekende datums leeg.',
      'Zoek de ouders, partners of kinderen bij hun naam en controleer de jaartallen. Voeg gebeurtenissen en waar mogelijk een bron toe.',
      'Controleer de levensstatus. Bij twijfel kiest u onbekend. Laat het vakje voor tonen uit tot ook de tekst en foto nagekeken zijn.',
      'Kies Concept opslaan. Controleer de verwantschappen in het voorbeeld.',
    ],
    'Levende personen en personen met een onbekende levensstatus blijven afgeschermd. Een naam die u zelf in een tekst typt, wordt niet automatisch verborgen.',
  ],
  [
    'takken',
    'Een familietak beheren',
    'Een startpersoon kiezen en leden verbinden',
    'website',
    [
      'Kies Website en dan Familietakken. Open de juiste tak of kies Tak toevoegen.',
      'Vul de titel, de plaats en een korte toelichting in. Zoek de startpersoon op naam of jaar. Controleer de juiste persoon en kies Concept opslaan.',
      'Ga naar Personen. Open een lid van die tak en klap Familietakken uit. Vink een of meer takken aan en bewaar het concept.',
      'Controleer de lijst met leden in het voorbeeld. Herhaal dit voor ieder lid dat u wilt verbinden.',
    ],
    'Een startpersoon bepaalt waar de stamboom begint. Nakomelingen worden niet vanzelf lid van die tak.',
  ],
  [
    'publiceren',
    'Een concept controleren en publiceren',
    'Wat krijgen bezoekers te zien?',
    'publiceren',
    [
      'Kies Publiceren. Lees alle wijzigingen sinds de vorige publicatie, ook die van andere beheerders.',
      'Kies Voorbeeld bekijken. Het voorbeeld opent in een nieuw tabblad. Loop het menu na en open de foto’s, bronnen en persoonsfiches die u hebt gewijzigd.',
      'Ontbreekt iets? Controleer of het stuk is goedgekeurd, of alle betrokken personen zichtbaar mogen zijn en of het op een pagina of in een verzameling staat.',
      'Sluit het voorbeeld. Vink de controle aan als alle wijzigingen veilig zijn. Kies Nu publiceren. Kijk de website nog één keer na.',
    ],
    'U publiceert het hele concept in één keer. Een nieuwe privacybeperking kan wel meteen een eerder gepubliceerd stuk verbergen.',
  ],
  [
    'herstellen',
    'Een fout herstellen',
    'Een eerdere versie terughalen',
    'geschiedenis',
    [
      'Is er nog niets opgeslagen? Gebruik Ongedaan maken in het tekstvak of kies Annuleren.',
      'Is de fout al opgeslagen? Noteer het versienummer van het huidige concept. Maak eerst een reservekopie. Open Geschiedenis en zoek de laatste juiste versie.',
      'Kies Herstellen en bevestig alleen als u het hele concept wilt vervangen. Ook andere wijzigingen sinds die versie gaan dan terug.',
      'Controleer de herstelde bronnen, verhalen en personen opnieuw. Goedkeuringen kunnen zijn ingetrokken. Bekijk het voorbeeld voor u opnieuw publiceert.',
    ],
    'Wilt u maar één tikfout verbeteren? Open dan het verhaal of de persoon en pas alleen die tekst aan.',
  ],
  [
    'inlezen',
    'Een stamboombestand controleren',
    'GEDCOM inlezen of veilig uitproberen',
    'werkplaats',
    [
      'Maak eerst een reservekopie. GEDCOM is een bestand met stamboomgegevens. Open voor een proef de GEDCOM-werkplaats en kies Werkplaats openen.',
      'Kies een bestand of probeer het voorbeeld. U kunt de stamboom bekijken, vergelijken of een tak bewaren. Bewaar wijzigingen als bestand voordat u het venster sluit.',
      'Om gegevens aan de website toe te voegen kiest u Bestand inlezen. Kies het bestand en daarna Bestand controleren. Controleer nieuwe personen, verschillen en koppelingen afzonderlijk.',
      'Bij twijfel neemt u een voorstel niet over. Controleer altijd de privacy van de ingevoerde personen voordat u publiceert.',
    ],
    'De werkplaats verandert het bewaarde origineel niet. Een volledig privéarchief kan veel groter zijn dan de selectie op de website. Lees dat niet zomaar opnieuw in.',
  ],
  [
    'reservekopie',
    'Een reservekopie maken',
    'Bestanden veilig bewaren en terugzetten',
    'reservekopie',
    [
      'Kies Reservekopie en download het concept. Wacht tot de download klaar is. Zorg voor voldoende ruimte voor de afbeeldingen en documenten.',
      'Bewaar het bestand op een beveiligde plaats. Het kan privégegevens bevatten. Bewaar het oorspronkelijke stamboombestand ook afzonderlijk.',
      'Wilt u terugzetten? Maak eerst een kopie van de huidige toestand. Kies het eerder gedownloade bestand en controleer de aantallen.',
      'Zet alleen een vertrouwde kopie van dezelfde familie terug. Controleer alle wijzigingen en goedkeuringen in het nieuwe concept.',
    ],
    'De kopie van het concept bevat geen inloggegevens, meldingen of versiegeschiedenis.',
  ],
  [
    'meldingen',
    'Een verbetering van een bezoeker nakijken',
    'Voorstellen zorgvuldig verwerken',
    'meldingen',
    [
      'Kies Meldingen en lees het voorstel. Open de persoon waarover het gaat.',
      'Vergelijk de opmerking met een akte of andere bron. Pas de persoonsfiche alleen aan als u voldoende bewijs hebt.',
      'Bewaar het concept en controleer het voorbeeld. Neem geen persoonlijke contactgegevens over in een openbare tekst.',
    ],
    'Een melding wijzigt de stamboom nooit vanzelf.',
  ],
] as const

export function Guide() {
  const { id } = useParams()
  const [query, set] = useState('')
  const selected = lessons.find((l) => l[0] === id)
  const results = lessons.filter((l) => simplify(l.flat(2).join(' ')).includes(simplify(query)))
  return (
    <div className="guide">
      <div className="ad-heading">
        <h2>Handleiding</h2>
        <button className="btn" onClick={() => window.print()}>
          <Printer size={18} />
          {selected ? 'Deze uitleg afdrukken' : 'Alles afdrukken'}
        </button>
      </div>
      {!selected && (
        <div className="guide-menu">
          <p>Wat wilt u doen? Kies een onderwerp voor uitleg in kleine stappen.</p>
          <SearchBox label="Zoek bijvoorbeeld op foto, tak of publiceren" value={query} change={set} />
          {results.map(([slug, title, summary]) => (
            <Link className="ad-record" key={slug} to={'/beheer/handleiding/' + slug}>
              <span>
                <strong>{title}</strong>
                <small>{summary}</small>
              </span>
              <ArrowRight />
            </Link>
          ))}
          {!results.length && (
            <p>
              Geen uitleg gevonden.{' '}
              <button className="ad-link" onClick={() => set('')}>
                Alle onderwerpen tonen
              </button>
            </p>
          )}
        </div>
      )}
      {(selected ? [selected] : lessons).map(([slug, title, summary, path, steps, tip]) => (
        <article key={slug} className={selected ? '' : 'print-only'}>
          <Link to="/beheer/handleiding">← Alle onderwerpen</Link>
          <h3>{title}</h3>
          <p>{summary}</p>
          <ol>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="ad-note">{tip}</p>
          <Link className="btn primary" to={'/beheer/' + path}>
            Ga naar {sectionsName(path)} <ArrowRight size={18} />
          </Link>
        </article>
      ))}
    </div>
  )
}
function sectionsName(path: string) {
  return (
    (
      {
        'verhalen/nieuw': 'Verhaal schrijven',
        werkplaats: 'de GEDCOM-werkplaats',
        media: 'de mediabibliotheek',
      } as Record<string, string>
    )[path] ||
    path ||
    'het overzicht'
  )
}
