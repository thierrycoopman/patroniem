import { Appearance } from './ui/Appearance'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router'
import { BookOpenText, Menu, TreeDeciduous, Settings2, X, Printer } from 'lucide-react'
import '@fontsource-variable/source-serif-4/index.css'
import '@fontsource-variable/dm-sans/index.css'
import './styles.css'
import { getPublic, preview } from './adminApi'
import { t } from './locale/index.ts'
import { rich } from './locale/rich.tsx'
import { Home, Branches, Statistics, Search, IndexView, Reading, Missing } from './visitors'
import type { Tree } from './model'

const Family = lazy(() => import('./family/Family'))
const Admin = lazy(() => import('./admin/Admin'))

function Access({ onPublish }: { onPublish: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const [session, setSession] = useState<{ authenticated: boolean; local: boolean; archive?: boolean }>()
  const [error, setError] = useState('')
  async function check(method = 'GET') {
    try {
      const response = await fetch('/api/session', { method })
      if (!response.ok) throw Error()
      setSession(await response.json())
    } catch {
      setError(t.site.access.unavailable)
    }
  }
  useEffect(() => {
    void check()
  }, [])
  if (error) return <p role="alert">{error}</p>
  if (!session) return <p>{t.common.waiting}</p>
  if (!session.authenticated)
    return (
      <section className="entry card">
        <Settings2 />
        <h1>{t.site.access.title}</h1>
        {session.local ? (
          <>
            <p>{t.site.access.localIntro}</p>
            <button className="btn primary" onClick={() => check('POST')}>
              {t.site.access.openLocal}
            </button>
          </>
        ) : (
          <p>{t.site.access.adminsOnly}</p>
        )}
      </section>
    )
  return (
    <Admin
      onPublish={onPublish}
      archive={session.archive}
      leaving={leaving}
      signOut={async () => {
        setLeaving(true)
        for (const key of Object.keys(sessionStorage))
          if (key.startsWith('patroniem-draft-')) sessionStorage.removeItem(key)
        if (session.local) {
          await check('DELETE')
          location.assign('/')
        } else location.assign('/cdn-cgi/access/logout')
      }}
    />
  )
}

function App() {
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  const [tree, setTree] = useState<Tree>()
  const [error, setError] = useState('')
  const [menu, setMenu] = useState(false)
  const [theme, setTheme] = useState('')
  const [draft] = useState(() => new URLSearchParams(location.search).get('preview') === '1')
  const admin = pathname.startsWith('/beheer')
  function refresh() {
    ;(draft ? preview() : getPublic()).then(setTree).catch((err) => setError(err.message))
  }
  useEffect(() => {
    refresh()
  }, [admin])
  const main = useRef<HTMLElement>(null)
  const arrived = useRef(false)
  const [announcement, setAnnouncement] = useState('')
  useEffect(() => {
    setMenu(false)
    if (!location.hash && navigation !== 'POP') window.scrollTo(0, 0)
    // After the first page, start each new page at its content: a keyboard user continues from there and a
    // screen reader hears the page name instead of silence.
    if (arrived.current && !location.hash) main.current?.focus({ preventScroll: true })
  }, [pathname])
  useEffect(() => {
    const content = main.current
    if (!content) return
    const site = t.site.shell.documentTitle(tree?.site.title || t.site.shell.defaultTitle)
    let announced = false
    // Every page names itself in its heading; the tab title and the announcement follow that heading.
    const name = () => {
      const found = (admin && content.querySelector('h2')) || content.querySelector('h1')
      const heading =
        (pathname !== '/' && (found?.getAttribute('data-title') || found?.textContent?.trim())) || ''
      document.title = heading ? t.common.pageTitle(heading, site) : site
      if (announced || !tree || (pathname !== '/' && !heading)) return
      announced = true
      if (arrived.current) setAnnouncement(t.common.pageOpened(heading || site))
      arrived.current = true
    }
    const watcher = new MutationObserver(name)
    watcher.observe(content, {
      childList: true,
      subtree: true,
      characterData: true,
      attributeFilter: ['data-title'],
    })
    name()
    return () => watcher.disconnect()
  }, [pathname, tree?.site.title, admin])
  const routes: Record<string, [string, string]> = {
    home: ['/', t.common.home],
    branches: ['/takken', t.common.branches],
    search: ['/zoeken', t.common.search],
    statistics: ['/statistieken', t.common.statistics],
    people: ['/familienamen', t.common.people],
    places: ['/plaatsen', t.common.places],
    collections: ['/collecties', t.common.collections],
  }
  for (const page of tree?.site.pages || []) routes['page:' + page.id] = ['/pagina/' + page.id, page.title]
  const nav = tree?.site.navigation || ['home']
  return (
    <div data-theme={(!draft && theme) || tree?.site.theme || 'linde'} className="shell">
      <a className="skip" href="#inhoud">
        {t.site.shell.skipToContent}
      </a>
      {draft && (
        <div className="preview">
          {rich(t.site.shell.previewNotice, {
            link: <a href="/beheer/publiceren">{t.site.shell.previewBack}</a>,
          })}
        </div>
      )}
      <header
        className="mast"
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !menu) return
          setMenu(false)
          event.currentTarget.querySelector<HTMLElement>('.burger')?.focus()
        }}
      >
        <div className="wrap">
          <Link to="/" className="wordmark">
            <TreeDeciduous strokeWidth={1.6} size={36} />
            {tree?.site.brand || tree?.site.title || t.common.home}
          </Link>
          <button
            className="burger btn"
            aria-expanded={menu}
            aria-controls="hoofdmenu"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
            {t.site.shell.menu}
          </button>
          <nav id="hoofdmenu" aria-label={t.site.shell.mainNavigation} className={menu ? 'open' : ''}>
            {nav.map(
              (key) =>
                routes[key] && (
                  <NavLink end key={key} to={routes[key][0]}>
                    {routes[key][1]}
                  </NavLink>
                ),
            )}
            <NavLink className="tool" to="/beheer">
              <Settings2 size={18} />
              {t.common.admin}
            </NavLink>
          </nav>
          <Appearance onTheme={setTheme} />
        </div>
      </header>
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <main className="wrap" id="inhoud" tabIndex={-1} ref={main}>
        <Suspense fallback={<p role="status">{t.common.waiting}</p>}>
          {error ? (
            <section className="entry card">
              <p role="alert">{error}</p>
              <a href="/">{t.common.back}</a>
            </section>
          ) : !tree ? (
            <p>{t.common.waiting}</p>
          ) : (
            <Routes>
              <Route path="/" element={<Home tree={tree} />} />
              {['/werkplaats', '/werkplaats.html'].map((path) => (
                <Route key={path} path={path} element={<Navigate replace to="/beheer/werkplaats" />} />
              ))}
              <Route path="/beheer/*" element={<Access onPublish={refresh} />} />
              <Route path="/takken" element={<Branches tree={tree} />} />
              <Route path="/takken/:id" element={<Branches tree={tree} />} />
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
              <Route path="*" element={<Missing />} />
            </Routes>
          )}
        </Suspense>
      </main>
      <footer className="wrap">
        <span>
          <BookOpenText size={18} />
          {t.site.shell.madeWith(tree?.site.title || '')}
        </span>
        <button onClick={() => window.print()}>
          <Printer size={16} /> {t.common.print}
        </button>
      </footer>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
