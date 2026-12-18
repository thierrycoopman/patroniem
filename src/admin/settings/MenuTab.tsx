import { Plus, X } from 'lucide-react'
import * as t from '../../locales/index.ts'
import type { Site } from '../../model'
import { moveItem, ReorderControls } from '../ReorderControls'

export function MenuTab({
  site,
  names,
  update,
}: {
  site: Site
  names: Record<string, string>
  update: (change: Partial<Site>) => void
}) {
  return (
    <>
      <p>{t.adminSite.settings.menu.intro}</p>
      {site.navigation.map((target, i) => (
        <div key={target} className="ad-paired">
          <span>{names[target]}</span>
          <div className="ad-tools">
            <ReorderControls
              index={i}
              length={site.navigation.length}
              name={names[target]}
              onMove={(from, to) => update({ navigation: moveItem(site.navigation, from, to) })}
            />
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
  )
}
