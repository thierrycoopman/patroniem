import { common } from '../locales/nl/common.ts'
import { adminCopy as copy } from '../locales/nl/admin'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  BookOpen,
  BookOpenCheck,
  ChevronRight,
  Eye,
  FileText,
  Images,
  Send,
  Shield,
  Upload,
  Users,
} from 'lucide-react'
import * as api from '../adminApi'
import { publicationText } from '../locales/nl/admin'
import { showable, type Save } from './fields'
import { ConfirmAction } from './ConfirmDialog'

export type Section = { state: api.State; busy: boolean; save: Save }

export function dateText(date: string) {
  return new Date(date).toLocaleString('nl-BE', { dateStyle: 'medium', timeStyle: 'short' })
}

export function Dashboard({ state, archiveLink }: Section & { archiveLink?: ReactNode }) {
  const { people, stories, sources } = state.draft
  const restricted = people.filter((p) => !showable(p)).length
  const tasks = [
    {
      path: 'media',
      icon: Images,
      title: copy.media,
      detail: copy.mediaTask,
    },
    {
      path: 'handleiding',
      icon: BookOpenCheck,
      title: copy.stepByStep,
      detail: copy.helpTask,
    },
    {
      path: 'personen',
      icon: Users,
      title: copy.managePeople,
      detail:
        people.length.toLocaleString('nl-BE') +
        copy.peopleOfWhom +
        restricted.toLocaleString('nl-BE') +
        copy.privateSuffix,
    },
    {
      path: 'inlezen',
      icon: Upload,
      title: copy.updateFamilyTree,
      detail: copy.importTask,
    },
    {
      path: 'bronnen',
      icon: FileText,
      title: copy.reviewSources,
      detail: sources.filter((s) => !s.approved).length + copy.toReviewSuffix,
    },
    {
      path: 'verhalen',
      icon: BookOpen,
      title: copy.editStories,
      detail: stories.filter((s) => !s.approved).length + copy.toReviewSuffix,
    },
  ]
  return (
    <>
      <h2>{copy.continueWork}</h2>
      {archiveLink}
      <div className="ad-grid">
        {tasks.map(({ path, icon: Icon, title, detail }) => (
          <Link className="ad-task" key={path} to={'/beheer/' + path}>
            <Icon size={24} />
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
            <ChevronRight size={19} />
          </Link>
        ))}
      </div>
      <div className="ad-heading">
        <h3>{copy.latestChanges}</h3>
        <Link to="/beheer/geschiedenis">{copy.allVersions}</Link>
      </div>
      {state.history.length ? (
        state.history.slice(0, 5).map((item) => (
          <div className="ad-paired" key={item.id}>
            <span>{item.label}</span>
            <small>{dateText(item.date)}</small>
          </div>
        ))
      ) : (
        <p>{copy.emptyHistory}</p>
      )}
    </>
  )
}

export function Publication({ state, busy, activate }: Section & { activate: () => void }) {
  const [checked, setChecked] = useState(false)
  const [summary, setSummary] = useState('')
  useEffect(() => {
    let active = true
    api
      .preview()
      .then((tree) => {
        if (active)
          setSummary(
            [
              tree.people.length + copy.peopleSuffix,
              tree.sources.length + copy.sourcesSuffix,
              tree.stories.length + copy.storiesSuffix,
            ].join(' · '),
          )
      })
      .catch(() => {
        if (active) setSummary('')
      })
    return () => {
      active = false
    }
  }, [state.revision])
  return (
    <>
      <h2>{copy.publicationReview}</h2>
      <div className="ad-note">
        <Shield size={22} /> {copy.publicationVisibility}
      </div>
      <h3>{copy.visitorVisibility}</h3>
      <p>{summary || copy.previewUnavailable}</p>
      <a className="btn" href="/?preview=1" target="_blank" rel="noreferrer">
        <Eye size={18} /> {copy.openPreview}
        <span className="sr-only"> {common.newTab}</span>
      </a>
      {state.revision === state.publishedRevision ? (
        <p>{copy.latestOnline}</p>
      ) : (
        <>
          <h3>{copy.pendingPublication}</h3>
          {state.history
            .filter((item) => item.id > state.publishedRevision)
            .map((item) => (
              <p key={item.id}>{item.label}</p>
            ))}
          {state.role === 'admin' && (
            <>
              <label className="ad-check">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => setChecked(event.target.checked)}
                />{' '}
                {copy.confirmReview}
              </label>
              <ConfirmAction
                className="btn primary"
                title={publicationText.confirmPublish}
                description={publicationText.publishDetails}
                confirmLabel={publicationText.publish}
                onConfirm={activate}
                disabled={!checked || busy || !summary}
              >
                <Send size={17} /> {publicationText.publish}
              </ConfirmAction>
            </>
          )}
        </>
      )}
    </>
  )
}

export function History({
  state,
  busy,
  restore,
}: {
  state: api.State
  busy: boolean
  restore: (id: number) => void
}) {
  return (
    <>
      <h2>{publicationText.history}</h2>
      <p>{publicationText.restoreDetails}</p>
      {state.history.map((item) => (
        <div className="ad-paired" key={item.id}>
          <div>
            <span>{item.label}</span>
            <small>
              {dateText(item.date)} {copy.versionSuffix}
              {item.id}
              {item.actor && ' · ' + item.actor}
            </small>
            <div className="ad-tools">
              {item.id === state.publishedRevision && (
                <span className="ad-private">{publicationText.online}</span>
              )}
              {item.id === state.revision && <span className="ad-private">{publicationText.draft}</span>}
            </div>
          </div>
          {state.role === 'admin' && item.id !== state.revision && (
            <ConfirmAction
              title={publicationText.confirmRestore(item.id)}
              description={publicationText.restoreDetails}
              confirmLabel={publicationText.restore}
              onConfirm={() => restore(item.id)}
              disabled={busy}
            >
              {publicationText.restore}
            </ConfirmAction>
          )}
        </div>
      ))}
    </>
  )
}
