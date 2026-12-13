import { useEffect, useMemo } from 'react'
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router'
import { ArrowLeft, Search as Lens } from 'lucide-react'
import type { Tree } from '../model'
import Family from '../family/Family'
import { indexTree } from '../family/graph'
import { IndexView, Search } from '../visitors'
import { readTree } from './bridge'
import type { Dataset } from './codec'

function Browse({ tree }: { tree: Tree }) {
  const graph = useMemo(() => indexTree(tree, 'private-workspace'), [tree])
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location])
  return (
    <section className="research">
      <div className="wk-actions">
        <button className="btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} />
          Terug
        </button>
        <Link to="/zoeken" className="btn">
          <Lens size={18} />
          Zoeken
        </Link>
        <Link to="/familienamen" className="btn">
          Familienamen
        </Link>
        <Link to="/plaatsen" className="btn">
          Plaatsen
        </Link>
      </div>
      <Routes>
        <Route path="/zoeken" element={<Search tree={tree} />} />
        {['/familienamen', '/familienaam/:name', '/plaatsen', '/plaats/:name'].map((path) => (
          <Route key={path} path={path} element={<IndexView tree={tree} />} />
        ))}
        {['/persoon/:id/*', '/stamboom/:id', '/verwantschap/:id', '/bron/:id'].map((path) => (
          <Route key={path} path={path} element={<Family tree={tree} workspace={graph} />} />
        ))}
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
          title: 'Privéonderzoek',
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
      return tree
    } catch {
      return null
    }
  }, [dataset])
  if (!result)
    return (
      <p role="alert">
        Dit bestand kunnen we niet als stamboom tonen. Kies Controleren om te zien wat er misloopt met de
        nummers en koppelingen.
      </p>
    )
  return (
    <MemoryRouter initialEntries={['/zoeken']}>
      <Browse tree={result} />
    </MemoryRouter>
  )
}
