import { useState, type ReactNode } from 'react'
import { workshop } from '../../locales/nl/workshop.ts'

export function PrivateCopy({ scope, children }: { scope: object; children: ReactNode }) {
  const [consent, setConsent] = useState<object>()
  const checked = consent === scope
  return (
    <div className="wk-note">
      <label className="wk-check">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => setConsent(event.currentTarget.checked ? scope : undefined)}
        />
        <span>{workshop.privateCopy}</span>
      </label>
      {checked && <div className="wk-actions">{children}</div>}
    </div>
  )
}
