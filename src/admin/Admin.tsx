import { Users as UserManagement } from './Users'
import { Guide } from './Guide'
import { MediaLibrary } from './Editorial'
import { Images, BookOpenCheck, Archive } from 'lucide-react'
import { Inbox } from '../Corrections'
import { Fragment, lazy, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router'
import {
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Eye,
  FileText,
  Globe2,
  History,
  Inbox as InboxIcon,
  LayoutGrid,
  LockKeyhole,
  LogOut,
  Plus,
  Send,
  Shield,
  Upload,
  Users,
  Wrench,
} from 'lucide-react'
import * as api from '../adminApi'
import { t } from '../locale/index.ts'
import { rich } from '../locale/rich.tsx'
import { ContentEditor, PersonEditor } from './Edit'
import { findPeople, individualName, lifetime, SearchBox, showable, type Save } from './fields'
import { Settings } from './Settings'
import { Importer } from './Importer'
import './admin.css'

const Backup = lazy(() => import('./Backup').then((m) => ({ default: m.Backup })))

type State = Awaited<ReturnType<typeof api.load>>
type Section = { state: State; busy: boolean; save: Save }
type Category = 'people' | 'sources' | 'stories'

const help: Record<string, string> = {
  website: 'pagina',
  bronnen: 'media',
  media: 'media',
  werkplaats: 'inlezen',
  geschiedenis: 'herstellen',
  personen: 'personen',
  verhalen: 'verhalen',
  publiceren: 'publiceren',
  inlezen: 'inlezen',
  meldingen: 'meldingen',
  reservekopie: 'reservekopie',
}
const sections = [
  { path: '', label: t.admin.nav.overview, icon: LayoutGrid },
  { path: 'handleiding', label: t.admin.nav.guide, icon: BookOpenCheck },
  { path: 'personen', label: t.common.persons, icon: Users },
  { path: 'inlezen', label: t.admin.nav.importFile, icon: Upload },
  { path: 'werkplaats', label: t.admin.nav.workshop, icon: Wrench },
  { path: 'verhalen', label: t.common.stories, icon: BookOpen },
  { path: 'media', label: t.admin.nav.media, icon: Images },
  { path: 'bronnen', label: t.common.sources, icon: FileText },
  { path: 'website', label: t.admin.nav.website, icon: Globe2 },
  { path: 'gebruikers', label: t.users.title, icon: Users },
  { path: 'meldingen', label: t.admin.nav.corrections, icon: InboxIcon },
  { path: 'geschiedenis', label: t.admin.nav.versions, icon: History },
  { path: 'reservekopie', label: t.admin.nav.backup, icon: Archive },
  { path: 'publiceren', label: t.admin.nav.publish, icon: Send },
]
const headings: Record<string, string> = {
  personen: t.common.tree,
  verhalen: t.admin.nav.headingContent,
  website: t.admin.nav.headingSite,
}

function dateText(date: string) {
  return new Date(date).toLocaleString('nl-BE', { dateStyle: 'medium', timeStyle: 'short' })
}

function Dashboard({ state }: Section) {
  const { people, stories, sources } = state.draft
  const restricted = people.filter((p) => !showable(p)).length
  const pending = state.revision !== state.publishedRevision
  const openSources = sources.filter((s) => !s.approved).length
  const openStories = stories.filter((s) => !s.approved).length
  const tasks = [
    {
      path: 'personen',
      icon: Users,
      title: t.admin.dashboard.findPerson,
      detail: t.admin.dashboard.peopleDetail(people.length, restricted),
    },
    {
      path: 'verhalen/nieuw',
      icon: BookOpen,
      title: t.admin.dashboard.writeStory,
      detail: openStories ? t.admin.dashboard.storiesPrivate(openStories) : t.admin.dashboard.storiesDetail,
    },
    {
      path: 'media',
      icon: Images,
      title: t.admin.dashboard.addMedia,
      detail: openSources ? t.admin.dashboard.sourcesPrivate(openSources) : t.admin.dashboard.mediaDetail,
    },
    {
      path: 'inlezen',
      icon: Upload,
      title: t.admin.dashboard.importFile,
      detail: t.admin.dashboard.importDetail,
    },
    {
      path: 'website',
      icon: Globe2,
      title: t.admin.dashboard.editWebsite,
      detail: t.admin.dashboard.websiteDetail,
    },
    {
      path: 'handleiding',
      icon: BookOpenCheck,
      title: t.admin.dashboard.openGuide,
      detail: t.admin.dashboard.guideDetail,
    },
  ]
  return (
    <>
      <h2>{t.admin.dashboard.title}</h2>
      <div className={'ad-state' + (pending ? ' ad-pending' : '')}>
        {pending ? <Clock3 size={26} /> : <Check size={26} />}
        <span>
          <strong>{pending ? t.admin.dashboard.pending : t.admin.shell.allOnline}</strong>
          <small>{pending ? t.admin.dashboard.pendingDetail : t.admin.dashboard.onlineDetail}</small>
        </span>
        {pending ? (
          <Link className="btn primary" to="/beheer/publiceren">
            {t.admin.shell.reviewAndPublish}
          </Link>
        ) : (
          <a className="btn" href="/" target="_blank" rel="noreferrer">
            <Eye size={18} /> {t.admin.shell.viewWebsite}
            <span className="sr-only"> {t.common.newTab}</span>
          </a>
        )}
      </div>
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
        <h3>{t.admin.dashboard.lastSaved}</h3>
        <Link to="/beheer/geschiedenis">{t.admin.dashboard.allVersions}</Link>
      </div>
      {state.history.length ? (
        state.history.slice(0, 5).map((item) => (
          <div className="ad-paired" key={item.id}>
            <span>{item.label}</span>
            <small>{dateText(item.date)}</small>
          </div>
        ))
      ) : (
        <p>{t.admin.dashboard.nothingSaved}</p>
      )}
    </>
  )
}

const groups = {
  people: {
    base: '/beheer/personen',
    title: t.common.persons,
    ...t.admin.records.people,
  },
  sources: {
    base: '/beheer/bronnen',
    title: t.common.sources,
    ...t.admin.records.sources,
  },
  stories: {
    base: '/beheer/verhalen',
    title: t.common.stories,
    ...t.admin.records.stories,
  },
}

function Records({ kind, state, busy, save }: Section & { kind: Category }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  const { title, add, base, count, intro, back, search: searchLabel } = groups[kind]
  const entries = state.draft[kind]
  const record = entries.find((item) => item.id === id)
  const editor = { tree: state.draft, busy, save, cancel: () => navigate(base + search) }
  const query = params.get('zoek') ?? ''
  const filter = params.get('filter') ?? 'all'
  const pageSize = 25
  const [limit, setLimit] = useState(pageSize)
  if (id) {
    if (!record && id !== 'nieuw')
      return (
        <>
          <h2>{t.admin.records.notFound}</h2>
          <p>{t.admin.records.notFoundWhy}</p>
          <Link className="btn" to={base}>
            {back}
          </Link>
        </>
      )
    return kind === 'people' ? (
      <PersonEditor key={id} {...editor} current={record && 'first' in record ? record : undefined} />
    ) : (
      <ContentEditor
        key={id}
        {...editor}
        kind={kind}
        current={record && 'title' in record ? record : undefined}
      />
    )
  }
  const filtered =
    kind === 'people'
      ? findPeople(state.draft.people, query)
      : state.draft[kind].filter((item) => item.title.toLowerCase().includes(query.toLowerCase()))
  const rows = filtered.filter((item) => {
    const visible = 'first' in item ? showable(item) : item.approved
    return filter === 'all' || (filter === 'public' ? visible : !visible)
  })
  function change(name: string, value: string) {
    params.set(name, value)
    navigate(base + '?' + params, { replace: true })
    setLimit(pageSize)
  }
  return (
    <>
      <div className="ad-heading">
        <h2>{title}</h2>
        <Link className="btn primary" to={base + '/nieuw' + search}>
          <Plus size={19} />
          {add}
        </Link>
      </div>
      <p>{intro}</p>
      <div className="ad-controls">
        <SearchBox label={searchLabel} value={query} change={(value) => change('zoek', value)} />
        <select
          aria-label={t.admin.records.filterLabel}
          value={filter}
          onChange={(event) => change('filter', event.target.value)}
        >
          <option value="all">{t.admin.records.filterAll}</option>
          <option value="private">{t.admin.records.filterPrivate}</option>
          <option value="public">{t.admin.records.filterPublic}</option>
        </select>
      </div>
      <p role="status">
        {rows.length
          ? count(rows.length)
          : query || filter !== 'all'
            ? t.admin.records.noMatch
            : t.admin.records.empty(add)}
      </p>
      {rows.slice(0, limit).map((item) => {
        const isPerson = 'first' in item
        const visible = isPerson ? showable(item) : item.approved
        return (
          <Link className="ad-record" key={item.id} to={base + '/' + encodeURIComponent(item.id) + search}>
            <span>
              <strong>{isPerson ? individualName(item) : item.title}</strong>
              <small>
                {isPerson
                  ? [lifetime(item), item.birthPlace].filter(Boolean).join(' · ')
                  : 'place' in item
                    ? [item.date, item.place].join(' · ')
                    : ''}
              </small>
            </span>
            {!visible && (
              <small className="ad-private">
                <LockKeyhole size={15} /> {t.common.private}
              </small>
            )}
            <ChevronRight size={19} />
          </Link>
        )
      })}
      {limit < rows.length && (
        <button className="btn" onClick={() => setLimit(limit + pageSize)}>
          {t.admin.records.showNext(Math.min(pageSize, rows.length - limit))}
        </button>
      )}
    </>
  )
}

function Publication({ state, busy, activate }: Section & { activate: () => void }) {
  const [checked, setChecked] = useState(false)
  const [summary, setSummary] = useState('')
  useEffect(() => {
    let active = true
    api
      .preview()
      .then((tree) => {
        if (active)
          setSummary(t.admin.publish.summary(tree.people.length, tree.sources.length, tree.stories.length))
      })
      .catch(() => {
        if (active) setSummary('')
      })
    return () => {
      active = false
    }
  }, [state.revision])
  const changes = state.history.filter((item) => item.id > state.publishedRevision)
  if (state.revision === state.publishedRevision)
    return (
      <>
        <h2>{t.admin.nav.publish}</h2>
        <div className="ad-state">
          <Check size={26} />
          <span>
            <strong>{t.admin.publish.upToDate}</strong>
            <small>{t.admin.publish.upToDateDetail}</small>
          </span>
          <a className="btn" href="/" target="_blank" rel="noreferrer">
            <Eye size={18} /> {t.admin.shell.viewWebsite}
            <span className="sr-only"> {t.common.newTab}</span>
          </a>
        </div>
      </>
    )
  return (
    <>
      <h2>{t.admin.shell.reviewAndPublish}</h2>
      <p>{t.admin.publish.intro}</p>
      <ol className="ad-steps">
        <li>
          <h3>{t.admin.publish.stepPreview}</h3>
          <p>{t.admin.publish.previewText(summary)}</p>
          <a className="btn" href="/?preview=1" target="_blank" rel="noreferrer">
            <Eye size={18} /> {t.common.preview}
            <span className="sr-only"> {t.common.newTab}</span>
          </a>
        </li>
        <li>
          <h3>{t.admin.publish.stepChanges}</h3>
          <p>{t.admin.publish.changesIntro}</p>
          <ul>
            {changes.map((item) => (
              <li key={item.id}>
                {item.label} <small>{dateText(item.date)}</small>
              </li>
            ))}
          </ul>
        </li>
        <li>
          <h3>{t.admin.publish.stepConfirm}</h3>
          <div className="ad-note">
            <Shield size={22} /> {t.admin.publish.privacyNote}
          </div>
          <label className="ad-check">
            <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />{' '}
            {t.admin.publish.confirmCheck}
          </label>
          <button
            className="btn primary"
            onClick={activate}
            disabled={!checked || busy || !summary}
            aria-describedby={checked ? undefined : 'ad-check-first'}
          >
            <Send size={17} /> {busy ? t.common.busy : t.admin.publish.publishNow}
          </button>
          {!checked && <small id="ad-check-first">{t.admin.publish.checkFirst}</small>}
        </li>
      </ol>
    </>
  )
}

export default function Admin({
  onPublish,
  archive,
  usersEnabled,
  signOut,
  leaving,
}: {
  onPublish: () => void
  archive?: boolean
  usersEnabled?: boolean
  signOut: () => void
  leaving: boolean
}) {
  const [state, setState] = useState<State>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const location = useLocation()
  useEffect(() => {
    api
      .load()
      .then(setState)
      .catch((err) => setError(err.message))
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  async function action(operation: () => Promise<State>, notice: string) {
    if (busy) return false
    setBusy(true)
    setError('')
    setMessage('')
    try {
      setState(await operation())
      setMessage(notice)
      return true
    } catch (reason) {
      setError((reason instanceof Error && reason.message) || t.admin.shell.saveFailed)
      window.scrollTo(0, 0)
      return false
    } finally {
      setBusy(false)
    }
  }
  if (!state)
    return (
      <div className="admin">
        <p role={error ? 'alert' : 'status'}>{error || t.admin.shell.opening}</p>
      </div>
    )
  const props: Section = {
    state,
    busy,
    save: (tree, label) => action(() => api.save(tree, state.revision, label), t.common.saved),
  }
  const navigation = usersEnabled ? sections : sections.filter((section) => section.path !== 'gebruikers')
  const pending = state.publishedRevision !== state.revision
  return (
    <div className="admin">
      <div className="ad-top">
        <h1>
          {t.common.admin}{' '}
          <span className="ad-private">
            <LockKeyhole size={16} /> {t.common.private}
          </span>
        </h1>
        <Link
          className="btn"
          target="_blank"
          rel="noopener"
          to={'/beheer/handleiding/' + (help[location.pathname.split('/')[2]] ?? 'begin')}
        >
          <BookOpenCheck size={18} />
          {t.admin.shell.helpForScreen}
          <span className="sr-only"> {t.common.newTab}</span>
        </Link>
        <Link to="/beheer/publiceren" className="ad-status">
          {pending ? <Clock3 size={18} /> : <Check size={18} />}
          {pending ? t.admin.shell.notPublished : t.admin.shell.allOnline}
          <ChevronRight size={17} />
        </Link>
        <button className="btn" disabled={leaving} onClick={signOut}>
          <LogOut size={18} /> {t.admin.shell.signOut}
        </button>
      </div>
      <div className="ad-layout">
        <nav aria-label={t.common.admin} className="ad-nav">
          {navigation.map(({ path, label, icon: Icon }) => (
            <Fragment key={path}>
              {headings[path] && <strong className="menu-heading">{headings[path]}</strong>}
              <NavLink
                end={!path}
                to={path ? '/beheer/' + path : '/beheer'}
                onClick={() => {
                  setMessage('')
                  setError('')
                }}
              >
                <Icon size={20} />
                {label}
              </NavLink>
            </Fragment>
          ))}
        </nav>
        <div className="ad-main">
          {error && <p role="alert">{error}</p>}
          {message && (
            <p className="ad-note" role="status">
              <Check size={18} />
              <span>
                {message}{' '}
                {message === t.common.saved && !location.pathname.endsWith('/publiceren') && (
                  <Link to="/beheer/publiceren">{t.admin.shell.reviewAndPublish}</Link>
                )}
              </span>
            </p>
          )}
          {archive && ['/beheer', '/beheer/werkplaats'].includes(location.pathname) && (
            <div className="ad-note">
              <a
                className="btn primary"
                href="/api/werkplaats?archief=1"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.admin.shell.openArchive}
                <span className="sr-only"> {t.common.newTab}</span>
              </a>
            </div>
          )}
          <Routes>
            <Route path="handleiding/:id?" element={<Guide />} />
            <Route path="media" element={<MediaLibrary tree={state.draft} />} />
            <Route
              path="reservekopie"
              element={<Backup tree={state.draft} save={props.save} archive={!!archive} />}
            />
            <Route index element={<Dashboard {...props} />} />
            {(['people', 'sources', 'stories'] as const).map((kind) => (
              <Route
                key={kind}
                path={groups[kind].base.slice(8) + '/:id?'}
                element={<Records key={kind} {...props} kind={kind} />}
              />
            ))}
            <Route
              path="website"
              element={<Settings key={state.revision} tree={state.draft} busy={busy} save={props.save} />}
            />
            <Route
              path="inlezen"
              element={<Importer key={state.revision} tree={state.draft} busy={busy} save={props.save} />}
            />
            <Route
              path="werkplaats"
              element={
                <>
                  <h2>{t.admin.nav.workshop}</h2>
                  <p>{t.admin.workshop.intro}</p>
                  <p className="ad-note">
                    <LockKeyhole size={20} />
                    {t.admin.workshop.sandbox}
                  </p>
                  <div className="ad-tools">
                    <a
                      className="btn primary"
                      href="/api/werkplaats"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t.admin.workshop.open}
                      <span className="sr-only"> {t.common.newTab}</span>
                    </a>
                    <a className="btn" href="/api/werkplaats?download=1" download="Patroniem-werkplaats.html">
                      {t.admin.workshop.download}
                    </a>
                  </div>
                  <p>
                    {rich(t.admin.workshop.importInstead, {
                      link: <Link to="/beheer/inlezen">{t.admin.nav.importFile}</Link>,
                    })}
                  </p>
                </>
              }
            />
            {usersEnabled && <Route path="gebruikers" element={<UserManagement />} />}
            <Route path="meldingen" element={<Inbox people={state.draft.people} />} />
            <Route
              path="geschiedenis"
              element={
                <>
                  <h2>{t.admin.nav.versions}</h2>
                  <p>{t.admin.versions.intro}</p>
                  {state.history.map((item) => (
                    <div className="ad-paired" key={item.id}>
                      <span>
                        {item.label}
                        <small>
                          {t.admin.versions.line(
                            dateText(item.date),
                            item.id,
                            item.id === state.revision,
                            item.id === state.publishedRevision,
                          )}
                        </small>
                      </span>
                      {item.id !== state.revision && (
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() => {
                            if (
                              window.confirm(t.admin.versions.confirmRestore(item.id, dateText(item.date)))
                            ) {
                              void action(
                                () => api.restore(item.id, state.revision),
                                t.admin.versions.restored(item.id),
                              )
                            }
                          }}
                        >
                          {t.admin.versions.restore}
                        </button>
                      )}
                    </div>
                  ))}
                </>
              }
            />
            <Route
              path="publiceren"
              element={
                <Publication
                  key={state.revision}
                  {...props}
                  activate={async () => {
                    if (await action(() => api.publish(state.revision), t.admin.shell.published)) onPublish()
                  }}
                />
              }
            />
            <Route
              path="*"
              element={
                <>
                  <h2>{t.admin.shell.unknownScreen}</h2>
                  <Link className="btn" to="/beheer">
                    {t.admin.shell.backToOverview}
                  </Link>
                </>
              }
            />
          </Routes>
        </div>
      </div>
    </div>
  )
}
