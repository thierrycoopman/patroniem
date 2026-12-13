import { useState } from 'react'
import { Link } from 'react-router'
import { Check, ChevronRight, Copy, Printer } from 'lucide-react'
import type { Person } from '../model'
import { fullName, lifespan } from './graph'
import { t } from '../locale/index.ts'

export const profile = (p: Person) => '/persoon/' + encodeURIComponent(p.id)
export const familyTree = (p: Person) => '/stamboom/' + encodeURIComponent(p.id)
export const kinship = (p: Person) => '/verwantschap/' + encodeURIComponent(p.id)

export function Portrait({ person, show = true }: { person: Person; show?: boolean }) {
  const [failed, setFailed] = useState(false)
  const initials = (person.first[0] || '') + (person.last.split(' ').at(-1)?.[0] || '')
  return (
    <span className="pf-portrait" aria-hidden="true">
      {show && person.photo && !failed ? (
        <img src={person.photo} alt="" onError={() => setFailed(true)} />
      ) : (
        initials.toUpperCase() || '–'
      )}
    </span>
  )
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

export function PeopleList({ members, from }: { members: Person[]; from: Person }) {
  const [showAll, setShowAll] = useState(false)
  return (
    <>
      <ul className="pf-list">
        {members.map((p, index) => (
          <li key={p.id} className={!showAll && index >= 6 ? 'pf-print-only' : undefined}>
            <PersonLink person={p} from={from} />
          </li>
        ))}
      </ul>
      {members.length > 6 && (
        <button className="pf-action pf-screen" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? t.family.list.showLess : t.family.list.showAll(members.length)}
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
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </div>
  )
}
