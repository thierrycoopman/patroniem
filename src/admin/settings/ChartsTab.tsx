import { adminCopy as copy } from '../../locales/nl/admin'
import type { ChartSettings, Site } from '../../model'
import { SelectField } from '../fields'

export function ChartsTab({ site, update }: { site: Site; update: (change: Partial<Site>) => void }) {
  const charts = site.charts
  return (
    <>
      <SelectField
        label={copy.generationCount}
        value={String(charts.initialGenerations)}
        onChange={(value) => update({ charts: { ...charts, initialGenerations: Number(value) } })}
        options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))}
      />
      <div className="ad-mini" aria-hidden>
        {Array.from({ length: charts.initialGenerations }, (_, i) => (
          <div key={i}>
            {Array.from({ length: 2 ** i }, (_, j) => (
              <span key={j} />
            ))}
          </div>
        ))}
      </div>
      <SelectField
        label={copy.mobileChart}
        value={charts.mobile}
        onChange={(value) => update({ charts: { ...charts, mobile: value as ChartSettings['mobile'] } })}
        options={[
          { value: 'list', label: copy.list },
          { value: 'chart', label: copy.diagram },
        ]}
      />
      <label className="ad-check">
        <input
          type="checkbox"
          checked={charts.showPortraits}
          onChange={(e) => update({ charts: { ...charts, showPortraits: e.target.checked } })}
        />{' '}
        {copy.approvedPortraits}
      </label>
    </>
  )
}
