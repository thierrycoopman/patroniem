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
  Inbox as InboxIcon,
  LayoutGrid,
  LockKeyhole,
  LogOut,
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
  { path: 'inlezen', label: 'Stamboombestand inlezen', icon: Upload },
  { path: 'werkplaats', label: 'GEDCOM-werkplaats', icon: Wrench },
  { path: 'verhalen', label: 'Verhalen', icon: BookOpen },
  { path: 'media', label: 'Foto’s en documenten', icon: Images },
  { path: 'bronnen', label: 'Bronnen', icon: FileText },
  { path: 'website', label: 'Website', icon: Globe2 },
  { path: 'meldingen', label: 'Meldingen', icon: InboxIcon },
  { path: 'geschiedenis', label: 'Vorige versies', icon: History },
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

const count = (n: number, one: string, many: string) =>
  n.toLocaleString('nl-BE') + ' ' + (n === 1 ? one : many)

function Dashboard({ state }: Section) {
  const { people, stories, sources } = state.draft
  const restricted = people.filter((p) => !showable(p)).length
  const pending = state.revision !== state.publishedRevision
  const openSources = sources.filter((s) => !s.approved).length
  const openStories = stories.filter((s) => !s.approved).length
  const tasks = [
    {
      path: 'personen',
      icon: Users,
      title: 'Een persoon opzoeken of toevoegen',
      detail:
        count(people.length, 'persoon', 'personen') +
        ', waarvan ' +
        restricted.toLocaleString('nl-BE') +
        ' privé',
    },
    {
      path: 'verhalen/nieuw',
      icon: BookOpen,
      title: 'Een verhaal schrijven',
      detail: openStories
        ? count(openStories, 'verhaal is', 'verhalen zijn') + ' nog privé'
        : 'Een herinnering, een nieuwtje of een stukje familiegeschiedenis',
    },
    {
      path: 'media',
      icon: Images,
      title: 'Een foto of document toevoegen',
      detail: openSources
        ? count(openSources, 'bron is', 'bronnen zijn') + ' nog privé'
        : 'Foto’s, akten, bidprentjes en andere documenten',
    },
    {
      path: 'inlezen',
      icon: Upload,
      title: 'Een stamboombestand inlezen',
      detail: 'Neem gegevens over uit een ander stamboomprogramma (GEDCOM)',
    },
    {
      path: 'website',
      icon: Globe2,
      title: 'De website aanpassen',
      detail: 'Startpagina, menu, pagina’s en vormgeving',
    },
    {
      path: 'handleiding',
      icon: BookOpenCheck,
      title: 'Hulp nodig? Open de handleiding',
      detail: 'Uitleg in kleine stappen, ook om af te drukken',
    },
  ]
  return (
    <>
      <h2>Wat wilt u doen?</h2>
      <div className={'ad-state' + (pending ? ' ad-pending' : '')}>
        {pending ? <Clock3 size={26} /> : <Check size={26} />}
        <span>
          <strong>
            {pending ? 'Er staan wijzigingen klaar die bezoekers nog niet zien' : 'Alles staat online'}
          </strong>
          <small>
            {pending
              ? 'Uw werk is veilig opgeslagen als concept. Kijk het na en publiceer wanneer u klaar bent.'
              : 'Bezoekers zien de laatste versie. Wat u nu wijzigt, blijft een concept tot u publiceert.'}
          </small>
        </span>
        {pending ? (
          <Link className="btn primary" to="/beheer/publiceren">
            Nakijken en publiceren
          </Link>
        ) : (
          <a className="btn" href="/" target="_blank" rel="noreferrer">
            <Eye size={18} /> Website bekijken
          </a>
        )}
      </div>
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
        <h3>Laatst opgeslagen</h3>
        <Link to="/beheer/geschiedenis">Alle vorige versies</Link>
      </div>
      {state.history.length ? (
        state.history.slice(0, 5).map((item) => (
          <div className="ad-paired" key={item.id}>
            <span>{item.label}</span>
            <small>{dateText(item.date)}</small>
          </div>
        ))
      ) : (
        <p>Hier ziet u straks wat u het laatst hebt opgeslagen.</p>
      )}
    </>
  )
}

const groups = {
  people: {
    base: '/beheer/personen',
    title: 'Personen',
    add: 'Persoon toevoegen',
    one: 'persoon',
    many: 'personen',
    intro:
      'Zoek eerst of iemand al in de stamboom staat. Zo voorkomt u dat dezelfde persoon er twee keer in komt. Kies een naam om de fiche te openen.',
  },
  sources: {
    base: '/beheer/bronnen',
    title: 'Bronnen',
    add: 'Bron toevoegen',
    one: 'bron',
    many: 'bronnen',
    intro:
      'Een bron is een akte, foto, bidprentje of ander document dat iets over de familie vertelt of bewijst. Hier staan ze in een lijst. Bij Foto’s en documenten ziet u dezelfde bronnen als afbeeldingen.',
  },
  stories: {
    base: '/beheer/verhalen',
    title: 'Verhalen',
    add: 'Verhaal schrijven',
    one: 'verhaal',
    many: 'verhalen',
    intro:
      'Verhalen zijn teksten voor bezoekers: een herinnering, een nieuwtje of een stuk familiegeschiedenis. Kies een titel om verder te schrijven.',
  },
}

function Records({ kind, state, busy, save }: Section & { kind: Category }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  const { title, add, base, one, many, intro } = groups[kind]
  const entries = state.draft[kind]
  const record = entries.find((item) => item.id === id)
  const editor = { tree: state.draft, busy, save, cancel: () => navigate(base + search) }
  const query = params.get('zoek') ?? ''
  const filter = params.get('filter') ?? 'all'
  const pageSize = 25
  const [limit, setLimit] = useState(pageSize)
  if (id) {
    if (!record && id !== 'nieuw')
      return (
        <>
          <h2>Niet gevonden</h2>
          <p>Deze fiche bestaat niet meer. Misschien is ze intussen aangepast of teruggezet.</p>
          <Link className="btn" to={base}>
            Terug naar {title.toLowerCase()}
          </Link>
        </>
      )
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
    const visible = 'first' in item ? showable(item) : item.approved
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
      <p>{intro}</p>
      <div className="ad-controls">
        <SearchBox
          label={kind === 'people' ? 'Zoek op naam, plaats of jaartal' : 'Zoek op titel'}
          value={query}
          change={(value) => change('zoek', value)}
        />
        <select
          aria-label="Wat wilt u zien?"
          value={filter}
          onChange={(event) => change('filter', event.target.value)}
        >
          <option value="all">Alles tonen</option>
          <option value="private">Alleen wat privé is</option>
          <option value="public">Alleen wat bezoekers zien</option>
        </select>
      </div>
      <p role="status">
        {rows.length
          ? count(rows.length, one, many)
          : query || filter !== 'all'
            ? 'Niets gevonden. Controleer de schrijfwijze of kies ‘Alles tonen’.'
            : 'Hier staat nog niets. Kies ‘' + add + '’ om te beginnen.'}
      </p>
      {rows.slice(0, limit).map((item) => {
        const isPerson = 'first' in item
        const visible = isPerson ? showable(item) : item.approved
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
                <LockKeyhole size={15} /> {nl.private}
              </small>
            )}
            <ChevronRight size={19} />
          </Link>
        )
      })}
      {limit < rows.length && (
        <button className="btn" onClick={() => setLimit(limit + pageSize)}>
          Volgende {Math.min(pageSize, rows.length - limit)} tonen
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
  const changes = state.history.filter((item) => item.id > state.publishedRevision)
  if (state.revision === state.publishedRevision)
    return (
      <>
        <h2>Publiceren</h2>
        <div className="ad-state">
          <Check size={26} />
          <span>
            <strong>De meest recente versie staat online.</strong>
            <small>
              Er zijn geen wijzigingen die wachten. Zodra u iets opslaat, kunt u het hier nakijken en
              publiceren.
            </small>
          </span>
          <a className="btn" href="/" target="_blank" rel="noreferrer">
            <Eye size={18} /> Website bekijken
          </a>
        </div>
      </>
    )
  return (
    <>
      <h2>Nakijken en publiceren</h2>
      <p>
        Publiceren zet uw concept online. Tot dan zien bezoekers de vorige versie. Volg deze drie stappen.
      </p>
      <ol className="ad-steps">
        <li>
          <h3>Bekijk het voorbeeld</h3>
          <p>
            Zo ziet de website eruit na het publiceren: {summary || 'het voorbeeld wordt klaargemaakt…'}. Het
            voorbeeld opent in een nieuw tabblad.
          </p>
          <a className="btn" href="/?preview=1" target="_blank" rel="noreferrer">
            <Eye size={18} /> {nl.preview}
          </a>
        </li>
        <li>
          <h3>Lees wat er verandert</h3>
          <p>Dit is opgeslagen sinds de vorige publicatie:</p>
          <ul>
            {changes.map((item) => (
              <li key={item.id}>
                {item.label} <small>{dateText(item.date)}</small>
              </li>
            ))}
          </ul>
        </li>
        <li>
          <h3>Bevestig en publiceer</h3>
          <div className="ad-note">
            <Shield size={22} /> Bezoekers zien alleen personen, bronnen en verhalen die u zelf zichtbaar hebt
            gemaakt. Let ook op namen van levende personen in teksten en op foto’s: die verbergt Patroniem
            niet vanzelf.
          </div>
          <label className="ad-check">
            <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />{' '}
            Ik heb de wijzigingen nagekeken en de privacy van de betrokken personen gecontroleerd.
          </label>
          <button className="btn primary" onClick={activate} disabled={!checked || busy || !summary}>
            <Send size={17} /> {busy ? nl.busy : 'Nu publiceren'}
          </button>
          {!checked && <small>Vink eerst het vakje hierboven aan.</small>}
        </li>
      </ol>
    </>
  )
}

export default function Admin({
  onPublish,
  archive,
  signOut,
  leaving,
}: {
  onPublish: () => void
  archive?: boolean
  signOut: () => void
  leaving: boolean
}) {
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
      setError(
        (reason instanceof Error && reason.message) ||
          'Opslaan is niet gelukt. Controleer uw internetverbinding en probeer het opnieuw. Uw invoer staat nog op het scherm.',
      )
      window.scrollTo(0, 0)
      return false
    } finally {
      setBusy(false)
    }
  }
  if (!state)
    return (
      <div className="admin">
        <p role={error ? 'alert' : 'status'}>{error || 'Het beheer wordt geopend…'}</p>
      </div>
    )
  const props: Section = {
    state,
    busy,
    save: (tree, label) => action(() => api.save(tree, state.revision, label), nl.saved),
  }
  const pending = state.publishedRevision !== state.revision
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
          {pending ? 'Nog niet gepubliceerd: nakijken' : 'Alles staat online'}
          <ChevronRight size={17} />
        </Link>
        <button className="btn" disabled={leaving} onClick={signOut}>
          <LogOut size={18} /> Afmelden
        </button>
      </div>
      <div className="ad-layout">
        <nav aria-label="Beheer" className="ad-nav">
          {sections.map(({ path, label, icon: Icon }) => (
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
              <span>
                {message}{' '}
                {message === nl.saved && !location.pathname.endsWith('/publiceren') && (
                  <Link to="/beheer/publiceren">Nakijken en publiceren</Link>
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
                Het volledige privéarchief openen in de werkplaats
              </a>
            </div>
          )}
          <Routes>
            <Route path="handleiding/:id?" element={<Guide />} />
            <Route path="media" element={<MediaLibrary tree={state.draft} />} />
            <Route
              path="reservekopie"
              element={<Backup tree={state.draft} save={props.save} archive={!!archive} />}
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
                    GEDCOM is het bestandsformaat waarmee stamboomprogramma’s gegevens uitwisselen. In de
                    werkplaats kunt u zo’n bestand rustig bekijken, controleren, vergelijken of opsplitsen.
                  </p>
                  <p className="ad-note">
                    <LockKeyhole size={20} />
                    De werkplaats is een oefenruimte. Wat u daar doet, verandert niets aan de website of aan
                    uw concept. Het bestand blijft op uw eigen computer.
                  </p>
                  <div className="ad-tools">
                    <a
                      className="btn primary"
                      href="/api/werkplaats"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Werkplaats openen
                    </a>
                    <a className="btn" href="/api/werkplaats?download=1" download="Patroniem-werkplaats.html">
                      Downloaden voor gebruik zonder internet
                    </a>
                  </div>
                  <p>
                    Wilt u de gegevens uit een bestand echt aan de website toevoegen? Kies dan{' '}
                    <Link to="/beheer/inlezen">Stamboombestand inlezen</Link>.
                  </p>
                </>
              }
            />
            <Route path="meldingen" element={<Inbox people={state.draft.people} />} />
            <Route
              path="geschiedenis"
              element={
                <>
                  <h2>Vorige versies</h2>
                  <p>
                    Elke keer dat u opslaat, bewaart Patroniem een versie. Is er iets misgelopen? Zet dan een
                    eerdere versie terug. Die wordt uw nieuwe concept: de website zelf verandert pas als u
                    opnieuw publiceert.
                  </p>
                  {state.history.map((item) => (
                    <div className="ad-paired" key={item.id}>
                      <span>
                        {item.label}
                        <small>
                          {dateText(item.date)} · versie {item.id}
                          {item.id === state.revision && ' · dit is uw huidige concept'}
                          {item.id === state.publishedRevision && ' · staat online'}
                        </small>
                      </span>
                      {item.id !== state.revision && (
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() => {
                            if (
                              window.confirm(
                                'Wilt u teruggaan naar versie ' +
                                  item.id +
                                  ' van ' +
                                  dateText(item.date) +
                                  '?\n\nAlles wat daarna is opgeslagen, verdwijnt uit het concept. Bronnen en verhalen worden weer privé tot u ze hebt nagekeken. De versies van nu blijven bewaard in deze lijst.',
                              )
                            ) {
                              void action(
                                () => api.restore(item.id, state.revision),
                                'Versie ' +
                                  item.id +
                                  ' is teruggezet als concept. Kijk alles na voor u publiceert.',
                              )
                            }
                          }}
                        >
                          Deze versie terugzetten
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
                    if (
                      await action(
                        () => api.publish(state.revision),
                        'Gepubliceerd. Bezoekers zien nu de nieuwe versie.',
                      )
                    )
                      onPublish()
                  }}
                />
              }
            />
            <Route
              path="*"
              element={
                <>
                  <h2>Dit scherm bestaat niet</h2>
                  <Link className="btn" to="/beheer">
                    Terug naar het overzicht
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
