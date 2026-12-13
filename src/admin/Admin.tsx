import { adminCopy as copy } from '../locales/nl/admin'
import * as t from '../locales/index.ts'
import { rich } from '../locales/rich.tsx'
import { Users as UserManagement } from './Users'
import { Guide } from './Guide'
import { MediaLibrary } from './Editorial'
import { Images, BookOpenCheck, Archive } from 'lucide-react'
import { Inbox } from '../Corrections'
import { Fragment, lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import {
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  Globe2,
  History,
  LayoutGrid,
  LockKeyhole,
  LogOut,
  Send,
  Shield,
  Upload,
  Users,
  Wrench,
} from 'lucide-react'
import * as api from '../adminApi'
import { nl } from '../nl'
import { adminText, conflictText, editorText, publicationText } from '../locales/nl/admin'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { ConfirmAction } from './ConfirmDialog'
import { Dashboard, History as HistoryPanel, Publication, type Section } from './AdministrationSections'
import { groups, Records } from './Records'
import { changedSections, useAdminState } from './useAdminState'
import './admin.css'

const Backup = lazy(() => import('./Backup').then((m) => ({ default: m.Backup })))

const Settings = lazy(() => import('./Settings').then((module) => ({ default: module.Settings })))
const Importer = lazy(() => import('./Importer').then((module) => ({ default: module.Importer })))

function EditorSection({ children, resetKey }: { children: ReactNode; resetKey: string | number }) {
  return (
    <ErrorBoundary resetKey={resetKey} fallback={<p role="alert">{editorText.editorUnavailable}</p>}>
      <Suspense fallback={<p role="status">{adminText.busy}</p>}>{children}</Suspense>
    </ErrorBoundary>
  )
}

function SectionChanges({ title, items }: { title: string; items: string[] }) {
  return (
    <section>
      <h3>{title}</h3>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p>{conflictText.none}</p>
      )}
    </section>
  )
}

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
  { path: '', label: copy.overview, icon: LayoutGrid },
  { path: 'handleiding', label: copy.guide, icon: BookOpenCheck },
  { path: 'personen', label: nl.persons, icon: Users },
  { path: 'inlezen', label: copy.importFile, icon: Upload },
  { path: 'werkplaats', label: 'GEDCOM-werkplaats', icon: Wrench },
  { path: 'verhalen', label: nl.stories, icon: BookOpen },
  { path: 'media', label: t.admin.nav.media, icon: Images },
  { path: 'bronnen', label: copy.sources, icon: FileText },
  { path: 'website', label: copy.website, icon: Globe2 },
  { path: 'gebruikers', label: t.users.title, icon: Users },
  { path: 'meldingen', label: copy.inbox, icon: Shield },
  { path: 'geschiedenis', label: t.admin.nav.versions, icon: History },
  { path: 'reservekopie', label: copy.backups, icon: Archive },
  { path: 'publiceren', label: copy.publish, icon: Send },
]
const headings: Record<string, string> = {
  personen: nl.tree,
  verhalen: copy.content,
  website: copy.websiteAndAdmin,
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
  const {
    state,
    generation,
    busy,
    message,
    error,
    latest,
    attempted,
    clearFeedback,
    action,
    acceptLatest,
    inspectLatest,
  } = useAdminState()
  const location = useLocation()
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0)
  }, [location.pathname, location.hash])
  if (!state)
    return (
      <div className="admin">
        {error ? (
          <div role="alert">
            <p>{error.message}</p>
            {error.code === 'session-expired' ? (
              <a className="btn" href="/beheer" target="_blank" rel="noopener">
                {adminText.signIn}
                <span className="sr-only"> {t.common.newTab}</span>
              </a>
            ) : null}
            <button type="button" className="btn" disabled={busy} onClick={() => void inspectLatest()}>
              {adminText.retry}
            </button>
          </div>
        ) : (
          <p role="status">{adminText.loading}</p>
        )}
      </div>
    )
  const props: Section = {
    state,
    busy,
    save: (tree, label) => action(() => api.save(tree, state.revision, label), adminText.savedDraft, tree),
  }
  const pending = state.publishedRevision !== state.revision
  const administrator = state.role === 'admin'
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
        <nav aria-label={nl.admin} className="ad-nav">
          {sections
            .filter(
              ({ path }) =>
                (administrator || !['reservekopie', 'meldingen'].includes(path)) &&
                (path !== 'gebruikers' || (administrator && usersEnabled)),
            )
            .map(({ path, label, icon: Icon }) => (
              <Fragment key={path}>
                {headings[path] && <strong className="menu-heading">{headings[path]}</strong>}
                <NavLink end={!path} to={path ? '/beheer/' + path : '/beheer'} onClick={clearFeedback}>
                  <Icon size={20} />
                  {label}
                </NavLink>
              </Fragment>
            ))}
        </nav>
        <div className="ad-main">
          {error && (
            <div role="alert">
              <p>{error.message}</p>
              {error.code === 'session-expired' && (
                <a className="btn" href="/beheer" target="_blank" rel="noopener">
                  {adminText.signIn}
                  <span className="sr-only"> {t.common.newTab}</span>
                </a>
              )}
              {error.code === 'conflict' && (
                <div>
                  {!latest ? (
                    <button
                      className="btn"
                      type="button"
                      disabled={busy}
                      onClick={() => void inspectLatest()}
                    >
                      {conflictText.inspect}
                    </button>
                  ) : (
                    <>
                      <div className="ad-grid">
                        {attempted && (
                          <SectionChanges
                            title={conflictText.own}
                            items={changedSections(state.draft, attempted)}
                          />
                        )}
                        <SectionChanges
                          title={conflictText.latest}
                          items={changedSections(state.draft, latest.draft)}
                        />
                      </div>
                      <ConfirmAction
                        title={conflictText.reloadTitle}
                        description={conflictText.reloadDescription}
                        confirmLabel={adminText.reloadLatest}
                        onConfirm={acceptLatest}
                      >
                        {adminText.reloadLatest}
                      </ConfirmAction>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          {message && (
            <p className="ad-note" role="status">
              <Check size={18} />
              <span>
                {message}{' '}
                {message === adminText.savedDraft && !location.pathname.endsWith('/publiceren') && (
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
              element={
                administrator ? (
                  <EditorSection resetKey={generation}>
                    <Backup
                      key={generation}
                      tree={state.draft}
                      save={(tree, label) =>
                        action(
                          () => api.importBackup(tree, state.revision, label),
                          adminText.savedDraft,
                          tree,
                        )
                      }
                      archive={!!archive}
                    />
                  </EditorSection>
                ) : (
                  <p role="alert">{nl.missing}</p>
                )
              }
            />
            <Route index element={<Dashboard {...props} />} />
            {(['people', 'sources', 'stories'] as const).map((kind) => (
              <Route
                key={kind}
                path={groups[kind].base.slice(8) + '/:id?'}
                element={<Records key={kind + generation} {...props} kind={kind} />}
              />
            ))}
            <Route
              path="website"
              element={
                <EditorSection resetKey={generation}>
                  <Settings key={generation} tree={state.draft} busy={busy} save={props.save} />
                </EditorSection>
              }
            />
            <Route
              path="inlezen"
              element={
                <EditorSection resetKey={generation}>
                  <Importer key={generation} tree={state.draft} busy={busy} save={props.save} />
                </EditorSection>
              }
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
            {administrator && usersEnabled && <Route path="gebruikers" element={<UserManagement />} />}
            <Route
              path="meldingen"
              element={
                administrator ? <Inbox people={state.draft.people} /> : <p role="alert">{nl.missing}</p>
              }
            />
            <Route
              path="geschiedenis"
              element={
                <HistoryPanel
                  state={state}
                  busy={busy}
                  restore={(id) =>
                    void action(() => api.restore(id, state.revision), publicationText.restored)
                  }
                />
              }
            />
            <Route
              path="publiceren"
              element={
                <Publication
                  key={state.revision}
                  {...props}
                  activate={async () => {
                    if (await action(() => api.publish(state.revision), copy.siteUpdated)) onPublish()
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
