import { Login, logout, type Session } from './Login'
import { Appearance } from './ui/Appearance'
import { clearSavedDrafts } from './ui/drafts'
import { pageUrl } from './ui/familyPaths'
import { withPreview } from './ui/preview'
import { readThemePreference } from './ui/preferences'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { usePageTitle } from './ui/PageTitle'
import { lazy, StrictMode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigationType,
  useSearchParams,
} from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { BookOpenText, Menu, TreeDeciduous, Settings2, X, LogOut, Search as Lens } from 'lucide-react'
import './ui/fonts.css'
import './styles.css'
import { getPublic, preview } from './adminApi'
import * as t from './locales/index.ts'
import { rich } from './locales/rich.tsx'
import { Home, Branches, Statistics, Search, IndexView, Reading, Missing } from './visitors'
import type { Tree } from './model'

const Family = lazy(() => import('./family/Family'))
import { MastContext } from './ui/mastContext'
const Admin = lazy(() => import('./admin/Admin'))

function Access({
  initialSession,
  onSessionChange,
  onPublish,
}: {
  initialSession: Session | null | undefined
  onSessionChange: (session: Session) => void
  onPublish: () => void
}) {
  const [session, setSession] = useState<Session | undefined>(initialSession ?? undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const action = useRef(false)

  const check = useCallback(
    async (method: 'GET' | 'POST' | 'DELETE' = 'GET') => {
      pending.current?.abort()
      const controller = new AbortController()
      pending.current = controller
      try {
        const response = await fetch('/api/session', { method, signal: controller.signal })
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
          throw new Error(t.site.access.unavailable)
        }
        const result = (await response.json()) as Session
        if (controller.signal.aborted) return false
        setError('')
        setSession(result)
        onSessionChange(result)
        return true
      } catch {
        if (!controller.signal.aborted) setError(t.site.access.unavailable)
        return false
      } finally {
        if (pending.current === controller) pending.current = null
      }
    },
    [onSessionChange],
  )

  useEffect(() => {
    if (initialSession !== undefined && initialSession !== null) return
    const start = new AbortController()
    queueMicrotask(() => {
      if (!start.signal.aborted) void check()
    })
    return () => {
      start.abort()
      pending.current?.abort()
    }
  }, [check, initialSession])

  async function changeSession(method: 'POST' | 'DELETE') {
    if (action.current) return
    action.current = true
    setBusy(true)
    setError('')
    try {
      if ((await check(method)) && method === 'DELETE') window.location.assign('/')
    } finally {
      action.current = false
      setBusy(false)
    }
  }

  function signOut() {
    if (session?.magic) {
      if (action.current) return
      action.current = true
      setBusy(true)
      void logout().catch(() => {
        setError(t.login.error)
        action.current = false
        setBusy(false)
      })
      return
    }
    clearSavedDrafts()
    if (session?.local) void changeSession('DELETE')
    else window.location.assign('/cdn-cgi/access/logout')
  }

  if (!session) {
    return error ? (
      <section className="entry card">
        <p role="alert">{error}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError('')
            void check()
          }}
        >
          {t.site.shell.retry}
        </button>
      </section>
    ) : (
      <p role="status">{t.common.waiting}</p>
    )
  }

  if (session.magic && session.role !== 'admin') {
    return session.authenticated ? <p role="alert">{t.login.denied}</p> : <Login token={null} embedded />
  }
  if (!session.authenticated) {
    return (
      <section className="entry card">
        <Settings2 />
        <h1>{t.site.access.title}</h1>
        {session.local ? (
          <>
            <p>{t.site.access.localIntro}</p>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void changeSession('POST')}
            >
              {t.site.access.openLocal}
            </button>
          </>
        ) : (
          <p>{t.site.access.adminsOnly}</p>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    )
  }
  return (
    <>
      <Admin
        onPublish={onPublish}
        archive={session.archive}
        usersEnabled={session.magic}
        signOut={signOut}
        leaving={busy}
      />
      {error && <p role="alert">{error}</p>}
    </>
  )
}

type LoadResult = { key: string; tree: Tree } | { key: string; error: string }

const loginToken =
  window.location.pathname === '/aanmelden'
    ? new URLSearchParams(window.location.hash.slice(1)).get('token')
    : null
if (loginToken) window.history.replaceState(window.history.state, '', '/aanmelden')

function Entry() {
  const { pathname } = useLocation()
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    if (loginToken) return
    const controller = new AbortController()
    void fetch('/api/session', { signal: controller.signal })
      .then(async (response) =>
        response.ok && response.headers.get('content-type')?.includes('application/json')
          ? ((await response.json()) as Session)
          : null,
      )
      .then((result) => {
        if (!controller.signal.aborted) setSession(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setSession(null)
      })
    return () => controller.abort()
  }, [])
  if (loginToken) return <Login token={loginToken} />
  if (session?.magic && !session.authenticated && (session.inviteOnly || pathname === '/aanmelden'))
    return <Login token={null} />
  if (session?.magic && session.authenticated && pathname === '/aanmelden') return <Navigate to="/" replace />
  return <App session={session} onSessionChange={setSession} />
}

function App({
  session,
  onSessionChange,
}: {
  session: Session | null | undefined
  onSessionChange: (session: Session) => void
}) {
  const { pathname, search, hash } = useLocation()
  const navigation = useNavigationType()
  const [params] = useSearchParams()
  const admin = pathname === '/beheer' || pathname.startsWith('/beheer/')
  const workshop = pathname === '/werkplaats' || pathname === '/werkplaats.html'
  const draft = !admin && params.get('preview') === '1'
  const route = pathname + search
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<LoadResult>()
  const [menuRoute, setMenuRoute] = useState('')
  const [theme, setTheme] = useState(readThemePreference)
  const menuButton = useRef<HTMLButtonElement>(null)
  const [lead, setLead] = useState<HTMLElement | null>(null)
  const [trail, setTrail] = useState<HTMLElement | null>(null)
  const mastSlots = useMemo(() => ({ lead, trail }), [lead, trail])
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)
  const [announcement, setAnnouncement] = useState('')
  const [logoutError, setLogoutError] = useState(false)
  const loadKey = (draft ? 'preview-' : 'live-') + attempt
  const current = result?.key === loadKey ? result : undefined
  const tree = current && 'tree' in current ? current.tree : undefined
  const error = current && 'error' in current ? current.error : undefined
  const open = menuRoute === route
  const effectiveTheme = (!draft && theme) || tree?.site.theme || 'linde'
  const siteTitle = tree?.site.title || t.site.shell.defaultTitle

  const ready = session !== undefined
  const refresh = useCallback(() => setAttempt((value) => value + 1), [])
  useEffect(() => {
    if (!ready || admin || workshop) return
    const controller = new AbortController()
    const read = draft ? preview : getPublic
    read(controller.signal)
      .then((tree) => {
        if (!controller.signal.aborted) setResult({ key: loadKey, tree })
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult({ key: loadKey, error: draft ? t.site.shell.previewError : t.site.shell.loadError })
      })
    return () => controller.abort()
  }, [admin, draft, loadKey, ready, workshop])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = effectiveTheme
    root.lang = tree?.site.language || 'nl'
    const color = window.getComputedStyle(root).getPropertyValue('--brand').trim()
    if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  }, [effectiveTheme, tree?.site.language])
  usePageTitle(undefined, siteTitle, !admin && !tree)

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    if (hash) return
    main.current?.focus({ preventScroll: true })
    if (navigation !== 'POP') window.scrollTo(0, 0)
  }, [hash, navigation, pathname])

  useEffect(() => {
    const content = main.current
    if (!content) return
    let announced = false
    const reveal = () => {
      const heading = content.querySelector(admin ? 'h2' : 'h1')
      const title = heading?.textContent?.trim()
      if (admin) document.title = [title, t.common.admin, siteTitle].filter(Boolean).join(' · ')
      if (!announced && title && document.activeElement === content) {
        announced = true
        setAnnouncement(t.common.pageOpened(title))
        if (!admin) observer.disconnect()
      }
    }
    const observer = new MutationObserver(reveal)
    observer.observe(content, { childList: true, subtree: true, characterData: true })
    reveal()
    return () => observer.disconnect()
  }, [admin, pathname, siteTitle])

  useEffect(() => {
    if (!open) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        setMenuRoute('')
        menuButton.current?.focus()
      }
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [open])

  const routes: Record<string, [string, string]> = {
    home: ['/', t.common.home],
    branches: ['/takken', t.common.branches],
    search: ['/zoeken', t.common.search],
    statistics: ['/statistieken', t.common.statistics],
    people: ['/familienamen', t.common.people],
    places: ['/plaatsen', t.common.places],
    collections: ['/collecties', t.common.collections],
  }
  for (const page of tree?.site.pages || [])
    routes['page:' + page.id] = [pageUrl(page.id), page.title]
  const nav = tree?.site.navigation || ['home']
  function publicView() {
    if (error) {
      return (
        <section className="entry card">
          <h1>{t.site.shell.defaultTitle}</h1>
          <p role="alert">{error}</p>
          <button type="button" className="btn" onClick={refresh}>
            {t.site.shell.retry}
          </button>
        </section>
      )
    }
    if (!tree) return <p role="status">{t.common.waiting}</p>
    return (
      <Routes>
        <Route path="/" element={<Home tree={tree} />} />
        <Route path="/takken/:id?" element={<Branches tree={tree} />} />
        <Route path="/statistieken" element={<Statistics tree={tree} />} />
        <Route path="/zoeken" element={<Search tree={tree} />} />
        {['/familienamen', '/plaatsen', '/plaats/:name', '/familienaam/:name'].map((path) => (
          <Route key={path} path={path} element={<IndexView tree={tree} />} />
        ))}
        {['/persoon/:id/*', '/stamboom/:id', '/verwantschap/:id', '/bron/:id'].map((path) => (
          <Route key={path} path={path} element={<Family tree={tree} />} />
        ))}
        {['/collecties', '/collectie/:id', '/pagina/:id', '/verhaal/:id'].map((path) => (
          <Route key={path} path={path} element={<Reading tree={tree} />} />
        ))}
        <Route path="*" element={<Missing site={tree.site.title} />} />
      </Routes>
    )
  }

  return (
    <div className="shell">
      <a className="skip" href="#inhoud" onClick={() => main.current?.focus({ preventScroll: true })}>
        {t.site.shell.skipToContent}
      </a>
      {draft && (
        <div className="preview">
          {rich(t.site.shell.previewNotice, {
            link: <a href="/beheer/publiceren">{t.site.shell.previewBack}</a>,
          })}
        </div>
      )}
      <header className="mast">
        <div className="wrap">
          {admin ? (
            <>
              <div className="mast-slot" ref={setLead} />
              <Link to="/" className="wordmark">
                <TreeDeciduous strokeWidth={1.6} size={30} />
                {t.site.shell.defaultTitle}
              </Link>
            </>
          ) : (
            <>
              <Link to={withPreview('/', draft)} className="wordmark">
                <TreeDeciduous strokeWidth={1.6} size={30} />
                {tree?.site.brand || tree?.site.title || t.site.shell.defaultTitle}
              </Link>
              <nav id="hoofdnavigatie" aria-label={t.site.shell.mainNavigation} className={open ? 'open' : ''}>
                {nav.map(
                  (key) =>
                    routes[key] && (
                      <NavLink
                        end={routes[key][0] === '/'}
                        key={key}
                        to={withPreview(routes[key][0], draft)}
                        onClick={() => setMenuRoute('')}
                      >
                        {routes[key][1]}
                      </NavLink>
                    ),
                )}
                {!nav.includes('search') && (
                  <NavLink className="only-menu" to={withPreview('/zoeken', draft)} onClick={() => setMenuRoute('')}>
                    {t.common.findPeople}
                  </NavLink>
                )}
                {session?.magic && !admin && !session.authenticated && (
                  <NavLink to="/aanmelden">{t.login.title}</NavLink>
                )}
              </nav>
            </>
          )}
          <div className="mast-tools">
            {!admin && !nav.includes('search') && (
              <Link
                className="mast-tool mast-search"
                to={withPreview('/zoeken', draft)}
                aria-label={t.common.findPeople}
              >
                <Lens size={20} />
                <span>{t.common.search}</span>
              </Link>
            )}
            <Appearance theme={theme} onTheme={setTheme} preview={draft} />
            {session?.magic && !admin && session.authenticated && (
              <button
                type="button"
                className="mast-tool"
                onClick={() => void logout().catch(() => setLogoutError(true))}
              >
                <LogOut size={18} /> {t.login.logout}
              </button>
            )}
            {!admin && (
              <button
                type="button"
                className="burger btn"
                ref={menuButton}
                aria-expanded={open}
                aria-controls="hoofdnavigatie"
                onClick={() => setMenuRoute(open ? '' : route)}
              >
                {open ? <X size={20} /> : <Menu size={20} />}
                {t.site.shell.menu}
              </button>
            )}
          </div>
          {admin && <div className="mast-slot" ref={setTrail} />}
        </div>
      </header>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      {logoutError && (
        <div role="alert" className="wrap">
          <p>{t.login.error}</p>
          <button type="button" className="btn" onClick={() => setLogoutError(false)}>
            {t.site.appearance.close}
          </button>
        </div>
      )}
      <main className="wrap" id="inhoud" ref={main} tabIndex={-1}>
        <ErrorBoundary resetKey={route + ':' + attempt}>
          <Suspense fallback={<p role="status">{t.common.waiting}</p>}>
            {!ready ? (
              <p role="status">{t.common.waiting}</p>
            ) : admin ? (
              <MastContext value={mastSlots}>
                <Routes>
                  <Route
                    path="/beheer/*"
                    element={
                      <Access initialSession={session} onSessionChange={onSessionChange} onPublish={refresh} />
                    }
                  />
                </Routes>
              </MastContext>
            ) : workshop ? (
              <Navigate replace to="/beheer/werkplaats" />
            ) : (
              publicView()
            )}
          </Suspense>
        </ErrorBoundary>
      </main>
      <footer className="wrap">
        <div className="foot">
          <span>
            <BookOpenText size={18} />
            {tree?.site.title ? t.site.shell.madeWith(tree.site.title) : t.site.shell.madeWithPatroniem}
          </span>
          <nav aria-label={t.site.shell.footerNavigation}>
            {!admin && tree && !nav.includes('statistics') && (
              <Link to={withPreview('/statistieken', draft)}>{t.common.statistics}</Link>
            )}
            {!admin && (!session?.magic || session.role === 'admin') && (
              <Link to="/beheer">
                <Settings2 size={17} />
                {t.common.admin}
              </Link>
            )}
          </nav>
        </div>
      </footer>
    </div>
  )
}

const router = createBrowserRouter([{ path: '*', element: <Entry /> }])
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
