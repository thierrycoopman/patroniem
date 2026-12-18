import { ArrowDown } from 'lucide-react'
import type { ReactNode } from 'react'
import * as t from '../locales/index.ts'
import type { Person } from '../model'
import { fullName, relation } from './graph'

export function KinshipPath({
  path,
  className,
  ariaLabel,
  showArrow = false,
  renderMember,
}: {
  path: Person[]
  className?: string
  ariaLabel?: string
  showArrow?: boolean
  renderMember: (member: Person) => ReactNode
}) {
  if (!path.length) return null
  return (
    <ol className={className} aria-label={ariaLabel}>
      {path.map((member, index) => (
        <li key={member.id}>
          {index > 0 && (
            <span>
              {showArrow && <ArrowDown size={18} aria-hidden />}
              {t.family.relationOf(relation(path[index - 1], member), fullName(path[index - 1]))}
            </span>
          )}
          {renderMember(member)}
        </li>
      ))}
    </ol>
  )
}
