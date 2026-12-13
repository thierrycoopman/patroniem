import { Appearance } from './ui/Appearance'
import { readThemePreference } from './ui/preferences'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { usePageTitle } from './ui/PageTitle'
import { lazy, StrictMode, Suspense, useCallback, useEffect, useRef, useState } from 'react'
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
import { BookOpenText, Menu, TreeDeciduous, Settings2, X, LogOut, Printer } from 'lucide-react'
import './ui/fonts.css'
import './styles.css'
import { getPublic, preview } from './adminApi'
import { nl } from './nl'
import { visitor } from './locales/nl/visitor'
import { Home, Branches, Statistics, Search, IndexView, Reading, Missing } from './visitors'
import type { Tree } from './model'

const Family = lazy(() => import('./family/Family'))
const Admin = lazy(() => import('./admin/Admin'))

type Session = { authenticated: boolean; local: boolean; archive?: boolean }

function Access({ onPublish }: { onPublish: () => void }) {
  const [session, setSession] = useState<Session>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const action = useRef(false)

  const check = useCallback(async (method: 'GET' | 'POST' | 'DELETE' = 'GET') => {
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    try {
      const response = await fetch('/api/session', { method, signal: controller.signal })
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
        throw new Error(visitor.adminError)
      }
      const result = (await response.json()) as Session
      if (controller.signal.aborted) return false
      setError('')
      setSession(result)
      return true
    } catch {
      if (!controller.signal.aborted) setError(visitor.adminError)
      return false
    } finally {
      if (pending.current === controller) pending.current = null
    }
  }, [])

  useEffect(() => {
    const start = new AbortController()
    queueMicrotask(() => {
      if (!start.signal.aborted) void check()
    })
    return () => {
      start.abort()
      pending.current?.abort()
    }
  }, [check])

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
    try {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('patroniem-draft-')) sessionStorage.removeItem(key)
      }
    } catch {
      // Signing out also works when storage is disabled.
    }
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
          {visitor.retry}
        </button>
      </section>
    ) : (
      <p role="status">{nl.waiting}</p>
    )
  }

  if (!session.authenticated) {
    return (
      <section className="entry card">
        <Settings2 />
        <h1>{visitor.privateAdmin}</h1>
        {session.local ? (
          <>
            <p>{visitor.localAdminInfo}</p>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void changeSession('POST')}
            >
              {visitor.localAdminOpen}
            </button>
          </>
        ) : (
          <p>{visitor.signIn}</p>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    )
  }
  return (
    <>
      <Admin onPublish={onPublish} archive={session.archive} />
      {error && <p role="alert">{error}</p>}
      <button type="button" className="btn" disabled={busy} onClick={signOut}>
        <LogOut size={18} /> {visitor.signOut}
      </button>
    </>
  )
}

type LoadResult = { key: string; tree: Tree } | { key: string; error: string }

function App() {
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
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)
  const loadKey = (draft ? 'preview-' : 'live-') + attempt
  const current = result?.key === loadKey ? result : undefined
  const tree = current && 'tree' in current ? current.tree : undefined
  const error = current && 'error' in current ? current.error : undefined
  const open = menuRoute === route
  const effectiveTheme = (!draft && theme) || tree?.site.theme || 'linde'
  const siteTitle = tree?.site.title || visitor.familyHistory

  const refresh = useCallback(() => setAttempt((value) => value + 1), [])
  useEffect(() => {
    if (admin || workshop) return
    const controller = new AbortController()
    const read = draft ? preview : getPublic
    read(controller.signal)
      .then((tree) => {
        if (!controller.signal.aborted) setResult({ key: loadKey, tree })
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult({ key: loadKey, error: draft ? visitor.previewError : visitor.loadError })
      })
    return () => controller.abort()
  }, [admin, draft, loadKey, workshop])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = effectiveTheme
    root.lang = tree?.site.language || 'nl'
    const color = window.getComputedStyle(root).getPropertyValue('--green').trim()
    if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  }, [effectiveTheme, tree?.site.language])
  usePageTitle(admin ? nl.admin : undefined, siteTitle, admin || !tree)

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    if (hash) return
    main.current?.focus({ preventScroll: true })
    if (navigation !== 'POP') window.scrollTo(0, 0)
  }, [hash, navigation, pathname])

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
    home: ['/', nl.home],
    branches: ['/takken', nl.branches],
    search: ['/zoeken', nl.search],
    statistics: ['/statistieken', nl.statistics],
    people: ['/familienamen', nl.people],
    places: ['/plaatsen', nl.places],
    collections: ['/collecties', nl.collections],
  }
  for (const page of tree?.site.pages || [])
    routes['page:' + page.id] = ['/pagina/' + encodeURIComponent(page.id), page.title]
  const nav = tree?.site.navigation || ['home']
  function publicView() {
    if (error) {
      return (
        <section className="entry card">
          <h1>{visitor.familyHistory}</h1>
          <p role="alert">{error}</p>
          <button type="button" className="btn" onClick={refresh}>
            {visitor.retry}
          </button>
        </section>
      )
    }
    if (!tree) return <p role="status">{nl.waiting}</p>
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
        {visitor.skip}
      </a>
      {draft && (
        <div className="preview">
          {visitor.preview} · <Link to="/beheer">{visitor.backToAdmin}</Link>
        </div>
      )}
      <header className="mast">
        <div className="wrap">
          <Link to="/" className="wordmark">
            <TreeDeciduous strokeWidth={1.6} size={36} />
            {tree?.site.brand || tree?.site.title || nl.home}
          </Link>
          <button
            type="button"
            className="burger btn"
            ref={menuButton}
            aria-expanded={open}
            aria-controls="hoofdnavigatie"
            onClick={() => setMenuRoute(open ? '' : route)}
          >
            {open ? <X /> : <Menu />}
            {visitor.menu}
          </button>
          <nav id="hoofdnavigatie" aria-label={visitor.mainNavigation} className={open ? 'open' : ''}>
            {nav.map(
              (key) =>
                routes[key] && (
                  <NavLink
                    end={routes[key][0] === '/'}
                    key={key}
                    to={routes[key][0]}
                    onClick={() => setMenuRoute('')}
                  >
                    {routes[key][1]}
                  </NavLink>
                ),
            )}
            <NavLink className="tool" to="/beheer" onClick={() => setMenuRoute('')}>
              <Settings2 size={18} />
              {nl.admin}
            </NavLink>
          </nav>
          <Appearance theme={theme} onTheme={setTheme} />
        </div>
      </header>
      <main className="wrap" id="inhoud" ref={main} tabIndex={-1}>
        <ErrorBoundary resetKey={route + ':' + attempt}>
          <Suspense fallback={<p role="status">{nl.waiting}</p>}>
            {admin ? (
              <Routes>
                <Route path="/beheer/*" element={<Access onPublish={refresh} />} />
              </Routes>
            ) : workshop ? (
              <Navigate replace to="/beheer/werkplaats" />
            ) : (
              publicView()
            )}
          </Suspense>
        </ErrorBoundary>
      </main>
      <footer className="wrap">
        <span>
          <BookOpenText size={18} />
          {[tree?.site.title, visitor.credit].filter(Boolean).join(' · ')}
        </span>
        <button type="button" onClick={() => window.print()}>
          <Printer size={16} /> {visitor.print}
        </button>
      </footer>
    </div>
  )
}

const router = createBrowserRouter([{ path: '*', element: <App /> }])
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
