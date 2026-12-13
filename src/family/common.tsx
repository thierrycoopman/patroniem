import * as t from '../locales/index.ts'
import { useState } from 'react'
import { Link } from 'react-router'
import { Check, ChevronRight, Copy, Printer } from 'lucide-react'
import type { Person } from '../model'
import { family, visitor } from '../locales/nl/visitor'
import { profile } from '../ui/familyPaths'
import { Portrait } from '../ui/Portrait'
import { fullName, lifespan, type Graph } from './graph'

export { familyTree, kinship, profile } from '../ui/familyPaths'
export { Portrait } from '../ui/Portrait'

export function Place({ name }: { name: string }) {
  return <Link to={'/plaats/' + encodeURIComponent(name)}>{name}</Link>
}

export function PersonLink({ person, from, role }: { person: Person; from?: Person; role?: string }) {
  return (
    <Link
      className="pf-person-link"
      to={profile(person) + (from ? '?van=' + encodeURIComponent(from.id) : '')}
    >
      <Portrait person={person} />
      <span>
        <strong>{fullName(person)}</strong>
        <small>{[role, lifespan(person), person.birthPlace].filter(Boolean).join(' · ')}</small>
      </span>
      <ChevronRight size={17} aria-hidden />
    </Link>
  )
}

export function PeopleList({ members, from, graph }: { members: Person[]; from: Person; graph: Graph }) {
  const [showAll, setShowAll] = useState(false)
  if (!members.length) return null
  return (
    <>
      <ul className="pf-list">
        {members.map((person, index) => {
          const places = [...new Set([person.birthPlace, person.deathPlace].filter(Boolean))]
          return (
            <li key={person.id} className={!showAll && index >= 6 ? 'pf-print-only' : undefined}>
              <PersonLink person={person} from={from} />
              <small className="pf-print-only">
                {[...places, family.sourceCount(graph.sourcesOf(person).length)].join(' · ')}
              </small>
            </li>
          )
        })}
      </ul>
      {members.length > 6 && (
        <button
          type="button"
          className="pf-action pf-screen"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? visitor.showLess : visitor.showAll(members.length)}
        </button>
      )}
    </>
  )
}

export function PageActions({ offline = false }: { offline?: boolean }) {
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2300)
    } catch {
      setManual(true)
    }
  }
  return (
    <div className="pf-tools pf-screen">
      {!offline && (
        <button
          type="button"
          className="pf-action"
          onClick={copy}
          aria-live="polite"
          title={t.family.actions.copyLinkTitle}
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
          {copied ? t.family.actions.linkCopied : t.family.actions.copyLink}
        </button>
      )}
      <button type="button" className="pf-action" onClick={() => window.print()}>
        <Printer size={17} />
        {t.common.print}
      </button>
      {manual && (
        <input
          readOnly
          aria-label={t.family.actions.manualCopy}
          value={window.location.href}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  )
}
