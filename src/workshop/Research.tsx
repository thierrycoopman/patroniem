import { useEffect, useMemo, useState } from 'react'
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router'
import { ArrowLeft, Search as Lens } from 'lucide-react'
import type { Tree } from '../model'
import Family from '../family/Family'
import { indexTree } from '../family/graph'
import { formatWorkshopError, workshop } from '../locales/nl/workshop.ts'
import { IndexView, Search } from '../visitors/Directory'
import { readTree } from './bridge'
import { DeathReview } from './ui/DeathReview'
import type { Dataset } from './codec'

const copy = workshop.research

function useCanGoBack() {
  const { key } = useLocation()
  const action = useNavigationType()
  const [history, setHistory] = useState({ keys: [key], index: 0 })
  if (key !== history.keys[history.index]) {
    const known = history.keys.indexOf(key)
    const next =
      action === 'PUSH'
        ? { keys: [...history.keys.slice(0, history.index + 1), key], index: history.index + 1 }
        : action === 'REPLACE'
          ? {
              keys: history.keys.map((item, index) => (index === history.index ? key : item)),
              index: history.index,
            }
          : known >= 0
            ? { ...history, index: known }
            : { keys: [key], index: 0 }
    setHistory(next)
    return next.index > 0
  }
  return history.index > 0
}

function Browse({ tree, dataset }: { tree: Tree; dataset: Dataset }) {
  const graph = useMemo(() => indexTree(tree, 'private-workspace'), [tree])
  const navigate = useNavigate()
  const location = useLocation()
  // Keep the focused review field in view when changing filters on a narrow screen.
  const scrollKey = location.pathname === '/overlijden' ? location.pathname : location.key
  const canGoBack = useCanGoBack()
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0)
  }, [scrollKey, location.hash])
  return (
    <section className="research">
      <div className="wk-actions">
        <button type="button" className="btn" disabled={!canGoBack} onClick={() => navigate(-1)}>
          <ArrowLeft size={18} />
          {copy.previous}
        </button>
        <Link to="/zoeken" className="btn">
          <Lens size={18} />
          {copy.search}
        </Link>
        <Link to="/familienamen" className="btn">
          {copy.names}
        </Link>
        <Link to="/plaatsen" className="btn">
          {copy.places}
        </Link>
        <Link to="/overlijden" className="btn">
          {workshop.deathReview.title}
        </Link>
      </div>
      <Routes>
        <Route path="/overlijden" element={<DeathReview dataset={dataset} people={graph.people} />} />
        <Route path="/zoeken" element={<Search tree={tree} workspace={graph} embedded />} />
        {['/familienamen', '/familienaam/:name', '/plaatsen', '/plaats/:name'].map((path) => (
          <Route key={path} path={path} element={<IndexView tree={tree} workspace={graph} embedded />} />
        ))}
        {['/persoon/:id/*', '/stamboom/:id', '/verwantschap/:id', '/bron/:id'].map((path) => (
          <Route key={path} path={path} element={<Family tree={tree} workspace={graph} embedded />} />
        ))}
        <Route path="*" element={<p role="alert">{copy.missing}</p>} />
      </Routes>
    </section>
  )
}

export default function Research({ dataset }: { dataset: Dataset }) {
  const result = useMemo(() => {
    try {
      const data = readTree(dataset)
      const tree: Tree = {
        ...data,
        stories: [],
        site: {
          title: copy.title,
          version: 1,
          language: 'nl',
          theme: 'linde',
          navigation: [],
          home: [],
          collections: [],
          pages: [],
          charts: { initialGenerations: 3, showPortraits: false, mobile: 'list' },
        },
      }
      return { tree }
    } catch (reason) {
      return { error: formatWorkshopError(reason, copy.unavailable) }
    }
  }, [dataset])
  if (!result.tree) return <p role="alert">{result.error}</p>
  return (
    <MemoryRouter initialEntries={['/zoeken']}>
      <Browse tree={result.tree} dataset={dataset} />
    </MemoryRouter>
  )
}
