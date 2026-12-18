import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { fullName, lifespan } from '../family/graph'
import type { Person } from '../model'
import { profile } from './familyPaths'
import { usePreviewHref } from './preview'
import { Portrait } from './Portrait'

// One person in a list: portrait, name, then role, years and place on one quiet line.
export function PersonRow({
  person,
  from,
  role,
  showPortrait = true,
  large = false,
}: {
  person: Person
  from?: Person
  role?: string
  showPortrait?: boolean
  large?: boolean
}) {
  const href = usePreviewHref()
  return (
    <Link className="person" to={href(profile(person) + (from ? '?van=' + encodeURIComponent(from.id) : ''))}>
      <Portrait person={person} show={showPortrait} className={large ? 'avatar avatar-lg' : 'avatar'} />
      <span>
        <strong>{fullName(person)}</strong>
        <small>{[role, lifespan(person), person.birthPlace].filter(Boolean).join(' · ')}</small>
      </span>
      <ChevronRight size={18} aria-hidden />
    </Link>
  )
}
