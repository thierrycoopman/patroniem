import { Appearance } from './ui/Appearance'
import { lazy, Suspense, useEffect, useState } from 'react'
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
import { nl } from './nl'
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
      setError('Het beheer is nu niet bereikbaar. Probeer het over enkele minuten opnieuw.')
    }
  }
  useEffect(() => {
    void check()
  }, [])
  if (error) return <p role="alert">{error}</p>
  if (!session) return <p>{nl.waiting}</p>
  if (!session.authenticated)
    return (
      <section className="entry card">
        <Settings2 />
        <h1>Beheer van deze website</h1>
        {session.local ? (
          <>
            <p>
              Dit is een proefversie op uw eigen computer. U kunt vrij oefenen: personen aanpassen, een
              verhaal schrijven en publiceren. Niemand anders ziet wat u hier doet.
            </p>
            <button className="btn primary" onClick={() => check('POST')}>
              Lokaal beheer openen
            </button>
          </>
        ) : (
          <p>
            Dit deel is alleen voor de beheerders van de familiegeschiedenis. Bent u beheerder en lukt het
            aanmelden niet? Neem dan contact op met de persoon die de website heeft opgezet.
          </p>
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
  useEffect(() => {
    setMenu(false)
    if (!location.hash && navigation !== 'POP') window.scrollTo(0, 0)
    document.title = (tree?.site.title || 'Familiegeschiedenis') + ' · Patroniem'
  }, [pathname, tree?.site.title])
  const routes: Record<string, [string, string]> = {
    home: ['/', nl.home],
    branches: ['/takken', nl.branches],
    search: ['/zoeken', nl.search],
    statistics: ['/statistieken', nl.statistics],
    people: ['/familienamen', nl.people],
    places: ['/plaatsen', nl.places],
    collections: ['/collecties', nl.collections],
  }
  for (const page of tree?.site.pages || []) routes['page:' + page.id] = ['/pagina/' + page.id, page.title]
  const nav = tree?.site.navigation || ['home']
  return (
    <div data-theme={(!draft && theme) || tree?.site.theme || 'linde'} className="shell">
      <a className="skip" href="#inhoud">
        Naar de inhoud
      </a>
      {draft && (
        <div className="preview">
          Dit is een voorbeeld. Zo ziet de website eruit nadat u publiceert. ·{' '}
          <a href="/beheer/publiceren">Terug naar het beheer</a>
        </div>
      )}
      <header className="mast">
        <div className="wrap">
          <Link to="/" className="wordmark">
            <TreeDeciduous strokeWidth={1.6} size={36} />
            {tree?.site.brand || tree?.site.title || nl.home}
          </Link>
          <button className="burger btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? <X /> : <Menu />}Menu
          </button>
          <nav aria-label="Hoofdnavigatie" className={menu ? 'open' : ''}>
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
              {nl.admin}
            </NavLink>
          </nav>
          <Appearance onTheme={setTheme} />
        </div>
      </header>
      <main className="wrap" id="inhoud">
        <Suspense fallback={<p role="status">{nl.waiting}</p>}>
          {error ? (
            <section className="entry card">
              <p role="alert">{error}</p>
              <a href="/">{nl.back}</a>
            </section>
          ) : !tree ? (
            <p>{nl.waiting}</p>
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
          {tree?.site.title} · Gemaakt met Patroniem
        </span>
        <button onClick={() => window.print()}>
          <Printer size={16} /> {nl.print}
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
