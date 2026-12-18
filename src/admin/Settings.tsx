import { adminCopy as copy } from '../locales/nl/admin'
import { BlockEditor } from './Blocks'
import * as t from '../locales/index.ts'
import { checkReferences } from '../shared/validate'
import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Download, Plus, X } from 'lucide-react'
import { stringify } from 'yaml'
import type { ChartSettings, Site, Tree } from '../model'
import defaultProfile from '../../examples/site/import.yaml?raw'
import { downloadText, patchYaml, readYaml } from './config'
import { ConfirmAction } from './ConfirmDialog'
import { useUnsavedGuard } from './useUnsavedGuard'
import { settingsText as text } from '../locales/nl/admin'
import { Field, type Save } from './fields'
import { Branches, Collections, Pages } from './SiteRecords'
import { profileFrom } from './profile'

const sections = {
  home: copy.homepage,
  branches: t.common.branches,
  appearance: copy.appearance,
  charts: t.common.tree,
  menu: copy.menu,
  pages: copy.pages,
  collections: copy.collections,
  yaml: 'YAML',
  profile: copy.profile,
}
type Section = keyof typeof sections
const tabs = Object.keys(sections) as Section[]
const fixedNames: Record<string, string> = {
  home: copy.homepage,
  branches: t.common.branches,
  search: t.common.search,
  statistics: t.common.statistics,
  people: t.common.people,
  places: t.common.places,
  collections: t.common.collections,
}

export function Settings({ tree, save, busy }: { tree: Tree; save: Save; busy: boolean }) {
  const [site, setSite] = useState(tree.site)
  const [yamlBase, setYamlBase] = useState(() => tree.siteYaml ?? stringify(tree.site))
  const [yaml, setYaml] = useState(yamlBase)
  const [profile, setProfile] = useState(tree.importYaml ?? defaultProfile)
  const [profileBase, setProfileBase] = useState(profile)
  const [dirty, setDirty] = useState(false)
  const profileDirty = profile !== profileBase
  const guard = useUnsavedGuard(dirty || profileDirty)
  const running = useRef(false)
  const [section, setSection] = useState<Section>('home')
  const [error, setError] = useState('')
  const [checked, setChecked] = useState(false)
  const profileMode = section === 'profile'
  const names: Record<string, string> = {
    ...fixedNames,
    ...Object.fromEntries(site.pages.map((page) => ['page:' + page.id, page.title])),
  }
  const homeSearch = site.home.find((block) => block.type === 'search')
  function update(change: Partial<Site>) {
    setSite((current) => ({ ...current, ...change }))
    setDirty(true)
    setError('')
    setChecked(false)
  }
  function manual(value: string) {
    if (profileMode) setProfile(value)
    else {
      setYaml(value)
      setDirty(true)
    }
    setChecked(false)
    setError('')
  }
  function generated() {
    const doc = readYaml(yamlBase, 'site')
    patchYaml(doc, doc.toJS(), site)
    return doc.toString()
  }
  function verify(source: string) {
    const doc = readYaml(source, 'site')
    const value: Site = doc.toJS()
    checkReferences(value, tree)
    return value
  }
  function report(reason: unknown) {
    setError(reason instanceof Error ? reason.message : text.fallback)
  }
  function openSection(next: Section) {
    try {
      if (section === 'yaml' && next !== 'yaml') {
        const value = verify(yaml)
        setSite(value)
        setYamlBase(yaml)
      }
      if (next === 'yaml' && section !== 'yaml') setYaml(generated())
      setError('')
      setSection(next)
      setChecked(false)
    } catch (reason) {
      if (section === 'yaml' && next !== 'yaml') {
        setSection(next)
        report(reason)
        return
      }
      report(reason)
    }
  }
  async function check(submit: boolean) {
    if (busy || running.current) return
    running.current = true
    try {
      if (!submit && profileMode) {
        if (profile.trim()) profileFrom(profile)
        setError('')
        setChecked(true)
        return
      }
      const siteYaml = section === 'yaml' ? yaml : generated()
      const valid = verify(siteYaml)
      const importYaml = profileDirty ? (profile.trim() ? profile : undefined) : tree.importYaml
      if (submit && importYaml !== undefined) profileFrom(importYaml)
      setError('')
      setChecked(true)
      if (submit && (await save({ ...tree, site: valid, siteYaml, importYaml }, text.saved))) {
        setSite(valid)
        setYamlBase(siteYaml)
        setProfileBase(profile)
        setDirty(false)
      }
    } catch (reason) {
      report(reason)
    } finally {
      running.current = false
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
      {guard.dialog}
      <h2>{copy.siteSettings}</h2>
      <div className="ad-tabs">
        {tabs.slice(0, -2).map((name) => (
          <button type="button" key={name} aria-pressed={section === name} onClick={() => openSection(name)}>
            {sections[name]}
          </button>
        ))}
      </div>
      <details>
        <summary>{text.advanced}</summary>
        <div className="ad-tabs">
          {tabs.slice(-2).map((name) => (
            <button
              type="button"
              key={name}
              aria-pressed={section === name}
              onClick={() => openSection(name)}
            >
              {sections[name]}
            </button>
          ))}
        </div>
      </details>
      <div className="ad-form">
        {section === 'home' && (
          <>
            <Field label={copy.siteName} value={site.title} onChange={(title) => update({ title })} />
            <Field
              label={copy.searchHeading}
              value={homeSearch?.heading}
              onChange={(heading) =>
                update({ home: site.home.map((b) => (b.type === 'search' ? { ...b, heading } : b)) })
              }
            />
            <Field
              label={copy.brand}
              value={site.brand}
              hint={text.emptyBrand}
              onChange={(brand) => update({ brand: brand.trim() ? brand : undefined })}
            />
            <Field
              label={copy.introduction}
              rows={3}
              value={site.introduction}
              onChange={(introduction) => update({ introduction })}
            />
            <h3>{copy.homepageBlocks}</h3>
            <BlockEditor
              tree={tree}
              site={site}
              items={site.highlights ?? []}
              change={(highlights) => update({ highlights })}
            />
            <h3>{copy.featuredCollections}</h3>
            {site.collections.map((c) => (
              <label key={c.id} className="ad-check">
                <input
                  type="checkbox"
                  checked={site.home.some((b) => b.type === 'collection' && b.collection === c.id)}
                  disabled={
                    site.home.length >= 8 &&
                    !site.home.some((b) => b.type === 'collection' && b.collection === c.id)
                  }
                  onChange={(e) =>
                    update({
                      home: e.target.checked
                        ? [...site.home, { type: 'collection', collection: c.id }]
                        : site.home.filter((b) => b.type !== 'collection' || b.collection !== c.id),
                    })
                  }
                />
                {c.title}
              </label>
            ))}
          </>
        )}
        {section === 'branches' && <Branches tree={tree} site={site} update={update} />}
        {section === 'appearance' && (
          <div className="ad-grid">
            {(['linde', 'inkt'] as const).map((theme) => (
              <button
                type="button"
                key={theme}
                className={'ad-theme ad-theme-' + theme}
                aria-pressed={site.theme === theme}
                onClick={() => update({ theme })}
              >
                <span>
                  {theme === 'linde' ? copy.linde : copy.inkt} {site.theme === theme && <Check size={18} />}
                </span>
                <strong>{site.title}</strong>
                <span>{homeSearch?.heading}</span>
              </button>
            ))}
          </div>
        )}
        {section === 'charts' && (
          <>
            <label className="ad-field">
              {copy.generationCount}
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
              {copy.mobileChart}
              <select
                value={charts.mobile}
                onChange={(e) =>
                  update({ charts: { ...charts, mobile: e.target.value as ChartSettings['mobile'] } })
                }
              >
                <option value="list">{copy.list}</option>
                <option value="chart">{copy.diagram}</option>
              </select>
            </label>
            <label className="ad-check">
              <input
                type="checkbox"
                checked={charts.showPortraits}
                onChange={(e) => update({ charts: { ...charts, showPortraits: e.target.checked } })}
              />{' '}
              {copy.approvedPortraits}
            </label>
          </>
        )}
        {section === 'menu' && (
          <>
            <p>{t.adminSite.settings.menu.intro}</p>
            {site.navigation.map((target, i) => (
              <div key={target} className="ad-paired">
                <span>{names[target]}</span>
                <div className="ad-tools">
                  <button
                    type="button"
                    className="ad-icon"
                    aria-label={names[target] + copy.raiseSuffix}
                    disabled={!i}
                    onClick={() => swap(i, -1)}
                  >
                    <ArrowUp size={18} /> {t.adminSite.order.up}
                  </button>
                  <button
                    type="button"
                    className="ad-icon"
                    aria-label={names[target] + copy.lowerSuffix}
                    disabled={i === site.navigation.length - 1}
                    onClick={() => swap(i, 1)}
                  >
                    <ArrowDown size={18} /> {t.adminSite.order.down}
                  </button>
                  <button
                    type="button"
                    className="ad-icon"
                    aria-label={t.adminSite.settings.menu.removeLabel(names[target])}
                    title={t.adminSite.settings.menu.removeTitle}
                    disabled={site.navigation.length === 1}
                    onClick={() => update({ navigation: site.navigation.filter((item) => item !== target) })}
                  >
                    <X size={18} /> {t.adminSite.settings.menu.remove}
                  </button>
                </div>
              </div>
            ))}
            {Object.keys(names).some((target) => !site.navigation.includes(target)) && (
              <h3>{t.adminSite.settings.menu.notInMenu}</h3>
            )}
            {Object.keys(names)
              .filter((target) => !site.navigation.includes(target))
              .map((target) => (
                <button
                  type="button"
                  key={target}
                  className="btn"
                  onClick={() => update({ navigation: [...site.navigation, target] })}
                >
                  <Plus size={18} />
                  {t.adminSite.settings.menu.add(names[target])}
                </button>
              ))}
          </>
        )}
        {section === 'pages' && <Pages tree={tree} site={site} update={update} />}
        {section === 'collections' && <Collections tree={tree} site={site} update={update} />}
        {(section === 'yaml' || profileMode) && (
          <>
            {profileMode && <p>{copy.profileInstructions}</p>}
            <Field
              label={profileMode ? copy.profileYaml : copy.siteYaml}
              rows={18}
              value={profileMode ? profile : yaml}
              onChange={manual}
            />
            <label className="ad-field">
              {copy.openSettings}
              <input
                type="file"
                accept=".yml,.yaml"
                onChange={async (event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (!file) return
                  try {
                    if (file.size > 200000) throw Error(copy.settingsLimit)
                    manual(await file.text())
                  } catch (reason) {
                    report(reason)
                  }
                }}
              />
            </label>
            <div className="ad-tools">
              <button type="button" className="btn" onClick={() => void check(false)}>
                {copy.validate}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  downloadText(profileMode ? 'inleesprofiel.yaml' : 'site.yaml', profileMode ? profile : yaml)
                }
              >
                <Download size={18} /> {copy.download}
              </button>
              <ConfirmAction
                className="ad-link"
                title={text.reset}
                description={text.resetDetails}
                onConfirm={() => {
                  setError('')
                  setChecked(false)
                  if (profileMode) setProfile(profileBase)
                  else {
                    const value = tree.site
                    const raw = tree.siteYaml ?? stringify(value)
                    setSite(value)
                    setYamlBase(raw)
                    setYaml(raw)
                    setDirty(false)
                  }
                }}
              >
                {copy.reset}
              </ConfirmAction>
            </div>
            {checked && <p role="status">{copy.settingsValid}</p>}
          </>
        )}
        <div className="ad-actions ad-sticky">
          {error && <p role="alert">{error}</p>}
          <button type="button" className="btn primary" disabled={busy} onClick={() => void check(true)}>
            {copy.saveDraft}
          </button>
          <a className="btn" href="/?preview=1" target="_blank" rel="noreferrer">
            {copy.savedPreview}
            <span className="sr-only"> {t.common.newTab}</span>
          </a>
          <small>{t.adminSite.settings.previewHint}</small>
        </div>
      </div>
    </>
  )
}
