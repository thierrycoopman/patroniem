import { useState } from 'react'
import type { Person } from '../model'
import { safeImageUrl } from '../shared/urls'

export function Portrait({
  person,
  show = true,
  className = 'pf-portrait',
}: {
  person: Person
  show?: boolean
  className?: string
}) {
  const [failedUrl, setFailedUrl] = useState<string>()
  const url = show ? safeImageUrl(person.photo) : undefined
  const initials = (person.first[0] || '') + (person.last.trim().split(/\s+/).at(-1)?.[0] || '')

  return (
    <span className={className} aria-hidden="true">
      {url && failedUrl !== url ? (
        <img src={url} alt="" onError={() => setFailedUrl(url)} />
      ) : (
        initials.toLocaleUpperCase('nl') || '–'
      )}
    </span>
  )
}
