import * as t from '../locales/index.ts'
import { adminText } from '../locales/nl/admin'

export function SessionExpiredAlert({
  message = adminText.sessionExpired,
  newTab = true,
}: {
  message?: string
  newTab?: boolean
}) {
  return (
    <div role="alert">
      <p>{message}</p>
      <a
        className="btn"
        href="/beheer"
        {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {adminText.signIn}
        {newTab && <span className="sr-only"> {t.common.newTab}</span>}
      </a>
    </div>
  )
}
