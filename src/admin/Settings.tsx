import { useState } from 'react'
import { stringify } from 'yaml'
import { adminCopy as copy, settingsText as text } from '../locales/nl/admin'
import * as t from '../locales/index.ts'
import type { Site, Tree } from '../model'
import { checkReferences } from '../shared/validate'
import { patchYaml, readYaml } from './config'
import type { Save } from './fields'
import { defaultImportProfileYaml, profileFrom } from './profile'
import { AppearanceTab } from './settings/AppearanceTab'
import { ChartsTab } from './settings/ChartsTab'
import { HomeTab } from './settings/HomeTab'
import { MenuTab } from './settings/MenuTab'
import { YamlTab } from './settings/YamlTab'
import { Branches, Collections, Pages } from './SiteRecords'
import { useAsyncAction } from './useAsyncAction'
import { useUnsavedGuard } from './useUnsavedGuard'

type Section =
  'home' | 'branches' | 'appearance' | 'charts' | 'menu' | 'pages' | 'collections' | 'yaml' | 'profile'

const tabDefinitions: ReadonlyArray<{ id: Section; label: string; group: 'basic' | 'advanced' }> = [
  { id: 'home', label: copy.homepage, group: 'basic' },
  { id: 'branches', label: t.common.branches, group: 'basic' },
  { id: 'appearance', label: copy.appearance, group: 'basic' },
  { id: 'charts', label: t.common.tree, group: 'basic' },
  { id: 'menu', label: copy.menu, group: 'basic' },
  { id: 'pages', label: copy.pages, group: 'basic' },
  { id: 'collections', label: copy.collections, group: 'basic' },
  { id: 'yaml', label: 'YAML', group: 'advanced' },
  { id: 'profile', label: copy.profile, group: 'advanced' },
]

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
  const [profile, setProfile] = useState(tree.importYaml ?? defaultImportProfileYaml)
  const [profileBase, setProfileBase] = useState(profile)
  const [dirty, setDirty] = useState(false)
  const profileDirty = profile !== profileBase
  const guard = useUnsavedGuard(dirty || profileDirty)
  const action = useAsyncAction(text.fallback)
  const [section, setSection] = useState<Section>('home')
  const [checked, setChecked] = useState(false)
  const profileMode = section === 'profile'
  const names: Record<string, string> = {
    ...fixedNames,
    ...Object.fromEntries(site.pages.map((page) => ['page:' + page.id, page.title])),
  }

  function update(change: Partial<Site>) {
    setSite((current) => ({ ...current, ...change }))
    setDirty(true)
    action.setError('')
    setChecked(false)
  }

  function manual(value: string) {
    if (profileMode) setProfile(value)
    else {
      setYaml(value)
      setDirty(true)
    }
    setChecked(false)
    action.setError('')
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
    action.setError(reason instanceof Error ? reason.message : text.fallback)
  }

  function openSection(next: Section) {
    try {
      if (section === 'yaml' && next !== 'yaml') {
        const value = verify(yaml)
        setSite(value)
        setYamlBase(yaml)
      }
      if (next === 'yaml' && section !== 'yaml') setYaml(generated())
      action.setError('')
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

  function check(submit: boolean) {
    if (busy) return
    void action.run(async () => {
      if (!submit && profileMode) {
        if (profile.trim()) profileFrom(profile)
        setChecked(true)
        return
      }
      const siteYaml = section === 'yaml' ? yaml : generated()
      const valid = verify(siteYaml)
      const importYaml = profileDirty ? (profile.trim() ? profile : undefined) : tree.importYaml
      if (submit && importYaml !== undefined) profileFrom(importYaml)
      setChecked(true)
      if (submit && (await save({ ...tree, site: valid, siteYaml, importYaml }, text.saved))) {
        setSite(valid)
        setYamlBase(siteYaml)
        setProfileBase(profile)
        setDirty(false)
      }
    })
  }

  const basicTabs = tabDefinitions.filter((tab) => tab.group === 'basic')
  const advancedTabs = tabDefinitions.filter((tab) => tab.group === 'advanced')

  return (
    <>
      {guard.dialog}
      <h2>{copy.siteSettings}</h2>
      <div className="ad-tabs">
        {basicTabs.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={section === id} onClick={() => openSection(id)}>
            {label}
          </button>
        ))}
      </div>
      <details>
        <summary>{text.advanced}</summary>
        <div className="ad-tabs">
          {advancedTabs.map(({ id, label }) => (
            <button type="button" key={id} aria-pressed={section === id} onClick={() => openSection(id)}>
              {label}
            </button>
          ))}
        </div>
      </details>
      <div className="ad-form">
        {section === 'home' && <HomeTab tree={tree} site={site} update={update} />}
        {section === 'branches' && <Branches tree={tree} site={site} update={update} />}
        {section === 'appearance' && <AppearanceTab site={site} update={update} />}
        {section === 'charts' && <ChartsTab site={site} update={update} />}
        {section === 'menu' && <MenuTab site={site} names={names} update={update} />}
        {section === 'pages' && <Pages tree={tree} site={site} update={update} />}
        {section === 'collections' && <Collections tree={tree} site={site} update={update} />}
        {(section === 'yaml' || profileMode) && (
          <YamlTab
            profileMode={profileMode}
            value={profileMode ? profile : yaml}
            checked={checked}
            onChange={manual}
            onValidate={() => check(false)}
            onError={report}
            onReset={() => {
              action.setError('')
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
          />
        )}
        <div className="ad-actions ad-sticky">
          {action.error && <p role="alert">{action.error}</p>}
          <button
            type="button"
            className="btn primary"
            disabled={busy || action.busy}
            onClick={() => check(true)}
          >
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
