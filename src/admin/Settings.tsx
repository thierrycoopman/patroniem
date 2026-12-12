import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Download, Plus, X } from 'lucide-react'
import { stringify } from 'yaml'
import type { Site, Tree } from '../model'
import defaultProfile from '../../examples/site/import.yaml?raw'
import { downloadText, readYaml } from './config'
import { Field, PeoplePicker, type Save } from './fields'
import { profileFrom } from './profile'

const sections = [
  'Startpagina',
  'Familietakken',
  'Vormgeving',
  'Stamboom',
  'Menu',
  'Pagina’s',
  'Verzamelingen',
  'YAML',
  'Inleesprofiel',
]
const fixedNames: Record<string, string> = {
  home: 'Startpagina',
  branches: 'Familietakken',
  search: 'Zoeken',
  statistics: 'Statistieken',
  people: 'Familienamen',
  places: 'Plaatsen',
  collections: 'Verzamelingen',
}

function checkReferences(site: Site, tree: Tree) {
  const branches = site.branches ?? []
  if (new Set(branches.map((b) => b.id)).size !== branches.length)
    throw Error('Elke familietak heeft een eigen code nodig.')
  for (const branch of branches)
    if (branch.root && !tree.people.some((p) => p.id === branch.root))
      throw Error('Kies een bestaande startpersoon voor ' + branch.title + '.')
  const collections = new Set(site.collections.map((c) => c.id))
  const pages = new Set(site.pages.map((p) => p.id))
  if (collections.size !== site.collections.length || pages.size !== site.pages.length)
    throw Error('Elke pagina en verzameling heeft een eigen code nodig.')
  for (const target of site.navigation) {
    if (target.startsWith('page:') && !pages.has(target.slice(5)))
      throw Error('In het menu ontbreekt de pagina ' + target.slice(5) + '.')
  }
  for (const block of site.home) {
    if (block.collection && !collections.has(block.collection))
      throw Error('De verzameling op de startpagina ontbreekt.')
  }
  for (const page of site.pages) {
    for (const block of page.blocks) {
      if (block.type === 'collection' && !collections.has(block.ref))
        throw Error('Kies een bestaande verzameling voor ' + page.title + '.')
      if (block.type === 'story' && !tree.stories.some((story) => story.id === block.ref))
        throw Error('Kies een bestaand verhaal voor ' + page.title + '.')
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
  const references = [
    ...tree.stories.map((story) => ({ type: 'story', ref: story.id, label: story.title })),
    ...site.collections.map((collection) => ({
      type: 'collection',
      ref: collection.id,
      label: collection.title,
    })),
  ]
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
    setError(reason instanceof Error ? reason.message : 'Controleer de instellingen.')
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
      <h2>Website instellen</h2>
      <div className="ad-tabs">
        {sections.map((name) => (
          <button key={name} aria-pressed={section === name} onClick={() => openSection(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="ad-form">
        {section === 'Startpagina' && (
          <>
            <Field label="Naam van de website" value={site.title} onChange={(title) => update({ title })} />
            <Field
              label="Vraag bij het zoekveld"
              value={homeSearch?.heading}
              onChange={(heading) =>
                update({ home: site.home.map((b) => (b.type === 'search' ? { ...b, heading } : b)) })
              }
            />
            <Field
              label="Korte naam bovenaan"
              value={site.brand ?? site.title}
              onChange={(brand) => update({ brand })}
            />
            <Field
              label="Inleiding"
              rows={3}
              value={site.introduction}
              onChange={(introduction) => update({ introduction })}
            />
            <h3>Uitgelichte verzamelingen</h3>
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
            <p>Een familietak kan een eigen startpersoon hebben. Kies de leden op hun persoonsfiche.</p>
            {(site.branches ?? []).map((b, i) => {
              const change = (patch: Partial<typeof b>) =>
                update({ branches: site.branches!.map((v, n) => (n === i ? { ...v, ...patch } : v)) })
              return (
                <details key={b.id}>
                  <summary>
                    {b.title} · {b.place}
                  </summary>
                  <Field label="Titel" value={b.title} onChange={(title) => change({ title })} />
                  <Field label="Plaats" value={b.place} onChange={(place) => change({ place })} />
                  <Field
                    label="Toelichting"
                    rows={3}
                    value={b.description}
                    onChange={(description) => change({ description })}
                  />
                  <PeoplePicker
                    title="Startpersoon"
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
                    Lege tak verwijderen
                  </button>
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
              Tak toevoegen
            </button>
          </>
        )}
        {section === 'Vormgeving' && (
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
                <span>{homeSearch?.heading}</span>
              </button>
            ))}
          </div>
        )}
        {section === 'Stamboom' && (
          <>
            <label className="ad-field">
              Aantal zichtbare generaties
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
              Op de telefoon openen als
              <select
                value={charts.mobile}
                onChange={(e) => update({ charts: { ...charts, mobile: e.target.value } })}
              >
                <option value="list">Lijst</option>
                <option value="chart">Diagram</option>
              </select>
            </label>
            <label className="ad-check">
              <input
                type="checkbox"
                checked={charts.showPortraits}
                onChange={(e) => update({ charts: { ...charts, showPortraits: e.target.checked } })}
              />{' '}
              Goedgekeurde portretten tonen
            </label>
          </>
        )}
        {section === 'Menu' && (
          <>
            {site.navigation.map((target, i) => (
              <div key={target} className="ad-paired">
                <span>{names[target]}</span>
                <div className="ad-tools">
                  <button
                    className="ad-icon"
                    aria-label={names[target] + ' omhoog'}
                    disabled={!i}
                    onClick={() => swap(i, -1)}
                  >
                    <ArrowUp size={18} />
                  </button>
                  <button
                    className="ad-icon"
                    aria-label={names[target] + ' omlaag'}
                    disabled={i === site.navigation.length - 1}
                    onClick={() => swap(i, 1)}
                  >
                    <ArrowDown size={18} />
                  </button>
                  <button
                    className="ad-icon"
                    aria-label={names[target] + ' weghalen'}
                    disabled={site.navigation.length === 1}
                    onClick={() => update({ navigation: site.navigation.filter((item) => item !== target) })}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            ))}
            {Object.keys(names)
              .filter((target) => !site.navigation.includes(target))
              .map((target) => (
                <button
                  key={target}
                  className="btn"
                  onClick={() => update({ navigation: [...site.navigation, target] })}
                >
                  <Plus size={18} />
                  {names[target]}
                </button>
              ))}
          </>
        )}
        {section === 'Pagina’s' && (
          <>
            {site.pages.map((page, i) => {
              function setPage(value: Partial<Site['pages'][number]>) {
                update({ pages: site.pages.map((p, j) => (i === j ? { ...p, ...value } : p)) })
              }
              return (
                <fieldset key={page.id}>
                  <legend>Pagina {i + 1}</legend>
                  <Field label="Paginatitel" value={page.title} onChange={(title) => setPage({ title })} />
                  <Field
                    label="Inleiding op de pagina"
                    rows={4}
                    value={page.introduction}
                    onChange={(introduction) => setPage({ introduction })}
                  />
                  {page.blocks.map((block, bi) => (
                    <div className="ad-controls" key={bi}>
                      <select
                        aria-label={'Onderdeel ' + (bi + 1)}
                        value={block.type + ':' + block.ref}
                        onChange={(e) => {
                          const [type, ref] = e.target.value.split(':')
                          setPage({ blocks: page.blocks.map((b, j) => (j === bi ? { type, ref } : b)) })
                        }}
                      >
                        {references.map((item) => (
                          <option key={item.type + item.ref} value={item.type + ':' + item.ref}>
                            {item.type === 'story' ? 'Verhaal' : 'Verzameling'} · {item.label}
                          </option>
                        ))}
                      </select>
                      <button
                        className="ad-icon"
                        disabled={page.blocks.length === 1}
                        aria-label="Onderdeel weghalen"
                        onClick={() => setPage({ blocks: page.blocks.filter((_, j) => j !== bi) })}
                      >
                        <X size={18} />
                      </button>
                    </div>
                  ))}
                  <button
                    className="btn"
                    disabled={!references.length}
                    onClick={() =>
                      setPage({
                        blocks: [...page.blocks, { type: references[0].type, ref: references[0].ref }],
                      })
                    }
                  >
                    Onderdeel toevoegen
                  </button>
                  <button
                    className="ad-link"
                    onClick={() =>
                      update({
                        pages: site.pages.filter((p) => p.id !== page.id),
                        navigation: site.navigation.filter((target) => target !== 'page:' + page.id),
                      })
                    }
                  >
                    Pagina weghalen
                  </button>
                </fieldset>
              )
            })}
            <button
              className="btn"
              disabled={!references.length}
              onClick={() => {
                const id = 'pagina-' + crypto.randomUUID().slice(0, 8)
                update({
                  pages: [
                    ...site.pages,
                    {
                      id,
                      title: 'Nieuwe pagina',
                      blocks: [{ type: references[0].type, ref: references[0].ref }],
                    },
                  ],
                  navigation: [...site.navigation, 'page:' + id],
                })
              }}
            >
              Pagina toevoegen
            </button>
          </>
        )}
        {section === 'Verzamelingen' && (
          <>
            {site.collections.map((item, i) => (
              <div className="ad-grid" key={item.id}>
                <Field
                  label="Naam"
                  value={item.title}
                  onChange={(title) =>
                    update({ collections: site.collections.map((c, j) => (i === j ? { ...c, title } : c)) })
                  }
                />
                <label className="ad-field">
                  Weergave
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
                    <option value="gallery">Galerij</option>
                    <option value="list">Lijst</option>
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
              Verzameling toevoegen
            </button>
          </>
        )}
        {(section === 'YAML' || profileMode) && (
          <>
            {profileMode && (
              <p>
                Hier bewaart u regels voor nieuwe bestanden. Bij het inlezen kiest u zelf welke voorstellen u
                overneemt.
              </p>
            )}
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
                    if (file.size > 200000) throw Error('Het bestand is groter dan 200 kB.')
                    manual(await file.text())
                  } catch (reason) {
                    report(reason)
                  }
                }}
              />
            </label>
            <div className="ad-tools">
              <button className="btn" onClick={() => void check(false)}>
                Controleren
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
                Terug naar de vorige waarden
              </button>
            </div>
            {checked && <p role="status">Instellingen zijn geldig.</p>}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="ad-actions">
          <button className="btn primary" disabled={busy} onClick={() => void check(true)}>
            Concept opslaan
          </button>
          <a className="btn" href="/?preview=1" target="_blank" rel="noreferrer">
            Opgeslagen voorbeeld
          </a>
        </div>
      </div>
    </>
  )
}
