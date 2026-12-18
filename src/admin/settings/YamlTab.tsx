import { Download } from 'lucide-react'
import { adminCopy as copy, settingsText as text } from '../../locales/nl/admin'
import { ConfirmAction } from '../ConfirmDialog'
import { downloadText } from '../download'
import { Field } from '../fields'

export function YamlTab({
  profileMode,
  value,
  checked,
  onChange,
  onValidate,
  onReset,
  onError,
}: {
  profileMode: boolean
  value: string
  checked: boolean
  onChange: (value: string) => void
  onValidate: () => void
  onReset: () => void
  onError: (reason: unknown) => void
}) {
  return (
    <>
      {profileMode && <p>{copy.profileInstructions}</p>}
      <Field
        label={profileMode ? copy.profileYaml : copy.siteYaml}
        rows={18}
        value={value}
        onChange={onChange}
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
              onChange(await file.text())
            } catch (reason) {
              onError(reason)
            }
          }}
        />
      </label>
      <div className="ad-tools">
        <button type="button" className="btn" onClick={onValidate}>
          {copy.validate}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => downloadText(profileMode ? 'inleesprofiel.yaml' : 'site.yaml', value)}
        >
          <Download size={18} /> {copy.download}
        </button>
        <ConfirmAction
          className="ad-link"
          title={text.reset}
          description={text.resetDetails}
          onConfirm={onReset}
        >
          {copy.reset}
        </ConfirmAction>
      </div>
      {checked && <p role="status">{copy.settingsValid}</p>}
    </>
  )
}
