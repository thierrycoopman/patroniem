import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

// The heading block every page starts with: where you came from, the title, one sentence of context.
export function PageHead({
  title,
  back,
  lead,
  level = 1,
  children,
}: {
  title: ReactNode
  back?: { to: string; label: string }
  lead?: ReactNode
  level?: 1 | 2
  children?: ReactNode
}) {
  const Heading = level === 1 ? 'h1' : 'h2'
  return (
    <header className="page-head">
      {back && (
        <Link className="back" to={back.to}>
          <ArrowLeft size={18} aria-hidden />
          {back.label}
        </Link>
      )}
      <Heading>{title}</Heading>
      {lead && <p className="introduction">{lead}</p>}
      {children}
    </header>
  )
}
