import { useState } from 'react'
import { Link, useNavigate, useLocation, useParams, useSearchParams } from 'react-router'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  FileText,
  GitFork,
  MapPin,
  Search as Lens,
  SlidersHorizontal,
  Users,
  UserRound,
} from 'lucide-react'
import { nl } from './nl'
import { fullName, lifespan, searchText, year } from './family/graph'
import type { Tree, Person } from './model'

type Props = { tree: Tree }
const profile = (p: Person) => '/persoon/' + encodeURIComponent(p.id)
const related = (people: Person[], ids: string[]) =>
  people
    .filter((p) => ids.includes(p.id))
    .map(fullName)
    .join(', ')
function Portrait({ person: p }: { person: Person }) {
  return p.photo ? (
    <img alt="" className="portrait" src={p.photo} />
  ) : (
    <span className="portrait">
      <UserRound />
    </span>
  )
}
export function Missing() {
  return (
    <div className="entry">
      <h1>{nl.missing}</h1>
      <Link to="/">{nl.back}</Link>
    </div>
  )
}

function SearchForm({ advanced = false }: { advanced?: boolean }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  return (
    <form
      action="/zoeken"
      onSubmit={(e) => {
        e.preventDefault()
        const fields = new URLSearchParams()
        new FormData(e.currentTarget).forEach((value, key) => {
          if (typeof value === 'string' && value.trim()) fields.set(key, value)
        })
        navigate('/zoeken?' + fields.toString())
      }}
      className="finder"
      key={params.toString()}
    >
      <div className="query">
        <Lens size={21} />
        <input
          aria-label="Naam of familienaam"
          name="q"
          defaultValue={params.get('q') || ''}
          placeholder={nl.placeholder}
        />
        <button className="btn primary">{nl.search}</button>
      </div>
      {advanced ? (
        <div className="criteria">
          <label>
            Plaats
            <input name="plaats" defaultValue={params.get('plaats') || ''} />
          </label>
          <label>
            Geboren rond (± 5 jaar)
            <input name="jaar" type="number" defaultValue={params.get('jaar') || ''} />
          </label>
          <label>
            Partner of ouder
            <input name="familie" defaultValue={params.get('familie') || ''} />
          </label>
        </div>
      ) : (
        <Link to="/zoeken">
          <SlidersHorizontal size={16} />
          {nl.more}
        </Link>
      )}
    </form>
  )
}

export function Home({ tree }: { tree: Tree }) {
  const { people, site, sources, stories } = tree
  const story = stories.find((s) => s.image)
  const root = people[0]
  const shortcuts = [
    { label: nl.persons, to: '/zoeken', icon: Users, value: people.length },
    { label: nl.people, to: '/familienamen', icon: BookOpen, value: new Set(people.map((p) => p.last)).size },
    { label: nl.places, to: '/plaatsen', icon: MapPin, value: places(people).length },
    { label: 'Bronnen', to: '/collecties', icon: FileText, value: sources.length },
  ]
  return (
    <>
      <section className={'welcome' + (!story ? ' plain' : '')}>
        <div className="intro">
          <p className="eyebrow">{site.title}</p>
          <h1>{site.home.find((block) => block.type === 'search')?.heading || 'Wie zoekt u?'}</h1>
          <SearchForm />
        </div>
        {story && (
          <Link className="hero-photo" to={'/verhaal/' + story.id}>
            <img src={story.image} alt="" />
            <span>
              {story.title}
              <ArrowUpRight size={20} />
            </span>
          </Link>
        )}
      </section>
      <div className="shortcuts">
        {shortcuts.map(({ label, to, icon: Icon, value }) => (
          <Link key={to} to={to}>
            <Icon strokeWidth={1.5} />
            <div>
              <strong>{value.toLocaleString('nl-BE')}</strong> {label}
            </div>
            <ChevronRight size={17} />
          </Link>
        ))}
      </div>
      {root && (
        <section className="shelf">
          <div className="section-title">
            <h2>{nl.portrait}</h2>
            <Link to="/zoeken">
              {nl.all}
              <ArrowRight size={17} />
            </Link>
          </div>
          <div className="portraits">
            {people.slice(0, 4).map((p) => (
              <Link key={p.id} to={profile(p)}>
                <Portrait person={p} />
                <div>
                  <strong>{fullName(p)}</strong>
                  <small>{lifespan(p)}</small>
                </div>
              </Link>
            ))}
          </div>
          <Link className="btn" to={'/stamboom/' + encodeURIComponent(root.id)}>
            <GitFork size={19} />
            Bekijk de stamboom
          </Link>
        </section>
      )}
      {site.home.map(
        (block) =>
          block.collection && <Collection key={block.collection} tree={tree} id={block.collection} />,
      )}
    </>
  )
}

function Results({ people, tree }: Props & { people: Person[] }) {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('pagina')) || 1)
  const [picked, setPicked] = useState<string[]>([])
  const chosen = tree.people.filter((p) => picked.includes(p.id))
  function go(to: number) {
    params.set('pagina', String(to))
    setParams(params)
    window.scrollTo(0, 0)
  }
  if (!people.length)
    return (
      <p>
        Geen personen gevonden. <Link to="/zoeken">Wis alle filters</Link>
      </p>
    )
  return (
    <>
      <div className="section-title">
        <h2>
          {people.length} {people.length === 1 ? 'persoon' : 'personen'}
        </h2>
        <small>Vergelijk twee personen</small>
      </div>
      {chosen.length > 0 && (
        <div className="comparison">
          {chosen.map((p) => (
            <div key={p.id} className="card">
              <Link to={profile(p)}>{fullName(p)}</Link>
              <p>
                {p.birth} · {p.birthPlace}
              </p>
              <p>
                {p.death} · {p.deathPlace}
              </p>
              <p>Ouders: {related(tree.people, p.parents) || 'onbekend'}</p>
              <p>Partner: {related(tree.people, p.partners) || 'onbekend'}</p>
              <button className="btn" onClick={() => setPicked(picked.filter((id) => id !== p.id))}>
                Verwijderen
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="resultlist">
        {people.slice((page - 1) * 25, page * 25).map((p) => (
          <div key={p.id}>
            <Link to={profile(p)}>
              <Portrait person={p} />
              <div>
                <strong>{fullName(p)}</strong>
                <small>{lifespan(p)}</small>
              </div>
              <span>{p.birthPlace}</span>
              <span>
                {p.partners.length ? 'Partner van ' + related(tree.people, p.partners) : p.occupation}
              </span>
            </Link>
            <input
              type="checkbox"
              aria-label={'Vergelijk ' + fullName(p)}
              checked={picked.includes(p.id)}
              disabled={picked.length === 2 && !picked.includes(p.id)}
              onChange={(event) =>
                setPicked(event.target.checked ? [...picked, p.id] : picked.filter((id) => id !== p.id))
              }
            />
          </div>
        ))}
      </div>
      {people.length > 25 && (
        <div className="paging">
          <button className="btn" disabled={page === 1} onClick={() => go(page - 1)}>
            Vorige
          </button>
          Pagina {page} van {Math.ceil(people.length / 25)}
          <button className="btn" disabled={page * 25 >= people.length} onClick={() => go(page + 1)}>
            Volgende
          </button>
        </div>
      )}
    </>
  )
}
export function Search({ tree }: Props) {
  const [params] = useSearchParams()
  const query = searchText(params.get('q') || '')
  const period = query.match(/\b(\d{4})(?:\s*[-–]\s*(\d{4}))?\b/)
  const words = query
    .replace(period?.[0] || '', '')
    .split(/[\s,]+/)
    .filter(Boolean)
  const near = Number(params.get('jaar'))
  const relative = searchText(params.get('familie') || '')
  const place = searchText(params.get('plaats') || '')
  const byId = new Map(tree.people.map((p) => [p.id, fullName(p)]))
  const results = tree.people.filter((p) => {
    const location = searchText(
      p.birthPlace + ' ' + p.deathPlace + ' ' + p.events.map((e) => e.place).join(' '),
    )
    const text = searchText([fullName(p), ...(p.aliases || []), location].join(' '))
    const first = Number(year(p.birth)),
      last = Number(year(p.death))
    return (
      words.every((w) => text.includes(w)) &&
      location.includes(place) &&
      (!near || Math.abs(first - near) <= 5) &&
      (!period ||
        ((first || last) <= Number(period[2] || period[1]) && (last || first) >= Number(period[1]))) &&
      (!relative ||
        searchText([...p.partners, ...p.parents].map((id) => byId.get(id)).join(' ')).includes(relative))
    )
  })
  return (
    <section className="directory">
      <h1>Personen zoeken</h1>
      <SearchForm advanced />
      {period && (
        <p>
          Leefde in {period[0]} ·{' '}
          <Link to={'/zoeken?q=' + encodeURIComponent(words.join(' '))}>Periode wissen</Link>
        </p>
      )}
      <Results people={results} tree={tree} />
    </section>
  )
}

const locations = (p: Person) => [p.birthPlace, p.deathPlace, ...p.events.map((e) => e.place)].filter(Boolean)
const places = (people: Person[]) => [...new Set(people.flatMap(locations))]
export function IndexView({ tree }: Props) {
  const place = useLocation().pathname.startsWith('/plaats')
  const { name } = useParams()
  const [filter, setFilter] = useState('')
  const counts = new Map<string, number>()
  for (const p of tree.people)
    for (const item of new Set(place ? locations(p) : [p.last || 'Onbekend']))
      counts.set(item, (counts.get(item) || 0) + 1)
  const items = [...counts]
    .filter(([key]) => searchText(key).includes(searchText(filter)))
    .sort(([a], [b]) => a.localeCompare(b, 'nl'))
  const title = place ? nl.places : nl.people
  if (name)
    return (
      <section className="directory">
        <Link to={place ? '/plaatsen' : '/familienamen'}>{title}</Link>
        <h1>{name}</h1>
        <Results
          tree={tree}
          people={tree.people.filter((p) =>
            place ? locations(p).includes(name) : (p.last || 'Onbekend') === name,
          )}
        />
      </section>
    )
  return (
    <section className="directory">
      <h1>{title}</h1>
      <input
        className="indexfilter"
        aria-label={'Filter ' + title}
        placeholder={'Zoek in ' + title.toLowerCase()}
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      <div className="nameindex">
        {items.map(([item, count]) => (
          <Link key={item} to={(place ? '/plaats/' : '/familienaam/') + encodeURIComponent(item)}>
            {item}
            <span>{count}</span>
          </Link>
        ))}
      </div>
      {!items.length && <p>Geen resultaten gevonden.</p>}
    </section>
  )
}

function Collection({ tree, id }: Props & { id: string }) {
  const group = tree.site.collections.find((g) => g.id === id)
  const items = tree.sources.filter((s) => (s.collectionId ?? (s.image ? 'album' : 'akten')) === id)
  if (!items.length || !group) return null
  return (
    <section className="shelf">
      <h2>{group.title}</h2>
      <div className="tiles">
        {items.map((s) => (
          <Link key={s.id} to={'/bron/' + encodeURIComponent(s.id)}>
            {group.layout === 'gallery' && s.image && <img src={s.image} alt="" />}
            <strong>{s.title} ↗</strong>
            <small>
              {s.date} · {s.place}
            </small>
          </Link>
        ))}
      </div>
    </section>
  )
}
export function Reading({ tree }: Props) {
  const { id } = useParams()
  const { pathname } = useLocation()
  if (pathname.startsWith('/verhaal/')) {
    const story = tree.stories.find((s) => s.id === id)
    if (!story) return <Missing />
    return (
      <article className="reading">
        <h1>{story.title}</h1>
        {story.image && <img src={story.image} alt="" />}
        <p>{story.text}</p>
        {tree.people
          .filter((p) => story.people.includes(p.id))
          .map((p) => (
            <Link key={p.id} className="btn" to={profile(p)}>
              {fullName(p)}
              <ArrowRight size={17} />
            </Link>
          ))}
      </article>
    )
  }
  if (pathname.startsWith('/pagina/')) {
    const page = tree.site.pages.find((p) => p.id === id)
    if (!page) return <Missing />
    return (
      <section className="directory">
        <h1>{page.title}</h1>
        <div className="tiles">
          {page.blocks.map((block, i) => {
            if (block.type === 'collection') return <Collection key={i} id={block.ref} tree={tree} />
            const story = tree.stories.find((s) => s.id === block.ref)
            return (
              story && (
                <Link key={i} to={'/verhaal/' + story.id}>
                  {story.image && <img src={story.image} alt="" />}
                  <strong>{story.title} ↗</strong>
                  <p>{story.text.slice(0, 120)}…</p>
                </Link>
              )
            )
          })}
        </div>
      </section>
    )
  }
  return (
    <section className="directory">
      <h1>Collecties en bronnen</h1>
      {tree.site.collections
        .filter((c) => !id || id === c.id)
        .map((c) => (
          <Collection key={c.id} id={c.id} tree={tree} />
        ))}
    </section>
  )
}
