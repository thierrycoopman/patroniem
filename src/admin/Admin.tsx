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
  LayoutGrid,
  LockKeyhole,
  Plus,
  Send,
  Shield,
  Upload,
  Users,
  Wrench,
} from 'lucide-react'
import * as api from '../adminApi'
import { nl } from '../nl'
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
  { path: '', label: 'Overzicht', icon: LayoutGrid },
  { path: 'handleiding', label: 'Handleiding', icon: BookOpenCheck },
  { path: 'personen', label: 'Personen', icon: Users },
  { path: 'inlezen', label: 'Bestand inlezen', icon: Upload },
  { path: 'werkplaats', label: 'GEDCOM-werkplaats', icon: Wrench },
  { path: 'verhalen', label: 'Verhalen', icon: BookOpen },
  { path: 'media', label: 'Mediabibliotheek', icon: Images },
  { path: 'bronnen', label: 'Bronnen', icon: FileText },
  { path: 'website', label: 'Website', icon: Globe2 },
  { path: 'meldingen', label: 'Meldingen', icon: Shield },
  { path: 'geschiedenis', label: 'Geschiedenis', icon: History },
  { path: 'reservekopie', label: 'Reservekopie', icon: Archive },
  { path: 'publiceren', label: 'Publiceren', icon: Send },
]
const headings: Record<string, string> = {
  personen: 'Stamboom',
  verhalen: 'Inhoud',
  website: 'Website en beheer',
}

function dateText(date: string) {
  return new Date(date).toLocaleString('nl-BE', { dateStyle: 'medium', timeStyle: 'short' })
}

function Dashboard({ state }: Section) {
  const { people, stories, sources } = state.draft
  const restricted = people.filter((p) => !showable(p)).length
  const tasks = [
    {
      path: 'media',
      icon: Images,
      title: 'Mediabibliotheek',
      detail: 'Foto’s, bidprentjes en documenten toevoegen',
    },
    {
      path: 'handleiding',
      icon: BookOpenCheck,
      title: 'Stap voor stap',
      detail: 'Zoek in de handleiding of druk de uitleg af',
    },
    {
      path: 'personen',
      icon: Users,
      title: 'Personen beheren',
      detail:
        people.length.toLocaleString('nl-BE') +
        ' personen, waarvan ' +
        restricted.toLocaleString('nl-BE') +
        ' privé',
    },
    {
      path: 'inlezen',
      icon: Upload,
      title: 'Stamboom bijwerken',
      detail: 'Vergelijk een GEDCOM-bestand met het concept',
    },
    {
      path: 'bronnen',
      icon: FileText,
      title: 'Bronnen nakijken',
      detail: sources.filter((s) => !s.approved).length + ' te controleren',
    },
    {
      path: 'verhalen',
      icon: BookOpen,
      title: 'Verhalen redigeren',
      detail: stories.filter((s) => !s.approved).length + ' te controleren',
    },
  ]
  return (
    <>
      <h2>Verder werken</h2>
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
        <h3>Laatste wijzigingen</h3>
        <Link to="/beheer/geschiedenis">Alle versies</Link>
      </div>
      {state.history.length ? (
        state.history.slice(0, 5).map((item) => (
          <div className="ad-paired" key={item.id}>
            <span>{item.label}</span>
            <small>{dateText(item.date)}</small>
          </div>
        ))
      ) : (
        <p>Hier verschijnen uw opgeslagen wijzigingen.</p>
      )}
    </>
  )
}

const groups = {
  people: { base: '/beheer/personen', title: 'Personen', add: 'Persoon toevoegen' },
  sources: { base: '/beheer/bronnen', title: 'Bronnen', add: 'Bron toevoegen' },
  stories: { base: '/beheer/verhalen', title: 'Verhalen', add: 'Verhaal schrijven' },
}

function Records({ kind, state, busy, save }: Section & { kind: Category }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  const { title, add, base } = groups[kind]
  const entries = state.draft[kind]
  const record = entries.find((item) => item.id === id)
  const editor = { tree: state.draft, busy, save, cancel: () => navigate(base + search) }
  const query = params.get('zoek') ?? ''
  const filter = params.get('filter') ?? 'all'
  const pageSize = 25
  const [limit, setLimit] = useState(pageSize)
  if (id) {
    if (!record && id !== 'nieuw') return <Link to={base}>Terug naar {title.toLowerCase()}</Link>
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
    const visible = 'first' in item ? showable(item) : item.approved && !item.withdrawn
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
      <div className="ad-controls">
        <SearchBox
          label={kind === 'people' ? 'Naam, plaats of jaar' : 'Zoeken op titel'}
          value={query}
          change={(value) => change('zoek', value)}
        />
        <select
          aria-label="Filter op zichtbaarheid"
          value={filter}
          onChange={(event) => change('filter', event.target.value)}
        >
          <option value="all">Alle</option>
          <option value="private">Privé</option>
          <option value="public">Goedgekeurd</option>
        </select>
      </div>
      <p role="status">
        {rows.length.toLocaleString('nl-BE')} {rows.length === 1 ? 'resultaat' : 'resultaten'}
      </p>
      {rows.slice(0, limit).map((item) => {
        const isPerson = 'first' in item
        const visible = isPerson ? showable(item) : item.approved && !item.withdrawn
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
                <LockKeyhole size={15} /> Privé
              </small>
            )}
            <ChevronRight size={19} />
          </Link>
        )
      })}
      {limit < rows.length && (
        <button className="btn" onClick={() => setLimit(limit + pageSize)}>
          Meer tonen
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
          setSummary(
            [
              tree.people.length + ' personen',
              tree.sources.length + ' bronnen',
              tree.stories.length + ' verhalen',
            ].join(' · '),
          )
      })
      .catch(() => {
        if (active) setSummary('')
      })
    return () => {
      active = false
    }
  }, [state.revision])
  return (
    <>
      <h2>Voor publicatie</h2>
      <div className="ad-note">
        <Shield size={22} /> Bezoekers zien alleen goedgekeurde gegevens. Controleer ook de namen in vrije
        tekst en op afbeeldingen.
      </div>
      <h3>Wat zien bezoekers?</h3>
      <p>{summary || 'Voorbeeld nog niet beschikbaar.'}</p>
      <a className="btn" href="/?preview=1" target="_blank" rel="noreferrer">
        <Eye size={18} /> Voorbeeld bekijken
      </a>
      {state.revision === state.publishedRevision ? (
        <p>De meest recente versie staat online.</p>
      ) : (
        <>
          <h3>Wijzigingen sinds de vorige publicatie</h3>
          {state.history
            .filter((item) => item.id > state.publishedRevision)
            .map((item) => (
              <p key={item.id}>{item.label}</p>
            ))}
          {state.role === 'admin' && (
            <>
              <label className="ad-check">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => setChecked(event.target.checked)}
                />{' '}
                Ik heb de wijzigingen en de privacy van betrokkenen gecontroleerd.
              </label>
              <button className="btn primary" onClick={activate} disabled={!checked || busy || !summary}>
                <Send size={17} /> Nu publiceren
              </button>
            </>
          )}
        </>
      )}
    </>
  )
}

export default function Admin({ onPublish, archive }: { onPublish: () => void; archive?: boolean }) {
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
      setError(reason instanceof Error ? reason.message : 'De wijziging kon niet worden opgeslagen.')
      window.scrollTo(0, 0)
      return false
    } finally {
      setBusy(false)
    }
  }
  if (!state)
    return (
      <div className="admin">
        <p role="status">{error || 'Beheer laden…'}</p>
      </div>
    )
  const props: Section = {
    state,
    busy,
    save: (tree, label) => action(() => api.save(tree, state.revision, label), 'Opgeslagen als concept.'),
  }
  const pending = state.publishedRevision !== state.revision
  const administrator = state.role === 'admin'
  return (
    <div className="admin">
      <div className="ad-top">
        <h1>
          Beheer{' '}
          <span className="ad-private">
            <LockKeyhole size={16} /> Privé
          </span>
        </h1>
        <Link
          className="btn"
          target="_blank"
          rel="noopener"
          to={'/beheer/handleiding/' + (help[location.pathname.split('/')[2]] ?? 'begin')}
        >
          <BookOpenCheck size={18} />
          Uitleg bij dit scherm
        </Link>
        <Link to="/beheer/publiceren" className="ad-status">
          {pending ? <Clock3 size={18} /> : <Check size={18} />}
          {pending ? 'Concept nakijken' : 'Gepubliceerd'}
          <ChevronRight size={17} />
        </Link>
      </div>
      <div className="ad-layout">
        <nav aria-label="Beheer" className="ad-nav">
          {sections
            .filter(({ path }) => administrator || !['reservekopie', 'meldingen'].includes(path))
            .map(({ path, label, icon: Icon }) => (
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
              {message}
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
                Privéarchief openen in de werkplaats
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
                  <Backup
                    tree={state.draft}
                    save={(tree, label) =>
                      action(() => api.importBackup(tree, state.revision, label), 'Opgeslagen als concept.')
                    }
                    archive={!!archive}
                  />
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
                  <h2>GEDCOM-werkplaats</h2>
                  <p>
                    Controleer, vergelijk of splits een bestand op uw eigen computer. Uw wijzigingen blijven
                    los van de website.
                  </p>
                  <a className="btn primary" href="/api/werkplaats" target="_blank" rel="noopener noreferrer">
                    Werkplaats openen
                  </a>
                  <a className="btn" href="/api/werkplaats?download=1" download="Patroniem-werkplaats.html">
                    Downloaden voor offline gebruik
                  </a>
                </>
              }
            />
            <Route
              path="meldingen"
              element={
                administrator ? <Inbox people={state.draft.people} /> : <p role="alert">{nl.missing}</p>
              }
            />
            <Route
              path="geschiedenis"
              element={
                <>
                  <h2>Wijzigingsgeschiedenis</h2>
                  <p>
                    Herstel een versie als nieuw concept. Controleer daarna het voorbeeld voordat u
                    publiceert.
                  </p>
                  {state.history.map((item) => (
                    <div className="ad-paired" key={item.id}>
                      <span>
                        {item.label}
                        <small>
                          {dateText(item.date)} · versie {item.id}
                        </small>
                      </span>
                      {administrator && item.id !== state.revision && (
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() => {
                            if (
                              window.confirm('Het huidige concept vervangen door versie ' + item.id + '?')
                            ) {
                              void action(
                                () => api.restore(item.id, state.revision),
                                'Versie hersteld als concept.',
                              )
                            }
                          }}
                        >
                          Herstellen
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
                    if (await action(() => api.publish(state.revision), 'De website is bijgewerkt.'))
                      onPublish()
                  }}
                />
              }
            />
            <Route path="*" element={<Link to="/beheer">Terug naar het overzicht</Link>} />
          </Routes>
        </div>
      </div>
    </div>
  )
}
