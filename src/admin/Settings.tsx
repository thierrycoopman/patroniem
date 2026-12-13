import { BlockEditor } from './Blocks'
import { personTypes } from '../blocks'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Download, Eye, Plus, X } from 'lucide-react'
import { t } from '../locale/index.ts'
import { stringify } from 'yaml'
import type { Site, Tree } from '../model'
import defaultProfile from '../../examples/site/import.yaml?raw'
import { downloadText, readYaml } from './config'
import { Field, PeoplePicker, type Save } from './fields'
import { profileFrom } from './profile'

const copy = t.adminSite.settings
// A section has a stable id for the state and a label from the catalogue for the tab.
const sections = [
  { id: 'home', label: copy.tabs.home },
  { id: 'menu', label: copy.tabs.menu },
  { id: 'pages', label: copy.tabs.pages },
  { id: 'branches', label: t.common.branches },
  { id: 'collections', label: t.common.collections },
  { id: 'tree', label: t.common.tree },
  { id: 'theme', label: copy.tabs.theme },
]
// Hand-edited configuration stays out of the everyday editor's way.
const advanced = [
  { id: 'yaml', label: copy.advanced.yamlTab },
  { id: 'profile', label: copy.advanced.profileTab },
]
const themes = ['linde', 'inkt'] as const
const fixedNames: Record<string, string> = {
  home: copy.tabs.home,
  branches: t.common.branches,
  search: t.common.search,
  statistics: t.common.statistics,
  people: t.common.people,
  places: t.common.places,
  collections: t.common.collections,
}

function checkReferences(site: Site, tree: Tree) {
  const branches = site.branches ?? []
  if (new Set(branches.map((b) => b.id)).size !== branches.length) throw Error(copy.errors.duplicateBranch)
  for (const branch of branches)
    if (branch.root && !tree.people.some((p) => p.id === branch.root))
      throw Error(copy.errors.missingRoot(branch.title))
  const collections = new Set(site.collections.map((c) => c.id))
  const pages = new Set(site.pages.map((p) => p.id))
  if (collections.size !== site.collections.length || pages.size !== site.pages.length)
    throw Error(copy.errors.duplicatePageOrCollection)
  for (const target of site.navigation) {
    if (target.startsWith('page:') && !pages.has(target.slice(5)))
      throw Error(copy.errors.menuMissingPage(target.slice(5)))
  }
  for (const block of site.home) {
    if (block.collection && !collections.has(block.collection)) throw Error(copy.errors.homeMissingCollection)
  }
  for (const page of [...site.pages, { title: copy.tabs.home, blocks: site.highlights ?? [] }]) {
    for (const block of page.blocks) {
      if (
        (personTypes.includes(block.type) && !tree.people.some((p) => p.id === block.ref)) ||
        (block.type === 'source' && !tree.sources.some((s) => s.id === block.ref)) ||
        (block.type === 'branch' && !branches.some((b) => b.id === block.ref)) ||
        (block.type === 'page' && !pages.has(block.ref)) ||
        (['text', 'quote'].includes(block.type) && !block.ref.trim())
      )
        throw Error(copy.errors.blockEmpty(page.title))
      if (block.type === 'collection' && !collections.has(block.ref))
        throw Error(copy.errors.blockMissingCollection(page.title))
      if (block.type === 'story' && !tree.stories.some((story) => story.id === block.ref))
        throw Error(copy.errors.blockMissingStory(page.title))
    }
  }
}

export function Settings({ tree, save, busy }: { tree: Tree; save: Save; busy: boolean }) {
  const [site, setSite] = useState(tree.site)
  const [yaml, setYaml] = useState(tree.siteYaml ?? stringify(tree.site))
  const [profile, setProfile] = useState(tree.importYaml ?? defaultProfile)
  const [section, setSection] = useState(sections[0].id)
  const [error, setError] = useState('')
  const [checked, setChecked] = useState(false)
  const profileMode = section === 'profile'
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
    setError(reason instanceof Error ? reason.message : copy.errors.invalid)
  }
  function openSection(next: string) {
    try {
      if (section === 'yaml') setSite(verify(yaml))
      if (next === 'yaml' && section !== 'yaml') setYaml(generated())
      setError('')
      setSection(next)
      setChecked(false)
    } catch (reason) {
      report(reason)
    }
  }
  async function check(submit: boolean) {
    try {
      const siteYaml = section === 'yaml' ? yaml : generated()
      const valid = verify(siteYaml)
      profileFrom(profile)
      setError('')
      setChecked(true)
      if (submit) await save({ ...tree, site: valid, siteYaml, importYaml: profile }, copy.saved)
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
      <h2>{copy.heading}</h2>
      <p>{copy.intro}</p>
      <div className="ad-tabs" role="group" aria-label={copy.tabsLabel}>
        {sections.map(({ id, label }) => (
          <button key={id} aria-pressed={section === id} onClick={() => openSection(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="ad-form">
        {section === 'home' && (
          <>
            <Field
              label={copy.home.siteName}
              hint={copy.home.siteNameHint}
              value={site.title}
              onChange={(title) => update({ title })}
            />
            <Field
              label={copy.home.heading}
              hint={copy.home.headingHint}
              value={homeSearch?.heading}
              onChange={(heading) =>
                update({ home: site.home.map((b) => (b.type === 'search' ? { ...b, heading } : b)) })
              }
            />
            <Field
              label={copy.home.brand}
              hint={copy.home.brandHint}
              value={site.brand ?? site.title}
              onChange={(brand) => update({ brand })}
            />
            <Field
              label={copy.home.welcome}
              hint={copy.home.welcomeHint}
              rows={3}
              value={site.introduction}
              onChange={(introduction) => update({ introduction })}
            />
            <h3>{copy.home.blocksHeading}</h3>
            <p>{copy.home.blocksIntro}</p>
            <BlockEditor
              tree={tree}
              site={site}
              items={site.highlights ?? []}
              change={(highlights) => update({ highlights })}
            />
            <h3 id="ad-home-collections">{copy.home.collectionsHeading}</h3>
            <p>{copy.home.collectionsIntro}</p>
            <div role="group" aria-labelledby="ad-home-collections" className="ad-group">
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
            </div>
          </>
        )}
        {section === 'branches' && (
          <>
            <p>{copy.branches.intro}</p>
            <p className="ad-note">{copy.branches.note}</p>
            {(site.branches ?? []).map((b, i) => {
              const change = (patch: Partial<typeof b>) =>
                update({ branches: site.branches!.map((v, n) => (n === i ? { ...v, ...patch } : v)) })
              return (
                <details key={b.id}>
                  <summary>{[b.title, b.place].filter(Boolean).join(' · ')}</summary>
                  <Field label={copy.branches.name} value={b.title} onChange={(title) => change({ title })} />
                  <Field
                    label={copy.branches.place}
                    value={b.place}
                    onChange={(place) => change({ place })}
                  />
                  <Field
                    label={copy.branches.description}
                    rows={3}
                    value={b.description}
                    onChange={(description) => change({ description })}
                  />
                  <PeoplePicker
                    title={copy.branches.root}
                    hint={copy.branches.rootHint}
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
                    {copy.branches.remove}
                  </button>
                  {tree.people.some((p) => p.branches?.includes(b.id)) && (
                    <small>{copy.branches.removeBlocked}</small>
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
                    { id: 'tak-' + crypto.randomUUID(), title: copy.branches.newTitle, place: '' },
                  ],
                })
              }
            >
              <Plus size={18} /> {copy.branches.add}
            </button>
          </>
        )}
        {section === 'theme' && (
          <>
            <p>{copy.theme.intro}</p>
            <div className="ad-grid">
              {themes.map((theme) => (
                <button
                  key={theme}
                  className={'ad-theme ad-theme-' + theme}
                  aria-pressed={site.theme === theme}
                  onClick={() => update({ theme })}
                >
                  <span>
                    {copy.theme[theme].name} {site.theme === theme && <Check size={18} />}
                  </span>
                  <strong>{site.title}</strong>
                  <span>{copy.theme[theme].description}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {section === 'tree' && (
          <>
            <label className="ad-field">
              {copy.tree.generations}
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
              {copy.tree.mobile}
              <select
                value={charts.mobile}
                onChange={(e) => update({ charts: { ...charts, mobile: e.target.value } })}
              >
                <option value="list">{copy.tree.mobileList}</option>
                <option value="chart">{copy.tree.mobileChart}</option>
              </select>
            </label>
            <label className="ad-check">
              <input
                type="checkbox"
                checked={charts.showPortraits}
                onChange={(e) => update({ charts: { ...charts, showPortraits: e.target.checked } })}
              />{' '}
              {copy.tree.portraits}
            </label>
          </>
        )}
        {section === 'menu' && (
          <>
            <p>{copy.menu.intro}</p>
            {site.navigation.map((target, i) => (
              <div key={target} className="ad-paired">
                <span>{names[target]}</span>
                <div className="ad-tools">
                  <button
                    className="ad-link"
                    aria-label={t.adminSite.order.moveUp(names[target])}
                    disabled={!i}
                    onClick={() => swap(i, -1)}
                  >
                    <ArrowUp size={18} /> {t.adminSite.order.up}
                  </button>
                  <button
                    className="ad-link"
                    aria-label={t.adminSite.order.moveDown(names[target])}
                    disabled={i === site.navigation.length - 1}
                    onClick={() => swap(i, 1)}
                  >
                    <ArrowDown size={18} /> {t.adminSite.order.down}
                  </button>
                  <button
                    className="ad-link"
                    aria-label={copy.menu.removeLabel(names[target])}
                    title={copy.menu.removeTitle}
                    disabled={site.navigation.length === 1}
                    onClick={() => update({ navigation: site.navigation.filter((item) => item !== target) })}
                  >
                    <X size={18} /> {copy.menu.remove}
                  </button>
                </div>
              </div>
            ))}
            {Object.keys(names).some((target) => !site.navigation.includes(target)) && (
              <h3>{copy.menu.notInMenu}</h3>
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
                  {copy.menu.add(names[target])}
                </button>
              ))}
          </>
        )}
        {section === 'pages' && (
          <>
            <p>{copy.pages.intro}</p>
            {site.pages.map((page, i) => {
              function setPage(value: Partial<Site['pages'][number]>) {
                update({ pages: site.pages.map((p, j) => (i === j ? { ...p, ...value } : p)) })
              }
              return (
                <fieldset key={page.id}>
                  <legend>{page.title || copy.pages.untitled(i + 1)}</legend>
                  <Field
                    label={copy.pages.title}
                    value={page.title}
                    onChange={(title) => setPage({ title })}
                  />
                  <Field
                    label={copy.pages.introduction}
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
                      if (confirm(copy.pages.confirmRemove(page.title)))
                        update({
                          pages: site.pages.filter((p) => p.id !== page.id),
                          navigation: site.navigation.filter((target) => target !== 'page:' + page.id),
                        })
                    }}
                  >
                    <X size={18} /> {copy.pages.remove}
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
                      title: copy.pages.newTitle,
                      blocks: [{ type: 'text', ref: '' }],
                    },
                  ],
                  navigation: [...site.navigation, 'page:' + id],
                })
              }}
            >
              <Plus size={18} /> {copy.pages.add}
            </button>
          </>
        )}
        {section === 'collections' && (
          <>
            <p>{copy.collections.intro}</p>
            {site.collections.map((item, i) => (
              <div className="ad-grid" key={item.id}>
                <Field
                  label={copy.collections.name}
                  value={item.title}
                  onChange={(title) =>
                    update({ collections: site.collections.map((c, j) => (i === j ? { ...c, title } : c)) })
                  }
                />
                <label className="ad-field">
                  {copy.collections.layout}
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
                    <option value="gallery">{copy.collections.layoutGallery}</option>
                    <option value="list">{copy.collections.layoutList}</option>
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
                      title: copy.collections.newTitle,
                      id: 'map-' + crypto.randomUUID().slice(0, 8),
                      layout: 'gallery',
                    },
                  ],
                })
              }
            >
              <Plus size={18} /> {copy.collections.add}
            </button>
          </>
        )}
        {(section === 'yaml' || profileMode) && (
          <>
            <p className="ad-note">{copy.advanced.note}</p>
            <p>{profileMode ? copy.advanced.profileIntro : copy.advanced.yamlIntro}</p>
            <Field
              label={profileMode ? copy.advanced.profileLabel : copy.advanced.yamlLabel}
              rows={18}
              value={profileMode ? profile : yaml}
              onChange={manual}
            />
            <label className="ad-field">
              {copy.advanced.openFile}
              <input
                type="file"
                accept=".yml,.yaml"
                onChange={async (event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  try {
                    if (file.size > 200000) throw Error(copy.errors.fileTooLarge)
                    manual(await file.text())
                  } catch (reason) {
                    report(reason)
                  }
                }}
              />
            </label>
            <div className="ad-tools">
              <button className="btn" onClick={() => void check(false)}>
                {copy.advanced.check}
              </button>
              <button
                className="btn"
                onClick={() =>
                  downloadText(profileMode ? 'inleesprofiel.yaml' : 'site.yaml', profileMode ? profile : yaml)
                }
              >
                <Download size={18} /> {copy.advanced.download}
              </button>
              <button
                className="ad-link"
                onClick={() => manual(profileMode ? (tree.importYaml ?? defaultProfile) : generated())}
              >
                {copy.advanced.undo}
              </button>
            </div>
            {checked && (
              <p role="status" className="ad-note">
                <Check size={18} /> {copy.advanced.noErrors}
              </p>
            )}
          </>
        )}
        <details className="ad-advanced" open={advanced.some(({ id }) => id === section) || undefined}>
          <summary>{copy.advanced.summary}</summary>
          <p>{copy.advanced.intro}</p>
          <div className="ad-tabs">
            {advanced.map(({ id, label }) => (
              <button key={id} aria-pressed={section === id} onClick={() => openSection(id)}>
                {label}
              </button>
            ))}
          </div>
        </details>
        <div className="ad-actions ad-sticky">
          {error && <p role="alert">{error}</p>}
          <button className="btn primary" disabled={busy} onClick={() => void check(true)}>
            {busy ? t.common.busy : t.common.saveDraft}
          </button>
          <a className="btn" href="/?preview=1" target="_blank" rel="noreferrer" title={copy.previewTitle}>
            <Eye size={18} /> {t.common.preview}
            <span className="sr-only"> {t.common.newTab}</span>
          </a>
          <small>{copy.previewHint}</small>
        </div>
      </div>
    </>
  )
}
