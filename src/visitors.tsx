import { useMemo } from 'react'
import { indexTree } from './family/graph'
import { BranchExplorer } from './family/Explorer'
import './family/family.css'
import { blocks } from './blocks'
import { Article } from './Article'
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
      <p>{nl.missingWhy}</p>
      <Link className="btn primary" to="/zoeken">
        {nl.findPeople}
      </Link>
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
      <p className="finder-tip">{nl.searchTip}</p>
      {advanced ? (
        <fieldset className="criteria">
          <legend>Zoek nauwkeuriger (u hoeft niet alles in te vullen)</legend>
          <label>
            Plaats
            <input
              name="plaats"
              placeholder="Bijvoorbeeld Lokeren"
              defaultValue={params.get('plaats') || ''}
            />
          </label>
          <label>
            Geboren rond het jaar
            <input
              name="jaar"
              type="number"
              inputMode="numeric"
              placeholder="Bijvoorbeeld 1874"
              defaultValue={params.get('jaar') || ''}
            />
            <small>We zoeken ook vijf jaar vroeger en later.</small>
          </label>
          <label>
            Naam van partner of ouder
            <input
              name="familie"
              placeholder="Bijvoorbeeld Jozef Maes"
              defaultValue={params.get('familie') || ''}
            />
          </label>
        </fieldset>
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
    { label: nl.sources, to: '/collecties', icon: FileText, value: sources.length },
  ]
  return (
    <>
      <section className={'welcome' + (!story ? ' plain' : '')}>
        <div className="intro">
          <p className="eyebrow">{site.title}</p>
          <h1>{site.home.find((block) => block.type === 'search')?.heading || 'Wie zoekt u?'}</h1>
          {site.introduction && <p className="introduction">{site.introduction}</p>}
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
      {site.highlights && <ContentBlocks tree={tree} items={site.highlights} />}
      {!!site.branches?.length && !site.highlights?.some((b) => b.type === 'branches') && (
        <BranchCards tree={tree} compact />
      )}
      <div className="branch-root">
        <Link to="/statistieken">De stamboom in cijfers →</Link>
      </div>
      {root && (
        <section className="shelf">
          <div className="section-title">
            <h2>{root.photo ? nl.portrait : 'Uit de stamboom'}</h2>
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
            Stamboom van {fullName(root)} bekijken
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
  const page = Math.min(
    Math.ceil(people.length / 25),
    Math.max(1, Math.floor(Number(params.get('pagina')) || 1)),
  )
  const [picked, setPicked] = useState<string[]>([])
  const chosen = tree.people.filter((p) => picked.includes(p.id))
  function go(to: number) {
    params.set('pagina', String(to))
    setParams(params)
    window.scrollTo(0, 0)
  }
  if (!people.length)
    return (
      <div className="empty" role="status">
        <h2>Niemand gevonden</h2>
        <ul>
          <li>
            Zoek alleen op de familienaam, of probeer een andere schrijfwijze, zoals De Wilde of Dewilde.
          </li>
          <li>Laat het jaartal of de plaats weg en zoek opnieuw.</li>
          <li>Levende personen staan niet op deze website.</li>
        </ul>
        <Link className="btn" to="/zoeken">
          Opnieuw zoeken
        </Link>
      </div>
    )
  return (
    <>
      <div className="section-title">
        <h2>
          {people.length.toLocaleString('nl-BE')} {people.length === 1 ? 'persoon' : 'personen'}
        </h2>
        {people.length > 1 && (
          <small>Twijfelt u tussen twee naamgenoten? Vink bij allebei ‘Vergelijk’ aan.</small>
        )}
      </div>
      {chosen.length > 0 && (
        <div className="comparison">
          {chosen.map((p) => (
            <div key={p.id} className="card">
              <Link to={profile(p)}>{fullName(p)}</Link>
              <p>Geboren: {[p.birth, p.birthPlace].filter(Boolean).join(' · ') || nl.unknown}</p>
              <p>Overleden: {[p.death, p.deathPlace].filter(Boolean).join(' · ') || nl.unknown}</p>
              <p>Ouders: {related(tree.people, p.parents) || nl.unknown}</p>
              <p>Partner: {related(tree.people, p.partners) || nl.unknown}</p>
              <button className="btn" onClick={() => setPicked(picked.filter((id) => id !== p.id))}>
                Niet meer vergelijken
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
            {people.length > 1 && (
              <label className="compare">
                <input
                  type="checkbox"
                  aria-label={'Vergelijk ' + fullName(p)}
                  checked={picked.includes(p.id)}
                  disabled={picked.length === 2 && !picked.includes(p.id)}
                  onChange={(event) =>
                    setPicked(event.target.checked ? [...picked, p.id] : picked.filter((id) => id !== p.id))
                  }
                />
                Vergelijk
              </label>
            )}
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
    const text = searchText([p.id, fullName(p), ...(p.aliases || []), location].join(' '))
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
      <h1>{nl.findPeople}</h1>
      <SearchForm advanced />
      {period && (
        <p>
          Alleen personen die leefden in {period[0]} ·{' '}
          <Link to={'/zoeken?q=' + encodeURIComponent(words.join(' '))}>Zonder jaartal zoeken</Link>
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
        <Link to={place ? '/plaatsen' : '/familienamen'}>← Alle {title.toLowerCase()}</Link>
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
      <p className="introduction">
        {place
          ? 'Alle plaatsen waar iemand uit de stamboom geboren is, gewoond heeft of overleden is. Het getal toont hoeveel personen er voorkomen.'
          : 'Alle familienamen in de stamboom, van A tot Z. Het getal toont hoeveel personen die naam dragen.'}
      </p>
      <input
        className="indexfilter"
        aria-label={'Zoek in ' + title.toLowerCase()}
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
      {!items.length && <p role="status">Niets gevonden. Probeer een andere schrijfwijze.</p>}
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
        {tree.site.pages
          .filter((p) => p.blocks.some((b) => b.type === 'story' && b.ref === story.id))
          .map((p) => (
            <Link className="back" key={p.id} to={'/pagina/' + p.id}>
              ← {p.title}
            </Link>
          ))}
        <h1>{story.title}</h1>
        {story.image && <img src={story.image} alt="" />}
        <Article story={story} />
        {tree.site.branches
          ?.filter((b) => story.branches?.includes(b.id))
          .map((b) => (
            <Link className="btn" key={b.id} to={'/takken/' + b.id}>
              {b.title} {b.place}
            </Link>
          ))}
        {tree.sources
          .filter((s) => story.relatedSources?.includes(s.id))
          .map((s) => (
            <Link key={s.id} className="btn" to={'/bron/' + encodeURIComponent(s.id)}>
              {s.title}
            </Link>
          ))}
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
        {page.introduction && <p className="introduction">{page.introduction}</p>}
        <ContentBlocks tree={tree} items={page.blocks} />
      </section>
    )
  }
  return (
    <section className="directory">
      <h1>{nl.collections}</h1>
      <p className="introduction">
        De akten, foto’s en andere documenten waarop deze familiegeschiedenis steunt. Open een document om het
        te bekijken en te zien wie erin voorkomt.
      </p>
      {!tree.site.collections.some(
        (c) =>
          (!id || id === c.id) &&
          tree.sources.some((s) => (s.collectionId ?? (s.image ? 'album' : 'akten')) === c.id),
      ) && <p>Hier zijn nog geen documenten of foto’s gepubliceerd.</p>}
      {tree.site.collections
        .filter((c) => !id || id === c.id)
        .map((c) => (
          <Collection key={c.id} id={c.id} tree={tree} />
        ))}
    </section>
  )
}

function BranchCards({ tree, compact = false }: Props & { compact?: boolean }) {
  const [filter, setFilter] = useState('')
  const branches = tree.site.branches ?? []
  const query = searchText(filter)
  const people = new Map(tree.people.map((p) => [p.id, p]))
  const counts = new Map<string, number>()
  const matches = new Set<string>()
  for (const p of tree.people)
    for (const id of p.branches ?? []) {
      counts.set(id, (counts.get(id) ?? 0) + 1)
      if (query && searchText(fullName(p)).includes(query)) matches.add(id)
    }
  const cards = branches.filter(
    (b) => matches.has(b.id) || searchText([b.title, b.place, b.description].join(' ')).includes(query),
  )
  return (
    <section className="shelf">
      {compact ? (
        <div className="section-title">
          <h2>Ontdek uw familietak</h2>
          <Link to="/takken">
            Alle takken ({branches.length}) <ArrowRight size={17} />
          </Link>
        </div>
      ) : (
        <>
          <h1>{nl.branches}</h1>
          <p className="introduction">
            Een familietak is een deel van de familie, vaak uit één dorp of van één stamvader of stammoeder.
            Zoek op een naam, plaats of tak. Eén persoon kan bij meer dan één tak horen.
          </p>
          <input
            className="indexfilter"
            aria-label="Zoek een familietak"
            placeholder="Naam, plaats of tak"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </>
      )}
      <div className="branches">
        {cards.slice(0, compact ? 3 : cards.length).map((b) => {
          const root = people.get(b.root ?? '')
          return (
            <Link key={b.id} to={'/takken/' + b.id}>
              <span className="branch-label">
                <GitFork size={19} />
                {b.title}
                <ArrowRight size={18} />
              </span>
              <strong>
                {b.place ||
                  (root ? fullName(root) : b.description?.split('. ')[0] || 'Bekijk wie erbij hoort')}
              </strong>
              {root && b.place && (
                <span>
                  {fullName(root)} · {lifespan(root)}
                </span>
              )}
              <small>
                {(counts.get(b.id) ?? 0).toLocaleString('nl-BE')}{' '}
                {counts.get(b.id) === 1 ? 'persoon' : 'personen'}
              </small>
            </Link>
          )
        })}
      </div>
      {!cards.length && <p role="status">Geen familietak gevonden. Probeer een andere naam of plaats.</p>}
    </section>
  )
}

export function Branches({ tree }: Props) {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  if (!id) return <BranchCards tree={tree} />
  const branch = tree.site.branches?.find((b) => b.id === id)
  if (!branch) return <Missing />
  const root = tree.people.find((p) => p.id === branch.root)
  const filter = params.get('naam') ?? ''
  const members = tree.people.filter(
    (p) =>
      p.branches?.includes(id) &&
      searchText([fullName(p), p.birthPlace, p.deathPlace].join(' ')).includes(searchText(filter)),
  )
  return (
    <section className="directory">
      <Link to="/takken">← Alle familietakken</Link>
      <h1>{[branch.title, branch.place].filter(Boolean).join(' · ')}</h1>
      {branch.description && <p className="introduction">{branch.description}</p>}
      {root && (
        <div className="branch-root">
          <Link to={profile(root)}>
            {fullName(root)} · {lifespan(root)}
          </Link>
          <Link className="btn primary" to={'/stamboom/' + encodeURIComponent(root.id)}>
            <GitFork size={18} />
            {nl.viewTree}
          </Link>
        </div>
      )}
      <input
        className="indexfilter"
        aria-label="Zoek in deze tak"
        placeholder="Naam of plaats in deze tak"
        value={filter}
        onChange={(e) => setParams({ naam: e.target.value }, { replace: true })}
      />
      {tree.stories
        .filter((s) => s.branches?.includes(id))
        .map((s) => (
          <Link className="btn" key={s.id} to={'/verhaal/' + encodeURIComponent(s.id)}>
            {s.title}
          </Link>
        ))}
      <Results key={id} people={members} tree={tree} />
    </section>
  )
}

export function Statistics({ tree }: Props) {
  const centuries = new Map<number, number>()
  for (const p of tree.people) {
    const y = Number(year(p.birth))
    if (y) centuries.set(Math.floor(y / 100) * 100, (centuries.get(Math.floor(y / 100) * 100) ?? 0) + 1)
  }
  return (
    <section className="directory">
      <h1>{nl.statistics}</h1>
      <p className="introduction">
        Deze cijfers tellen alleen wie op de website zichtbaar is. Levende personen tellen niet mee. Wie bij
        twee takken hoort, telt in beide mee.
      </p>
      <div className="nameindex">
        {[
          ['/zoeken', nl.persons, tree.people.length],
          ['/familienamen', nl.people, new Set(tree.people.map((p) => p.last)).size],
          ['/plaatsen', nl.places, places(tree.people).length],
          ['/takken', nl.branches, tree.site.branches?.length ?? 0],
        ].map(([url, label, count]) => (
          <Link key={url} to={String(url)}>
            {label}
            <span>{count}</span>
          </Link>
        ))}
      </div>
      <h2>Geboortes per eeuw</h2>
      {[...centuries]
        .sort(([a], [b]) => a - b)
        .map(([start, count]) => (
          <p className="century" key={start}>
            <span>
              {start} – {start + 99}
            </span>
            <meter
              min={0}
              max={Math.max(...centuries.values())}
              value={count}
              aria-label={count + ' personen geboren tussen ' + start + ' en ' + (start + 99)}
            />
            {count}
          </p>
        ))}
    </section>
  )
}

export function ContentBlocks({ tree, items }: { tree: Tree; items: import('./model').Block[] }) {
  const graph = useMemo(() => (items.some((b) => b.type === 'tree') ? indexTree(tree) : null), [tree, items])
  return (
    <div className="content-blocks">
      {items.map(({ type, ref }, i) => {
        const link = (url: string, title: string, detail?: string, image?: string) => (
          <Link className="content-link" key={i} to={url}>
            {image && <img loading="lazy" src={image} alt="" />}
            <span>
              <strong>{title}</strong>
              {detail && <small>{detail}</small>}
            </span>
            <ArrowRight size={19} />
          </Link>
        )
        if (type === 'text')
          return (
            <p key={i} className="introduction">
              {ref}
            </p>
          )
        if (type === 'quote') return <blockquote key={i}>{ref}</blockquote>
        if (type === 'collection') return <Collection key={i} tree={tree} id={ref} />
        if (type === 'branches') return <BranchCards key={i} tree={tree} compact />
        if (type === 'search') return <SearchForm key={i} />
        if (type === 'latest') {
          const articles = tree.stories
            .filter((s) => !ref || s.category === ref)
            .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
            .slice(0, 4)
          return articles.length ? (
            <div key={i}>
              <h2>{ref || 'Nieuwste verhalen'}</h2>
              {articles.map((s) => (
                <p key={s.id}>
                  <Link to={'/verhaal/' + encodeURIComponent(s.id)}>{s.title}</Link>
                </p>
              ))}
            </div>
          ) : null
        }
        if (type === 'statistics')
          return link(
            '/statistieken',
            'De stamboom in cijfers',
            tree.people.length.toLocaleString('nl-BE') +
              ' personen · ' +
              places(tree.people).length +
              ' plaatsen',
          )
        if (type === 'places') return link('/plaatsen', nl.places)
        if (type === 'names') return link('/familienamen', nl.people)
        if (type === 'page') {
          const page = tree.site.pages.find((p) => p.id === ref)
          return page && link('/pagina/' + page.id, page.title, page.introduction)
        }
        if (type === 'branch') {
          const branch = tree.site.branches?.find((b) => b.id === ref)
          return branch && link('/takken/' + branch.id, branch.title, branch.place)
        }
        if (type === 'source') {
          const s = tree.sources.find((s) => s.id === ref)
          return s && link('/bron/' + encodeURIComponent(ref), s.title, s.citation, s.image)
        }
        if (type === 'story') {
          const story = tree.stories.find((s) => s.id === ref)
          return (
            story &&
            link(
              '/verhaal/' + encodeURIComponent(ref),
              story.title,
              story.text.slice(0, 135) + (story.text.length > 135 ? '…' : ''),
              story.image,
            )
          )
        }
        const p = tree.people.find((p) => p.id === ref)
        if (!p) return null
        if (type === 'tree' && graph)
          return (
            <section className="pf-family" key={i}>
              <h2>{fullName(p)}</h2>
              <BranchExplorer graph={graph} person={p} settings={tree.site.charts} />
            </section>
          )
        const path =
          type === 'kinship'
            ? '/verwantschap/' + encodeURIComponent(ref)
            : profile(p) + (type === 'timeline' ? '/levensloop' : '')
        const detail =
          type === 'family'
            ? 'Partners: ' +
              (related(tree.people, p.partners) || nl.unknown) +
              ' · Kinderen: ' +
              (tree.people
                .filter((c) => c.parents.includes(p.id))
                .map(fullName)
                .join(', ') || nl.unknown)
            : lifespan(p)
        return link(path, blocks[type as keyof typeof blocks] + ' · ' + fullName(p), detail, p.photo)
      })}
    </div>
  )
}
