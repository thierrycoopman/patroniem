import { BlockEditor } from './Blocks'
import { personTypes } from '../blocks'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Download, Eye, Plus, X } from 'lucide-react'
import { nl } from '../nl'
import { stringify } from 'yaml'
import type { Site, Tree } from '../model'
import defaultProfile from '../../examples/site/import.yaml?raw'
import { downloadText, readYaml } from './config'
import { Field, PeoplePicker, type Save } from './fields'
import { profileFrom } from './profile'

const sections = [
  'Startpagina',
  'Menu',
  'Pagina’s',
  'Familietakken',
  'Verzamelingen',
  'Stamboom',
  'Vormgeving',
]
// Hand-edited configuration stays out of the everyday editor's way.
const advanced = ['YAML', 'Inleesprofiel']
const advancedNames: Record<string, string> = {
  YAML: 'Instellingenbestand (YAML)',
  Inleesprofiel: 'Inleesprofiel (YAML)',
}
const fixedNames: Record<string, string> = {
  home: 'Startpagina',
  branches: 'Familietakken',
  search: 'Zoeken',
  statistics: 'Statistieken',
  people: 'Familienamen',
  places: 'Plaatsen',
  collections: nl.collections,
}

function checkReferences(site: Site, tree: Tree) {
  const branches = site.branches ?? []
  if (new Set(branches.map((b) => b.id)).size !== branches.length)
    throw Error(
      'Twee familietakken hebben dezelfde interne code. Verwijder de laatst toegevoegde tak en maak hem opnieuw.',
    )
  for (const branch of branches)
    if (branch.root && !tree.people.some((p) => p.id === branch.root))
      throw Error(
        'De startpersoon van ' + branch.title + ' bestaat niet meer. Kies bij Familietakken iemand anders.',
      )
  const collections = new Set(site.collections.map((c) => c.id))
  const pages = new Set(site.pages.map((p) => p.id))
  if (collections.size !== site.collections.length || pages.size !== site.pages.length)
    throw Error(
      'Twee pagina’s of verzamelingen hebben dezelfde interne code. Verwijder de laatst toegevoegde en maak ze opnieuw.',
    )
  for (const target of site.navigation) {
    if (target.startsWith('page:') && !pages.has(target.slice(5)))
      throw Error(
        'In het menu staat een pagina die niet meer bestaat (' + target.slice(5) + '). Haal ze uit het menu.',
      )
  }
  for (const block of site.home) {
    if (block.collection && !collections.has(block.collection))
      throw Error(
        'Op de startpagina staat een verzameling die niet meer bestaat. Vink ze uit bij Startpagina.',
      )
  }
  for (const page of [...site.pages, { title: 'Startpagina', blocks: site.highlights ?? [] }]) {
    for (const block of page.blocks) {
      if (
        (personTypes.includes(block.type) && !tree.people.some((p) => p.id === block.ref)) ||
        (block.type === 'source' && !tree.sources.some((s) => s.id === block.ref)) ||
        (block.type === 'branch' && !branches.some((b) => b.id === block.ref)) ||
        (block.type === 'page' && !pages.has(block.ref)) ||
        (['text', 'quote'].includes(block.type) && !block.ref.trim())
      )
        throw Error(
          'Op ‘' +
            page.title +
            '’ is een onderdeel nog niet ingevuld. Maak een keuze of haal het onderdeel weg.',
        )
      if (block.type === 'collection' && !collections.has(block.ref))
        throw Error('Op ‘' + page.title + '’ staat een verzameling die niet meer bestaat. Kies een andere.')
      if (block.type === 'story' && !tree.stories.some((story) => story.id === block.ref))
        throw Error('Op ‘' + page.title + '’ staat een verhaal dat niet meer bestaat. Kies een ander.')
    }
  }
}

export function Settings({ tree, save, busy }: { tree: Tree; save: Save; busy: boolean }) {
  const [site, setSite] = useState(tree.site)
  const [yaml, setYaml] = useState(tree.siteYaml ?? stringify(tree.site))
  const [profile, setProfile] = useState(tree.importYaml ?? defaultProfile)
  const [section, setSection] = useState(sections[0])
  const [error, setError] = useState('')
  const [checked, setChecked] = useState(false)
  const profileMode = section === 'Inleesprofiel'
  const names: Record<string, string> = {
    ...fixedNames,
    ...Object.fromEntries(site.pages.map((page) => ['page:' + page.id, page.title])),
  }
  const homeSearch = site.home.find((block) => block.type === 'search')
  function update(change: Partial<Site>) {
    setSite({ ...site, ...change })
    setError('')
    setChecked(false)
  }
  function manual(value: string) {
    if (profileMode) setProfile(value)
    else setYaml(value)
    setChecked(false)
    setError('')
  }
  function generated() {
    const doc = readYaml(tree.siteYaml ?? stringify(tree.site), 'site')
    for (const key of Object.keys(site) as Array<keyof Site>) {
      if (JSON.stringify(tree.site[key]) !== JSON.stringify(site[key])) doc.set(key, site[key])
    }
    return doc.toString()
  }
  function verify(source: string) {
    const doc = readYaml(source, 'site')
    const value: Site = doc.toJS()
    checkReferences(value, tree)
    return value
  }
  function report(reason: unknown) {
    setError(
      reason instanceof Error
        ? reason.message
        : 'Er klopt iets niet in de instellingen. Er is niets opgeslagen.',
    )
  }
  function openSection(next: string) {
    try {
      if (section === 'YAML') setSite(verify(yaml))
      if (next === 'YAML' && section !== 'YAML') setYaml(generated())
      setError('')
      setSection(next)
      setChecked(false)
    } catch (reason) {
      report(reason)
    }
  }
  async function check(submit: boolean) {
    try {
      const siteYaml = section === 'YAML' ? yaml : generated()
      const valid = verify(siteYaml)
      profileFrom(profile)
      setError('')
      setChecked(true)
      if (submit)
        await save({ ...tree, site: valid, siteYaml, importYaml: profile }, 'Website-instellingen aangepast')
    } catch (reason) {
      report(reason)
    }
  }
  function swap(index: number, offset: number) {
    const navigation = [...site.navigation]
    navigation.splice(index + offset, 0, ...navigation.splice(index, 1))
    update({ navigation })
  }
  const charts = site.charts
  return (
    <>
      <h2>Website aanpassen</h2>
      <p>
        Kies hieronder wat u wilt aanpassen. Vergeet niet onderaan op Concept opslaan te drukken: bezoekers
        zien de wijziging pas nadat u publiceert.
      </p>
      <div className="ad-tabs" role="group" aria-label="Onderdelen van de website">
        {sections.map((name) => (
          <button key={name} aria-pressed={section === name} onClick={() => openSection(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="ad-form">
        {section === 'Startpagina' && (
          <>
            <Field
              label="Naam van de website"
              hint="Bijvoorbeeld Familie Lindendael. Staat onder meer in het tabblad van de browser."
              value={site.title}
              onChange={(title) => update({ title })}
            />
            <Field
              label="Grote titel boven het zoekvak"
              hint="De eerste zin die bezoekers lezen, bijvoorbeeld: Wie zoekt u?"
              value={homeSearch?.heading}
              onChange={(heading) =>
                update({ home: site.home.map((b) => (b.type === 'search' ? { ...b, heading } : b)) })
              }
            />
            <Field
              label="Korte naam linksboven"
              hint="Eén of twee woorden naast het boompje, bijvoorbeeld Lindendael."
              value={site.brand ?? site.title}
              onChange={(brand) => update({ brand })}
            />
            <Field
              label="Welkomstwoord"
              hint="Eén of twee zinnen die bezoekers op weg helpen."
              rows={3}
              value={site.introduction}
              onChange={(introduction) => update({ introduction })}
            />
            <h3>Extra onderdelen op de startpagina</h3>
            <p>
              Bouw de startpagina verder op met blokken, zoals een tekst, een verhaal of een familietak. Ze
              verschijnen onder het zoekvak, in deze volgorde.
            </p>
            <BlockEditor
              tree={tree}
              site={site}
              items={site.highlights ?? []}
              change={(highlights) => update({ highlights })}
            />
            <h3>Verzamelingen op de startpagina</h3>
            <p>Vink aan welke verzamelingen met foto’s of documenten onderaan de startpagina komen.</p>
            {site.collections.map((c) => (
              <label key={c.id} className="ad-check">
                <input
                  type="checkbox"
                  checked={site.home.some((b) => b.collection === c.id)}
                  onChange={(e) =>
                    update({
                      home: e.target.checked
                        ? [...site.home, { type: 'collection', collection: c.id }]
                        : site.home.filter((b) => b.collection !== c.id),
                    })
                  }
                />
                {c.title}
              </label>
            ))}
          </>
        )}
        {section === 'Familietakken' && (
          <>
            <p>
              Een familietak is een deel van de familie dat u apart wilt voorstellen, bijvoorbeeld de Maesen
              uit Zele. Geef de tak een naam en kies bij wie de stamboom van die tak begint.
            </p>
            <p className="ad-note">
              Wie bij een tak hoort, kiest u per persoon: open iemands fiche bij Personen en vink daar de tak
              aan.
            </p>
            {(site.branches ?? []).map((b, i) => {
              const change = (patch: Partial<typeof b>) =>
                update({ branches: site.branches!.map((v, n) => (n === i ? { ...v, ...patch } : v)) })
              return (
                <details key={b.id}>
                  <summary>{[b.title, b.place].filter(Boolean).join(' · ')}</summary>
                  <Field label="Naam van de tak" value={b.title} onChange={(title) => change({ title })} />
                  <Field
                    label="Plaats of streek (mag leeg blijven)"
                    value={b.place}
                    onChange={(place) => change({ place })}
                  />
                  <Field
                    label="Korte beschrijving voor bezoekers"
                    rows={3}
                    value={b.description}
                    onChange={(description) => change({ description })}
                  />
                  <PeoplePicker
                    title="Startpersoon"
                    hint="De stamvader of stammoeder van deze tak. Daar begint de stamboom."
                    single
                    people={tree.people}
                    selected={b.root ? [b.root] : []}
                    change={(ids) => change({ root: ids.at(-1) })}
                  />
                  <button
                    type="button"
                    className="btn"
                    disabled={tree.people.some((p) => p.branches?.includes(b.id))}
                    onClick={() => update({ branches: site.branches?.filter((v) => v.id !== b.id) })}
                  >
                    Deze tak verwijderen
                  </button>
                  {tree.people.some((p) => p.branches?.includes(b.id)) && (
                    <small>
                      Verwijderen kan pas als er geen personen meer bij deze tak horen. Vink de tak eerst uit
                      op hun fiche.
                    </small>
                  )}
                </details>
              )
            })}
            <button
              type="button"
              className="btn"
              onClick={() =>
                update({
                  branches: [
                    ...(site.branches ?? []),
                    { id: 'tak-' + crypto.randomUUID(), title: 'Nieuwe tak', place: '' },
                  ],
                })
              }
            >
              <Plus size={18} /> Familietak toevoegen
            </button>
          </>
        )}
        {section === 'Vormgeving' && (
          <>
            <p>
              Kies de kleuren en letters van de website. Bezoekers kunnen zelf een andere vormgeving of
              grotere letters kiezen via Leesvoorkeuren.
            </p>
            <div className="ad-grid">
              {['linde', 'inkt'].map((theme) => (
                <button
                  key={theme}
                  className={'ad-theme ad-theme-' + theme}
                  aria-pressed={site.theme === theme}
                  onClick={() => update({ theme })}
                >
                  <span>
                    {theme === 'linde' ? 'Linde' : 'Inkt'} {site.theme === theme && <Check size={18} />}
                  </span>
                  <strong>{site.title}</strong>
                  <span>
                    {theme === 'linde'
                      ? 'Warm en klassiek, om rustig te lezen'
                      : 'Helder en strak, om snel op te zoeken'}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        {section === 'Stamboom' && (
          <>
            <label className="ad-field">
              Hoeveel generaties toont de stamboom bij het openen?
              <select
                value={charts.initialGenerations}
                onChange={(e) =>
                  update({ charts: { ...charts, initialGenerations: Number(e.target.value) } })
                }
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <div className="ad-mini" aria-hidden>
              {Array.from({ length: charts.initialGenerations }, (_, i) => (
                <div key={i}>
                  {Array.from({ length: 2 ** i }, (_, j) => (
                    <span key={j} />
                  ))}
                </div>
              ))}
            </div>
            <label className="ad-field">
              Hoe opent de stamboom op een telefoon?
              <select
                value={charts.mobile}
                onChange={(e) => update({ charts: { ...charts, mobile: e.target.value } })}
              >
                <option value="list">Als lijst (leest makkelijker op een klein scherm)</option>
                <option value="chart">Als schema</option>
              </select>
            </label>
            <label className="ad-check">
              <input
                type="checkbox"
                checked={charts.showPortraits}
                onChange={(e) => update({ charts: { ...charts, showPortraits: e.target.checked } })}
              />{' '}
              Portretfoto’s tonen in de stamboom
            </label>
          </>
        )}
        {section === 'Menu' && (
          <>
            <p>
              Dit is het menu bovenaan elke pagina, van links naar rechts. Zet het belangrijkste vooraan en
              houd het kort: vijf tot zeven knoppen leest het prettigst.
            </p>
            {site.navigation.map((target, i) => (
              <div key={target} className="ad-paired">
                <span>{names[target]}</span>
                <div className="ad-tools">
                  <button
                    className="ad-link"
                    aria-label={names[target] + ' omhoog'}
                    disabled={!i}
                    onClick={() => swap(i, -1)}
                  >
                    <ArrowUp size={18} /> Omhoog
                  </button>
                  <button
                    className="ad-link"
                    aria-label={names[target] + ' omlaag'}
                    disabled={i === site.navigation.length - 1}
                    onClick={() => swap(i, 1)}
                  >
                    <ArrowDown size={18} /> Omlaag
                  </button>
                  <button
                    className="ad-link"
                    aria-label={names[target] + ' uit het menu halen'}
                    title="De pagina zelf blijft bestaan."
                    disabled={site.navigation.length === 1}
                    onClick={() => update({ navigation: site.navigation.filter((item) => item !== target) })}
                  >
                    <X size={18} /> Uit het menu
                  </button>
                </div>
              </div>
            ))}
            {Object.keys(names).some((target) => !site.navigation.includes(target)) && (
              <h3>Nog niet in het menu</h3>
            )}
            {Object.keys(names)
              .filter((target) => !site.navigation.includes(target))
              .map((target) => (
                <button
                  key={target}
                  className="btn"
                  onClick={() => update({ navigation: [...site.navigation, target] })}
                >
                  <Plus size={18} />
                  {names[target]} toevoegen
                </button>
              ))}
          </>
        )}
        {section === 'Pagina’s' && (
          <>
            <p>
              Een pagina bouwt u op uit onderdelen: een tekst, een verhaal, een stamboom, een verzameling
              foto’s… Een nieuwe pagina komt meteen in het menu te staan.
            </p>
            {site.pages.map((page, i) => {
              function setPage(value: Partial<Site['pages'][number]>) {
                update({ pages: site.pages.map((p, j) => (i === j ? { ...p, ...value } : p)) })
              }
              return (
                <fieldset key={page.id}>
                  <legend>{page.title || 'Pagina ' + (i + 1)}</legend>
                  <Field label="Paginatitel" value={page.title} onChange={(title) => setPage({ title })} />
                  <Field
                    label="Inleiding bovenaan de pagina (mag leeg blijven)"
                    rows={4}
                    value={page.introduction}
                    onChange={(introduction) => setPage({ introduction })}
                  />
                  <BlockEditor
                    items={page.blocks}
                    change={(blocks) => setPage({ blocks })}
                    page={page.id}
                    tree={tree}
                    site={site}
                  />
                  <button
                    className="ad-link"
                    onClick={() => {
                      if (
                        confirm(
                          'De pagina ‘' +
                            page.title +
                            '’ verwijderen? Ze verdwijnt ook uit het menu. De verhalen en bronnen die erop staan, blijven bestaan.',
                        )
                      )
                        update({
                          pages: site.pages.filter((p) => p.id !== page.id),
                          navigation: site.navigation.filter((target) => target !== 'page:' + page.id),
                        })
                    }}
                  >
                    <X size={18} /> Deze pagina verwijderen
                  </button>
                </fieldset>
              )
            })}
            <button
              className="btn"
              onClick={() => {
                const id = 'pagina-' + crypto.randomUUID().slice(0, 8)
                update({
                  pages: [
                    ...site.pages,
                    {
                      id,
                      title: 'Nieuwe pagina',
                      blocks: [{ type: 'text', ref: '' }],
                    },
                  ],
                  navigation: [...site.navigation, 'page:' + id],
                })
              }}
            >
              <Plus size={18} /> Pagina toevoegen
            </button>
          </>
        )}
        {section === 'Verzamelingen' && (
          <>
            <p>
              Een verzameling is een map voor bronnen die bij elkaar horen, bijvoorbeeld Bidprentjes,
              Familiefoto’s of Akten. Bij elke bron kiest u zelf in welke verzameling ze hoort.
            </p>
            {site.collections.map((item, i) => (
              <div className="ad-grid" key={item.id}>
                <Field
                  label="Naam van de verzameling"
                  value={item.title}
                  onChange={(title) =>
                    update({ collections: site.collections.map((c, j) => (i === j ? { ...c, title } : c)) })
                  }
                />
                <label className="ad-field">
                  Hoe tonen we deze verzameling?
                  <select
                    value={item.layout}
                    onChange={(e) =>
                      update({
                        collections: site.collections.map((c, j) =>
                          i === j ? { ...c, layout: e.target.value } : c,
                        ),
                      })
                    }
                  >
                    <option value="gallery">Met afbeeldingen (voor foto’s en prentjes)</option>
                    <option value="list">Als lijst met titels (voor akten)</option>
                  </select>
                </label>
              </div>
            ))}
            <button
              className="btn"
              onClick={() =>
                update({
                  collections: [
                    ...site.collections,
                    {
                      title: 'Nieuwe verzameling',
                      id: 'map-' + crypto.randomUUID().slice(0, 8),
                      layout: 'gallery',
                    },
                  ],
                })
              }
            >
              <Plus size={18} /> Verzameling toevoegen
            </button>
          </>
        )}
        {(section === 'YAML' || profileMode) && (
          <>
            <p className="ad-note">
              Dit scherm is voor wie vertrouwd is met YAML-bestanden. Voor het gewone beheer hebt u het niet
              nodig: alles kan ook via de knoppen hierboven.
            </p>
            <p>
              {profileMode
                ? 'Een inleesprofiel bevat regels voor stamboombestanden uit één bepaald programma, bijvoorbeeld hoe getuigen of bijnamen daarin genoteerd staan. Bij het inlezen kiest u zelf welke voorstellen u overneemt.'
                : 'Hier staan alle instellingen van de website als tekst. Handig om ze te bewaren of over te nemen van een andere installatie.'}
            </p>
            <Field
              label={profileMode ? 'Inleesprofiel in YAML' : 'Website in YAML'}
              rows={18}
              value={profileMode ? profile : yaml}
              onChange={manual}
            />
            <label className="ad-field">
              Instellingen uit een bestand openen
              <input
                type="file"
                accept=".yml,.yaml"
                onChange={async (event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  try {
                    if (file.size > 200000) throw Error('Dit bestand is te groot (meer dan 200 kB).')
                    manual(await file.text())
                  } catch (reason) {
                    report(reason)
                  }
                }}
              />
            </label>
            <div className="ad-tools">
              <button className="btn" onClick={() => void check(false)}>
                Op fouten controleren
              </button>
              <button
                className="btn"
                onClick={() =>
                  downloadText(profileMode ? 'inleesprofiel.yaml' : 'site.yaml', profileMode ? profile : yaml)
                }
              >
                <Download size={18} /> Downloaden
              </button>
              <button
                className="ad-link"
                onClick={() => manual(profileMode ? (tree.importYaml ?? defaultProfile) : generated())}
              >
                Mijn wijzigingen hier ongedaan maken
              </button>
            </div>
            {checked && (
              <p role="status" className="ad-note">
                <Check size={18} /> Geen fouten gevonden. U kunt opslaan.
              </p>
            )}
          </>
        )}
        <details className="ad-advanced" open={advanced.includes(section) || undefined}>
          <summary>Voor gevorderden</summary>
          <p>Instellingen rechtstreeks als tekst bewerken, bewaren of overnemen.</p>
          <div className="ad-tabs">
            {advanced.map((name) => (
              <button key={name} aria-pressed={section === name} onClick={() => openSection(name)}>
                {advancedNames[name]}
              </button>
            ))}
          </div>
        </details>
        {error && <p role="alert">{error}</p>}
        <div className="ad-actions ad-sticky">
          <button className="btn primary" disabled={busy} onClick={() => void check(true)}>
            {busy ? nl.busy : nl.saveDraft}
          </button>
          <a
            className="btn"
            href="/?preview=1"
            target="_blank"
            rel="noreferrer"
            title="Het voorbeeld toont wat u het laatst hebt opgeslagen"
          >
            <Eye size={18} /> {nl.preview}
          </a>
          <small>Sla eerst op: het voorbeeld toont de laatst opgeslagen versie.</small>
        </div>
      </div>
    </>
  )
}
