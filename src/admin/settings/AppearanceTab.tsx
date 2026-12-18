import { Check } from 'lucide-react'
import { adminCopy as copy } from '../../locales/nl/admin'
import type { Site } from '../../model'

export function AppearanceTab({ site, update }: { site: Site; update: (change: Partial<Site>) => void }) {
  const homeSearch = site.home.find((block) => block.type === 'search')
  return (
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
  )
}
