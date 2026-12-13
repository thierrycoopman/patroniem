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
      'Open Beheer. Op de beveiligde familiesite vult u uw e-mailadres in. U krijgt een e-mail met een code. Vul die code in op het aanmeldscherm. Deel ze met niemand.',
      'U komt op het Overzicht. Bovenaan leest u of alles online staat, of dat er nog wijzigingen op u wachten. Daaronder kiest u wat u wilt doen. Links staat het volledige menu. Op een telefoon staat dat menu boven de inhoud.',
      'Onthoud dit ene principe: opslaan is nog niet publiceren. Wat u opslaat, is een concept dat alleen beheerders zien. Bezoekers zien het pas nadat u bij Publiceren op Nu publiceren drukt.',
      'Probeer eerst een verhaal. Sla het op zonder het vakje voor bezoekers aan te vinken. Het blijft dan privé, wat u ook doet.',
      'Klaar met werken? Kies bovenaan Afmelden. Sluit ook de tabbladen met een voorbeeld of de werkplaats.',
    ],
    'Leest de tekst te klein? Kies helemaal bovenaan Leesvoorkeuren (Aa) voor grotere letters. Bij elk scherm vindt u bovenaan de knop Uitleg bij dit scherm. U kunt deze handleiding ook afdrukken.',
  ],
  [
    'verhalen',
    'Een verhaal of nieuwsbericht schrijven',
    'Tekst, opmaak en een foto',
    'verhalen/nieuw',
    [
      'Kies Verhalen en daarna Verhaal schrijven. Wilt u een bestaand verhaal aanpassen? Kies dan de titel in de lijst.',
      'Geef het verhaal een herkenbare titel. Kies eventueel een foto. Een rubriek, bijvoorbeeld Nieuws of Reünies, en een datum mogen, maar hoeven niet.',
      'Schrijf in het grote tekstvak. Selecteer enkele woorden en kies Vet of Cursief. Klik in een alinea en kies Tussenkop om een lang verhaal in te delen. Met Ongedaan maken zet u een stap terug.',
      'Zoek onder Betrokken personen wie in het verhaal voorkomt. Hoort er een foto of akte bij? Open dan Bronnen en familietakken verbinden en vink ze aan.',
      'Open Voorbeeld: zo lezen bezoekers het verhaal. Lees de tekst na. Vink het vakje ‘Toon dit aan bezoekers’ pas aan als u zeker bent van de privacy en van de rechten op de foto.',
      'Kies Concept opslaan. Wilt u het verhaal op een pagina of op de startpagina zetten? Dat doet u bij Website. Publiceer daarna via Publiceren.',
    ],
    'Wordt u onderbroken voor u hebt opgeslagen? Open het verhaal dan opnieuw in hetzelfde tabblad en kies Verder schrijven. Die tijdelijke kopie verdwijnt als u het tabblad sluit. Sla daarom geregeld op.',
  ],
  [
    'media',
    'Een foto, document of bidprentje toevoegen',
    'Scans en foto’s bij elkaar bewaren',
    'media',
    [
      'Kies Foto’s en documenten en dan Foto of document toevoegen. Geef een duidelijke titel, bijvoorbeeld Bidprentje van Marie de Wilde, 1942.',
      'Kies bij Bestanden kiezen op uw computer een foto of een PDF. Voor een bidprentje kiest u eerst de voorkant en daarna de achterkant. Wacht tot u de melding Bestanden klaar ziet. Gebruik één bron per document.',
      'Typ bij elk bestand een bijschrift: wat is erop te zien? Kies de verzameling, bijvoorbeeld Bidprentjes. Vul de datum en de plaats in. Bij Bronvermelding noteert u waar het origineel bewaard wordt. Bij Transcriptie kunt u de tekst van het document overtypen.',
      'Zoek bij Betrokken personen de juiste naam en kijk goed naar de jaartallen. Vul daarna de rol in, bijvoorbeeld overledene of getuige.',
      'Bekijk ook de achterkant. Staan er namen, adressen of gezichten van levende mensen op? Laat het vakje voor bezoekers dan uit. Een PDF wordt altijd in zijn geheel getoond.',
      'Kies Concept opslaan. U vindt de bron terug bij Foto’s en documenten. Kies de afbeelding om ze later aan te passen.',
    ],
    'U kunt foto’s (JPG, PNG, WebP) en PDF’s gebruiken, tot 25 MB per bestand. Weghalen maakt een bestand los van de bron. In eerdere versies kan het nog voorkomen.',
  ],
  [
    'pagina',
    'Een pagina samenstellen',
    'Tekst, een stamboom en een verzameling op één pagina',
    'website',
    [
      'Kies Website en daarna Pagina’s. Kies Pagina toevoegen, of zoek de pagina die u wilt aanpassen.',
      'Vul de paginatitel en een korte inleiding in. Een pagina bestaat uit onderdelen. Kies bij elk onderdeel wat u wilt tonen. Voor een stamboom zoekt u de startpersoon op naam en jaartal.',
      'Kies onderaan de soort en dan Onderdeel toevoegen voor het volgende stuk. Met Omhoog en Omlaag wijzigt u de volgorde. Weghalen verwijdert alleen deze plaats op de pagina: het verhaal of de bron zelf blijft bestaan.',
      'Kies Voorbeeld van de onderdelen tonen. Ontbreekt er iets? Dan is die bron, dat verhaal of die persoon nog privé.',
      'Kies Menu om te zien waar de pagina in het menu staat. Kies Concept opslaan en daarna Publiceren.',
    ],
    'Houd de paginatitel kort: hij komt ook in het menu. Technische instellingen hebt u hiervoor niet nodig.',
  ],
  [
    'website',
    'De startpagina en het menu aanpassen',
    'Naam, welkomstwoord, volgorde en vormgeving',
    'website',
    [
      'Kies Website en open Startpagina. De korte naam komt linksboven te staan. De grote titel boven het zoekvak en het welkomstwoord helpen bezoekers op weg.',
      'Kies welke verzamelingen en extra onderdelen op de startpagina komen. Een nieuwe verzameling maakt u eerst aan bij Verzamelingen. Daarna kiest u bij elke bron in welke verzameling ze hoort.',
      'Kies Menu. Met Omhoog en Omlaag verplaatst u een knop. Uit het menu haalt alleen de knop weg: de pagina blijft bestaan. Onderaan voegt u ontbrekende knoppen weer toe.',
      'Kies Vormgeving voor de kleuren en de letters. Kies Concept opslaan. Open daarna Voorbeeld bekijken en bekijk de site ook eens op uw telefoon.',
    ],
    'Het menu staat op elke pagina. Zet het belangrijkste vooraan en houd het kort.',
  ],
  [
    'personen',
    'Een persoon en familieleden aanvullen',
    'Ouders, partners, gebeurtenissen en privacy',
    'personen',
    [
      'Zoek eerst op familienaam en geboortejaar of de persoon al bestaat. Vergelijk ook de partner of de ouders. Zo voorkomt u dat iemand er twee keer in staat.',
      'Open de juiste persoon, of kies Persoon toevoegen. Vul alleen in wat u kunt staven. Weet u een datum niet? Laat het vak leeg. Weet u ze ongeveer? Schrijf dan ‘rond 1874’.',
      'Zoek bij Gezin de ouders, partners en kinderen op naam en kijk goed naar de jaartallen. Staat een familielid nog niet in de stamboom? Sla dan eerst op en voeg die persoon apart toe.',
      'Voeg bij Gebeurtenissen toe wat u weet, zoals een doop of huwelijk, en kies waar mogelijk een akte of foto als bron.',
      'Onderaan kiest u wie de persoon mag zien. Is de persoon overleden en hebt u alles nagekeken? Vink dan ‘Toon deze persoon aan bezoekers’ aan. Bij twijfel kiest u ‘Dat weet ik niet zeker’.',
      'Kies Concept opslaan. Bekijk de familiebanden in het voorbeeld voor u publiceert.',
    ],
    'Levende personen, en personen van wie u het niet zeker weet, blijven altijd privé. Let op: een naam die u zelf in een verhaal of bijschrift typt, verbergt Patroniem niet vanzelf.',
  ],
  [
    'takken',
    'Een familietak beheren',
    'Een startpersoon kiezen en leden verbinden',
    'website',
    [
      'Een familietak is een deel van de familie dat u apart voorstelt. Kies Website en dan Familietakken. Open de juiste tak of kies Familietak toevoegen.',
      'Vul de naam, de plaats en een korte beschrijving in. Zoek de startpersoon op naam of jaartal: daar begint de stamboom van die tak. Kies Concept opslaan.',
      'Ga naar Personen. Open iemand die bij de tak hoort en vink onderaan bij Familietakken de juiste tak aan. Sla op.',
      'Herhaal dit voor iedereen die bij de tak hoort. Bekijk de lijst in het voorbeeld.',
    ],
    'Nakomelingen van de startpersoon horen niet vanzelf bij de tak. U kiest dat per persoon.',
  ],
  [
    'publiceren',
    'Een concept nakijken en publiceren',
    'Wat krijgen bezoekers te zien?',
    'publiceren',
    [
      'Kies Publiceren. U doorloopt drie stappen. Lees eerst alles wat er sinds de vorige publicatie is opgeslagen, ook door andere beheerders.',
      'Kies Voorbeeld bekijken. Het voorbeeld opent in een nieuw tabblad. Loop het menu na en open de foto’s, bronnen en persoonspagina’s die u hebt gewijzigd.',
      'Ontbreekt er iets? Kijk dan na of het zichtbaar is gemaakt voor bezoekers, of alle betrokken personen zichtbaar zijn, en of het op een pagina of in een verzameling staat.',
      'Sluit het voorbeeld. Vink aan dat u alles hebt nagekeken en kies Nu publiceren. Bekijk de website daarna nog één keer.',
    ],
    'U publiceert altijd het hele concept in één keer. Maakt u iets of iemand privé, dan verdwijnt dat meteen van de website, ook zonder te publiceren.',
  ],
  [
    'herstellen',
    'Een fout herstellen',
    'Een vorige versie terugzetten',
    'geschiedenis',
    [
      'Hebt u nog niet opgeslagen? Gebruik dan Ongedaan maken in het tekstvak, of kies Annuleren.',
      'Is de fout al opgeslagen? Maak eerst een reservekopie. Open Vorige versies en zoek de laatste versie die nog goed was.',
      'Kies Deze versie terugzetten en bevestig. Let op: alles wat daarna is opgeslagen, verdwijnt uit het concept. De versies zelf blijven in de lijst, dus u kunt altijd weer terug.',
      'Na het terugzetten zijn bronnen en verhalen weer privé. Kijk ze na en maak ze opnieuw zichtbaar. Bekijk het voorbeeld voor u publiceert.',
    ],
    'Wilt u alleen een tikfout verbeteren? Open dan het verhaal of de persoon en pas alleen die tekst aan. Dat is eenvoudiger.',
  ],
  [
    'inlezen',
    'Een stamboombestand inlezen of uitproberen',
    'Gegevens overnemen uit een ander stamboomprogramma',
    'inlezen',
    [
      'GEDCOM is het bestandsformaat waarmee stamboomprogramma’s gegevens uitwisselen. Zo’n bestand eindigt op .ged. Maak altijd eerst een reservekopie.',
      'Wilt u alleen kijken wat erin staat? Open dan de GEDCOM-werkplaats en kies Werkplaats openen. Daar kunt u vrij uitproberen: de website verandert niet.',
      'Wilt u de gegevens echt toevoegen? Kies Stamboombestand inlezen, kies het bestand en daarna Bestand controleren.',
      'Patroniem toont één voor één de personen die misschien al bestaan. Vergelijk de jaartallen en de plaats, en kies of het dezelfde persoon is. Bij twijfel kiest u ‘Nee, dit is iemand anders’.',
      'Kies op het einde Toevoegen aan het concept. Alles wat u inlas, is nog privé. Kijk de personen na voor u ze zichtbaar maakt en publiceert.',
    ],
    'Een volledig stamboombestand kan veel groter zijn dan wat u op de website wilt tonen. Lees het niet zomaar opnieuw in: kies bij een nieuwere versie altijd dezelfde herkomst als de vorige keer.',
  ],
  [
    'reservekopie',
    'Een reservekopie maken',
    'Alles veilig bewaren en terugzetten',
    'reservekopie',
    [
      'Kies Reservekopie en daarna Reservekopie downloaden. Wacht tot u leest dat de kopie klaar is. Met veel foto’s kan dat even duren.',
      'Het bestand staat in uw map Downloads. Bewaar het op een veilige plaats, bijvoorbeeld op een externe schijf. Het bevat ook privégegevens. Bewaar daarnaast ook uw oorspronkelijke stamboombestand.',
      'Wilt u een kopie terugzetten? Maak eerst een reservekopie van de toestand van nu. Kies dan het eerder gedownloade bestand en lees de aantallen na voor u bevestigt.',
      'Zet alleen een kopie terug die u zelf hier hebt gedownload. Kijk daarna alle bronnen en verhalen opnieuw na: ze zijn weer privé.',
    ],
    'In de reservekopie zitten geen aanmeldgegevens, geen meldingen van bezoekers en geen vorige versies.',
  ],
  [
    'meldingen',
    'Een melding van een bezoeker nakijken',
    'Voorstellen zorgvuldig verwerken',
    'meldingen',
    [
      'Kies Meldingen en lees wat de bezoeker schrijft. Open de fiche van de persoon over wie het gaat.',
      'Vergelijk de opmerking met een akte of een andere bron. Pas de fiche alleen aan als u het kunt staven. Vraagt iemand om gegevens te verwijderen? Maak de persoon dan privé.',
      'Sla op en bekijk het voorbeeld. Neem geen contactgegevens van de bezoeker over in een openbare tekst.',
      'Kies bij de melding Afgehandeld, uit de lijst halen.',
    ],
    'Een melding verandert de stamboom nooit vanzelf. U beslist.',
  ],
] as const

// Plain word first, the genealogist's term alongside it.
const glossary = [
  ['Concept', 'Uw werkversie. Alles wat u opslaat, komt in het concept. Alleen beheerders zien het.'],
  ['Publiceren', 'Het concept online zetten, zodat bezoekers het zien.'],
  ['Privé', 'Alleen zichtbaar voor beheerders. Levende personen zijn altijd privé.'],
  ['Fiche', 'De pagina met alle gegevens van één persoon.'],
  ['Bron', 'Een akte, foto, bidprentje of ander document dat iets over de familie vertelt of bewijst.'],
  ['Bronvermelding', 'De plaats waar het origineel bewaard wordt, zodat anderen het kunnen terugvinden.'],
  ['Transcriptie', 'De tekst van een document, letterlijk overgetypt.'],
  ['Bidprentje', 'Een gedenkprentje dat bij een overlijden werd uitgedeeld, met naam en datums.'],
  ['Verzameling', 'Een map met bronnen die bij elkaar horen, bijvoorbeeld alle bidprentjes.'],
  ['Familietak', 'Een deel van de familie dat u apart voorstelt, vaak uit één dorp of van één voorouder.'],
  ['Stamboom', 'Het schema van een familie: voorouders en nakomelingen.'],
  [
    'Voorouders en nakomelingen',
    'Voorouders zijn ouders, grootouders en verder terug. Nakomelingen zijn kinderen, kleinkinderen en verder.',
  ],
  ['Kwartierstaat', 'Een overzicht van alle voorouders van één persoon, genummerd per generatie.'],
  ['GEDCOM', 'Het bestandsformaat (.ged) waarmee stamboomprogramma’s gegevens uitwisselen.'],
  [
    'Inleesprofiel',
    'Voor gevorderden: regels die bepalen hoe bijzondere gegevens uit een GEDCOM-bestand worden herkend.',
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
          <p>Wat wilt u doen? Kies een onderwerp. U krijgt de uitleg in kleine, genummerde stappen.</p>
          <SearchBox
            label="Zoek in de handleiding, bijvoorbeeld foto of publiceren"
            value={query}
            change={set}
          />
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
              Daarover vonden we geen uitleg. Probeer een ander woord.{' '}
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
      {!selected && (
        <section className="guide-words">
          <h3>Woorden die u tegenkomt</h3>
          <dl>
            {glossary.map(([word, meaning]) => (
              <div key={word}>
                <dt>{word}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  )
}
function sectionsName(path: string) {
  return (
    (
      {
        '': 'het overzicht',
        'verhalen/nieuw': 'Verhaal schrijven',
        inlezen: 'Stamboombestand inlezen',
        media: 'Foto’s en documenten',
        website: 'Website',
        personen: 'Personen',
        publiceren: 'Publiceren',
        geschiedenis: 'Vorige versies',
        reservekopie: 'Reservekopie',
        meldingen: 'Meldingen',
      } as Record<string, string>
    )[path] ?? path
  )
}
