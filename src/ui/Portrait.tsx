import { useState } from 'react'
import type { Person } from '../model'
import { safeImageUrl } from '../shared/urls'

export function Portrait({
  person,
  show = true,
  className = 'avatar',
}: {
  person: Person
  show?: boolean
  className?: string
}) {
  const [failedUrl, setFailedUrl] = useState<string>()
  const url = show ? safeImageUrl(person.photo) : undefined
  const firstChar = (value: string) => Array.from(value.trim())[0] || ''
  const lastWord = person.last.trim().split(/\s+/).at(-1) || ''
  const initials = firstChar(person.first) + firstChar(lastWord)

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
