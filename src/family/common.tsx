import * as t from '../locales/index.ts'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Check, Copy, Printer } from 'lucide-react'
import type { Person } from '../model'
import { family, visitor } from '../locales/nl/visitor'
import { PersonRow as PersonLink } from '../ui/PersonRow'
import type { Graph } from './graph'

export { familyTree, kinship, profile } from '../ui/familyPaths'
export { Portrait } from '../ui/Portrait'

export function Place({ name }: { name: string }) {
  return <Link to={'/plaats/' + encodeURIComponent(name)}>{name}</Link>
}

export { PersonLink }

export function PeopleList({
  members,
  from,
  graph,
  showPortraits = true,
}: {
  members: Person[]
  from: Person
  graph: Graph
  showPortraits?: boolean
}) {
  const [showAll, setShowAll] = useState(false)
  if (!members.length) return null
  return (
    <>
      <ul className="rows">
        {members.map((person, index) => {
          // On paper a row cannot be opened, so it adds what the row leaves out.
          const sources = graph.sourcesOf(person).length
          const detail = [
            person.deathPlace && person.deathPlace !== person.birthPlace
              ? family.deceased + ' ' + person.deathPlace
              : '',
            sources ? family.sourceCount(sources) : '',
          ].filter(Boolean)
          return (
            <li key={person.id} className={!showAll && index >= 6 ? 'pf-print-only' : undefined}>
              <PersonLink person={person} from={from} showPortrait={showPortraits} />
              {detail.length > 0 && <small className="pf-print-only">{detail.join(' · ')}</small>}
            </li>
          )
        })}
      </ul>
      {members.length > 6 && (
        <button
          type="button"
          className="link pf-screen"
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
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2300)
    } catch {
      setManual(true)
    }
  }
  return (
    <div className="pf-tools pf-screen">
      {!offline && (
        <button
          type="button"
          className="link"
          onClick={copy}
          aria-live="polite"
          title={t.family.actions.copyLinkTitle}
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
          {copied ? t.family.actions.linkCopied : t.family.actions.copyLink}
        </button>
      )}
      <button type="button" className="link" onClick={() => window.print()}>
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
