import Research from './Research'
import { loadArchive } from './archive'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Download,
  FileCheck2,
  Users,
  FilePlus2,
  FileUp,
  GitCompare,
  GitFork,
  LockKeyhole,
  Merge,
  Split,
  Undo2,
  X,
} from 'lucide-react'
import {
  branch,
  candidates,
  combine,
  convert,
  evidence,
  extract,
  first,
  label,
  mergePeople,
  normalized,
  parse,
  readFile,
  repair,
  splitPerson,
  write,
  type Dataset,
  type Direction,
  type Field,
} from './index.ts'
import { example } from './example.ts'
import './workshop.css'

const tasks = {
  browse: {
    title: 'Stamboom bekijken',
    icon: Users,
    description: 'Blader door de personen en volg hun familiebanden.',
  },
  inspect: {
    title: 'Controleren',
    icon: FileCheck2,
    description: 'Spoor fouten in het bestand op, zoals ontbrekende koppelingen.',
  },
  compare: {
    title: 'Vergelijken',
    icon: GitCompare,
    description: 'Leg twee bestanden naast elkaar en voeg ze samen.',
  },
  branch: {
    title: 'Tak opslaan',
    icon: GitFork,
    description: 'Bewaar één deel van de familie als apart bestand.',
  },
  merge: { title: 'Samenvoegen', icon: Merge, description: 'Maak van twee dubbele fiches weer één persoon.' },
  split: {
    title: 'Opsplitsen',
    icon: Split,
    description: 'Haal twee personen uit elkaar die op één fiche staan.',
  },
  export: {
    title: 'Opslaan of omzetten',
    icon: Download,
    description: 'Download het bijgewerkte bestand, eventueel in een andere GEDCOM-versie.',
  },
}
type Task = keyof typeof tasks
type Change = (build: () => Dataset, description: string) => void
const number = new Intl.NumberFormat('nl-BE')
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Dat is niet gelukt. Er is niets gewijzigd. Probeer het opnieuw.'
const accept = '.ged,.gedcom,.gdz,.zip'

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

function ChooseFile({ onLoad, title }: { onLoad: (tree: Dataset, name: string) => void; title: string }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  async function load(file?: File) {
    if (!file || busy) return
    setMessage('')
    setBusy(true)
    try {
      onLoad(parse(await readFile(file)), file.name)
    } catch (error) {
      setMessage(errorText(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      className={'wk-upload' + (dragging ? ' over' : '')}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        void load(event.dataTransfer.files[0])
      }}
    >
      <FileUp size={36} strokeWidth={1.5} />
      <h2>{title}</h2>
      <p>
        Sleep een stamboombestand hierheen, of kies het op uw computer. Dat mag een .ged, .gedcom, .gdz of
        .zip zijn, tot 64 MB.
      </p>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        aria-label={title}
        onChange={(event) => {
          void load(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <button className="btn primary" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Even geduld, het bestand wordt gelezen…' : 'Bestand kiezen'}
      </button>
      {message && <p role="alert">{message}</p>}
    </div>
  )
}

function People({
  tree,
  choose,
  omit,
  only,
}: {
  tree: Dataset
  choose?: (person: Field) => void
  omit?: Field
  only?: Set<string>
}) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const rows = useMemo(() => {
    const term = normalized(query)
    return tree.people.filter((person) => {
      if (person === omit || (only && !only.has(person.id)) || (choose && !person.id)) return false
      return (
        !term || normalized([label(person, tree), evidence(person, tree), person.id].join(' ')).includes(term)
      )
    })
  }, [tree, omit, only, query, choose])
  const pages = Math.ceil(rows.length / 8)
  const current = Math.max(0, Math.min(page, pages - 1))
  return (
    <div className="wk-people">
      <input
        type="search"
        aria-label="Personen doorzoeken"
        placeholder="Zoek op naam, plaats, jaartal of nummer"
        value={query}
        onChange={(event) => {
          setPage(0)
          setQuery(event.target.value)
        }}
      />
      {!rows.length && <p role="status">Niemand gevonden. Probeer een andere schrijfwijze.</p>}
      {rows.slice(current * 8, current * 8 + 8).map((person) => {
        const row = (
          <>
            <strong>{label(person, tree)}</strong>
            <span>{evidence(person, tree)}</span>
            <small>{person.id || 'Regel ' + person.line}</small>
          </>
        )
        return choose ? (
          <button className="wk-row" key={person.id} onClick={() => choose(person)}>
            {row}
            <ChevronRight size={18} />
          </button>
        ) : (
          <details key={person.id || person.line}>
            <summary className="wk-row">
              {row}
              <ChevronRight size={18} />
            </summary>
            <pre>{write([person])}</pre>
          </details>
        )
      })}
      {pages > 1 && (
        <div className="wk-actions">
          <button className="btn" disabled={!current} onClick={() => setPage(current - 1)}>
            Vorige
          </button>
          <span>
            {current + 1} van {number.format(pages)}
          </span>
          <button className="btn" disabled={current + 1 === pages} onClick={() => setPage(current + 1)}>
            Volgende
          </button>
        </div>
      )}
    </div>
  )
}

function PersonBox({ tree, person, clear }: { tree: Dataset; person: Field; clear?: () => void }) {
  return (
    <div className="wk-person">
      <strong>{label(person, tree)}</strong>
      <span>
        {evidence(person, tree)} {person.id}
      </span>
      {clear && (
        <button className="btn" onClick={clear}>
          Andere persoon kiezen
        </button>
      )}
      <details>
        <summary>Alle gegevens tonen zoals ze in het bestand staan</summary>
        <pre>{write([person])}</pre>
      </details>
    </div>
  )
}

function Inspect({ tree, apply }: { tree: Dataset; apply: Change }) {
  const [fixed, setFixed] = useState<Dataset>()
  return (
    <>
      <h2>Bestandscontrole</h2>
      <p>
        {number.format(tree.lines)} regels · {number.format(tree.families.length)} gezinnen ·{' '}
        {number.format(tree.records.filter((item) => item.tag === 'SOUR').length)} bronnen
      </p>
      <div className="wk-note">
        <strong>
          {tree.issueCount
            ? number.format(tree.issueCount) + (tree.issueCount === 1 ? ' aandachtspunt' : ' aandachtspunten')
            : 'Dit bestand ziet er goed uit. We vonden geen problemen.'}
        </strong>
        <p>
          We keken na of het bestand correct is opgebouwd, of er geen nummers dubbel voorkomen en of alle
          koppelingen tussen personen, gezinnen en bronnen kloppen.
        </p>
        {!!tree.issues.length && (
          <details open>
            <summary>Bekijk de meldingen (maximaal 200)</summary>
            <ol>
              {tree.issues.map((issue, i) => (
                <li key={i}>
                  {issue.blocking && <b>Eerst op te lossen · </b>}Regel {issue.line} — {issue.message}
                </li>
              ))}
            </ol>
          </details>
        )}
        {!!tree.extensions.size && (
          <details>
            <summary>
              Technische details: eigen velden van het programma dat dit bestand maakte (
              {tree.extensions.size})
            </summary>
            <p>
              {Array.from(tree.extensions, ([key, count]) => key + ' × ' + number.format(count)).join(' · ')}
            </p>
          </details>
        )}
        {tree.canRepair &&
          (!fixed ? (
            <button className="btn" onClick={() => setFixed(repair(tree))}>
              Ontbrekende gezinskoppelingen opsporen
            </button>
          ) : fixed.lines === tree.lines ? (
            <p>Er ontbreekt niets. U hoeft niets aan te vullen.</p>
          ) : (
            <button
              className="btn primary"
              onClick={() => apply(() => fixed, 'Ontbrekende regels aangevuld')}
            >
              {fixed.lines - tree.lines} ontbrekende regels aanvullen
            </button>
          ))}
      </div>
      <h3>Personen in dit bestand</h3>
      <People tree={tree} />
    </>
  )
}

function MatchList({
  tree,
  other,
  choose,
}: {
  tree: Dataset
  other?: Dataset
  choose?: (a: Field, b: Field) => void
}) {
  const { matches, truncated } = useMemo(() => candidates(tree, other), [tree, other])
  const [limit, setLimit] = useState(8)
  return (
    <>
      <h3>
        Mogelijke overeenkomsten ({matches.length}
        {truncated ? '+' : ''})
      </h3>
      <p>
        Deze personen hebben dezelfde unieke code, of dezelfde naam en geboortedatum. Dat is nog geen bewijs:
        vergelijk ze één voor één.
      </p>
      {matches.slice(0, limit).map(({ left, right, reason }, index) => (
        <div className="wk-match" key={index}>
          <strong>{reason}</strong>
          <div className="wk-pair">
            <PersonBox tree={tree} person={left} />
            <PersonBox tree={other ?? tree} person={right} />
          </div>
          {choose && left.id && right.id && (
            <button className="btn" onClick={() => choose(left, right)}>
              Vergelijken <ArrowRight size={16} />
            </button>
          )}
        </div>
      ))}
      {matches.length > limit && (
        <button className="btn" onClick={() => setLimit(limit + 8)}>
          Meer tonen
        </button>
      )}
      {truncated && (
        <p>Er zijn er nog meer. We tonen de eerste 500 paren, en hoogstens 20 personen per naam.</p>
      )}
    </>
  )
}

function Compare({ tree, apply }: { tree: Dataset; apply: Change }) {
  const [other, setOther] = useState<Dataset>()
  const [name, setName] = useState('')
  if (!other)
    return (
      <>
        <ChooseFile
          title="Open een tweede bestand"
          onLoad={(data, filename) => {
            setOther(data)
            setName(filename)
          }}
        />
        <button
          className="btn"
          onClick={() => {
            setOther(parse(example.replace('12 MAY 1874', '23 JUN 1878').replace('Lokeren', 'Gent')))
            setName('Oude kopie.ged')
          }}
        >
          Proberen met een voorbeeldbestand
        </button>
      </>
    )
  return (
    <>
      <h2>{name}</h2>
      <p>
        Tweede bestand · GEDCOM {other.version} · {other.people.length} personen · {other.families.length}{' '}
        gezinnen · {other.issueCount} meldingen
      </p>
      <p>
        Als u combineert, komen de {other.people.length} personen uit het tweede bestand bij uw eerste
        bestand. Ze krijgen nieuwe nummers. Wie in beide bestanden stond, staat er daarna twee keer in: los
        dat op bij Samenvoegen.
      </p>
      <div className="wk-actions">
        <button
          className="btn primary"
          disabled={other.blocked || tree.blocked}
          onClick={() => apply(() => combine(tree, other), 'Bestanden gecombineerd')}
        >
          Stambomen combineren
        </button>
        <button className="btn" onClick={() => setOther(undefined)}>
          Een ander bestand kiezen
        </button>
      </div>
      <MatchList tree={tree} other={other} />
    </>
  )
}

function Identity({ tree, apply, split }: { tree: Dataset; apply: Change; split: boolean }) {
  const [a, setA] = useState<Field>()
  const [b, setB] = useState<Field>()
  if (!a)
    return (
      <>
        <h2>{split ? 'Welke fiche bevat twee personen?' : 'Dubbele personen samenvoegen'}</h2>
        {split && (
          <p>
            Soms zijn twee naamgenoten per vergissing één persoon geworden. Kies die persoon: daarna verdeelt
            u de gegevens.
          </p>
        )}
        {!split && (
          <MatchList
            tree={tree}
            choose={(left, right) => {
              setA(left)
              setB(right)
            }}
          />
        )}
        <h3>{split ? 'Kies de persoon' : 'Of kies zelf twee personen'}</h3>
        <People tree={tree} choose={setA} />
      </>
    )
  if (split) return <SplitPerson tree={tree} person={a} apply={apply} reset={() => setA(undefined)} />
  return (
    <>
      <h2>{b ? 'Is dit dezelfde persoon?' : 'Kies de tweede persoon'}</h2>
      <div className="wk-pair">
        <PersonBox
          tree={tree}
          person={a}
          clear={() => {
            setA(undefined)
            setB(undefined)
          }}
        />
        {b && <PersonBox tree={tree} person={b} clear={() => setB(undefined)} />}
      </div>
      {b ? (
        <>
          <p>
            Vergelijk de ouders, partners, datums en plaatsen. Voegt u samen, dan blijft één persoon over met
            de gegevens van beide. Alles wat naar {label(b, tree)} ({b.id}) verwees, verwijst daarna naar{' '}
            {label(a, tree)} ({a.id}). Feiten kunnen dan dubbel voorkomen: kijk dat nadien na. Vergist u zich?
            Kies dan bovenaan Ongedaan maken.
          </p>
          <div className="wk-actions">
            <button
              className="btn primary"
              onClick={() => apply(() => mergePeople(tree, a.id, b.id), 'Personen samengevoegd')}
            >
              Ja, dit is dezelfde persoon: samenvoegen
            </button>
            <button
              className="btn"
              onClick={() => {
                setA(undefined)
                setB(undefined)
              }}
            >
              Nee, dit zijn twee personen
            </button>
          </div>
        </>
      ) : (
        <People tree={tree} choose={setB} omit={a} />
      )}
    </>
  )
}

function SplitPerson({
  tree,
  person,
  apply,
  reset,
}: {
  tree: Dataset
  person: Field
  apply: Change
  reset: () => void
}) {
  const [name, setName] = useState('')
  const [chosen, setChosen] = useState(new Set<number>())
  return (
    <>
      <h2>Gegevens verdelen</h2>
      <PersonBox tree={tree} person={person} clear={reset} />
      <label>
        Naam van de tweede persoon
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Marie /De Wilde/"
        />
        <small>Zet de familienaam tussen schuine strepen. Zo noteert GEDCOM een naam.</small>
      </label>
      <p>
        Vink aan wat bij de tweede persoon hoort. Wat u niet aanvinkt, blijft bij de eerste. Koppelingen met
        een gezin verhuizen mee. Is de eerste persoon als privé of levend gemerkt, dan geldt dat ook voor de
        tweede.
      </p>
      {person.children.map((item, index) => {
        const locked =
          ['_LIVING', '_LIV', '_PRIVATE', 'RESN'].includes(item.tag) || item === first(person, 'NAME')
        return (
          <label className="wk-check" key={index}>
            <input
              type="checkbox"
              disabled={locked}
              checked={chosen.has(index)}
              onChange={(event) => {
                const next = new Set(chosen)
                if (event.target.checked) next.add(index)
                else next.delete(index)
                setChosen(next)
              }}
            />
            <span>{write([item]).replace(/^\d+ /gm, '').trim()}</span>
          </label>
        )
      })}
      <button
        disabled={!name.trim() || !chosen.size}
        className="btn primary"
        onClick={() => apply(() => splitPerson(tree, person.id, name, chosen), 'Persoon opgesplitst')}
      >
        Opsplitsen in twee personen
      </button>
      {(!name.trim() || !chosen.size) && (
        <small>Vul eerst een naam in en vink minstens één gegeven aan.</small>
      )}
    </>
  )
}

function PrivateCopy({ children }: { children: ReactNode }) {
  const [checked, setChecked] = useState(false)
  return (
    <div className="wk-note">
      <label className="wk-check">
        <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
        <span>
          Ik begrijp dat dit bestand gegevens over levende personen en privénotities kan bevatten. Ik gebruik
          het voor eigen onderzoek en deel het niet zomaar. Foto’s en scans zitten er niet in.
        </span>
      </label>
      {checked && <div className="wk-actions">{children}</div>}
    </div>
  )
}

function Branch({ tree }: { tree: Dataset }) {
  const [start, setStart] = useState<Field>()
  const [direction, setDirection] = useState<Direction>('ancestors')
  const [depth, setDepth] = useState(3)
  const [partners, setPartners] = useState(true)
  const only = useMemo(
    () => (start ? branch(tree, start.id, direction, depth, partners) : new Set<string>()),
    [tree, start, direction, depth, partners],
  )
  if (!start)
    return (
      <>
        <h2>Bij wie begint de tak?</h2>
        <People tree={tree} choose={setStart} />
      </>
    )
  const remaining = tree.people.filter((person) => person.id && !only.has(person.id))
  function copy(ids: Set<string>, name: string) {
    const result = extract(tree, ids)
    download(convert(result).text, name)
  }
  return (
    <>
      <h2>Familietak opslaan</h2>
      <PersonBox tree={tree} person={start} clear={() => setStart(undefined)} />
      <div className="wk-pair">
        <label>
          Richting
          <select value={direction} onChange={(event) => setDirection(event.target.value as Direction)}>
            <option value="ancestors">Voorouders</option>
            <option value="descendants">Nakomelingen</option>
            <option value="connected">Iedereen die verwant is</option>
          </select>
        </label>
        <label>
          Hoeveel generaties ver?
          <select value={depth} onChange={(event) => setDepth(Number(event.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, Infinity].map((n) => (
              <option value={n} key={n}>
                {isFinite(n) ? n : 'Onbeperkt'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="wk-check">
        <input type="checkbox" checked={partners} onChange={(event) => setPartners(event.target.checked)} />
        Ook de partners meenemen
      </label>
      <h3>{number.format(only.size)} personen in deze tak</h3>
      <p>
        U maakt een kopie: uw eerste bestand blijft volledig. Koppelingen naar personen buiten deze tak vallen
        in de kopie weg. Bronnen die bij beide delen horen, gaan mee. Personen zonder nummer in het bestand
        kunnen we niet meenemen.
      </p>
      <PrivateCopy key={[start.id, direction, depth, partners].join('/')}>
        <button className="btn primary" onClick={() => copy(only, 'familietak.ged')}>
          <Download size={18} />
          Deze tak downloaden
        </button>
        {remaining.length > 0 && (
          <button
            className="btn"
            onClick={() => copy(new Set(remaining.map((person) => person.id)), 'overige-personen.ged')}
          >
            De overige {remaining.length} personen downloaden
          </button>
        )}
      </PrivateCopy>
      <People tree={tree} only={only} />
    </>
  )
}

function Export({ tree }: { tree: Dataset }) {
  const [target, setTarget] = useState(tree.version.startsWith('7') ? '7.0' : '5.5.1')
  const [result, setResult] = useState<ReturnType<typeof convert>>()
  return (
    <>
      <h2>Opslaan of omzetten</h2>
      <p>
        Hier downloadt u het bestand met al uw wijzigingen. Het komt in uw map Downloads. U kunt het daarna
        openen in uw stamboomprogramma of inlezen in Patroniem.
      </p>
      <label>
        In welke versie van GEDCOM?
        <select
          value={target}
          onChange={(event) => {
            setTarget(event.target.value)
            setResult(undefined)
          }}
        >
          <option value="7.0">GEDCOM 7.0 · de nieuwste versie</option>
          <option value="5.5.1">GEDCOM 5.5.1 · werkt met bijna elk programma</option>
        </select>
      </label>
      <p>
        Twijfelt u? Kies de versie waarin het bestand al stond: die is vooraf gekozen. Kiest u een andere
        versie, dan passen we de kop van het bestand, lange tekstregels en gedeelde notities aan. Kijk het
        resultaat na in uw stamboomprogramma en bewaar altijd ook het oorspronkelijke bestand.
      </p>
      <button className="btn" onClick={() => setResult(convert(tree, target))}>
        Bestand klaarmaken
      </button>
      {result && (
        <>
          <h3>
            GEDCOM {target} · {number.format(tree.people.length)} personen
          </h3>
          {result.warnings.size > 0 && (
            <p>
              Deze velden bestaan niet in elke GEDCOM-versie. Kijk ze na in uw stamboomprogramma:{' '}
              {Array.from(result.warnings, ([tag, count]) => tag + ' (' + count + ')').join(', ')}.
            </p>
          )}
          <PrivateCopy>
            <button
              className="btn primary"
              onClick={() => download(result.text, 'patroniem-' + target + '.ged')}
            >
              <Download size={18} />
              Bestand downloaden
            </button>
          </PrivateCopy>
        </>
      )}
    </>
  )
}

export default function Workshop() {
  const [tree, setTree] = useState<Dataset>()
  const [previous, setPrevious] = useState<Dataset[]>([])
  const [task, setTask] = useState<Task>('inspect')
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(!!document.getElementById('private-archive'))
  const [archiveError, setArchiveError] = useState(false)
  useEffect(() => {
    const source = document.getElementById('private-archive')
    if (!source) return
    loadArchive(source)
      .then((data) => {
        load(data, 'Privéarchief')
        show('browse')
      })
      .catch(() => setArchiveError(true))
      .finally(() => setLoading(false))
  }, [])
  if (loading) return <p role="status">Even geduld, het privéarchief wordt geopend…</p>
  if (archiveError)
    return (
      <p role="alert">
        Het privéarchief is niet goed aangekomen. Sluit dit tabblad en open het archief opnieuw vanuit Beheer.
      </p>
    )
  function show(next: Task) {
    setTask(next)
    setMessage('')
    setError('')
  }
  function load(data: Dataset, filename: string) {
    setName(filename)
    setTree(data)
    setPrevious([])
    show('inspect')
  }
  function apply(build: () => Dataset, description: string) {
    if (!tree) return
    let next: Dataset
    try {
      next = build()
    } catch (issue) {
      setError(errorText(issue))
      return
    }
    setPrevious([...previous.slice(-4), tree])
    setTree(next)
    setRevision(revision + 1)
    show('inspect')
    setMessage(
      description +
        '. Vergeet niet uw bijgewerkte bestand te downloaden via ‘Opslaan of omzetten’. Vergist u zich? Kies Ongedaan maken.',
    )
  }
  function undo() {
    setTree(previous.at(-1))
    setPrevious(previous.slice(0, -1))
    setRevision(revision + 1)
    show('inspect')
    setMessage('Laatste wijziging ongedaan gemaakt.')
  }
  return (
    <section className="wk">
      <h1>GEDCOM-werkplaats</h1>
      <p className="wk-lead">
        <LockKeyhole size={18} />
        Een veilige oefenruimte voor stamboombestanden. Uw bestand blijft op deze computer en wordt nergens
        naartoe gestuurd. Wijzigingen bewaart u zelf: download het bestand voor u deze pagina sluit.
      </p>
      {!tree ? (
        <div className="wk-start">
          <div>
            <ChooseFile title="Open uw stamboom" onLoad={load} />
            <button className="btn" onClick={() => load(parse(example), 'Familie Lindendael.ged')}>
              <FilePlus2 size={18} />
              Probeer een voorbeeldbestand
            </button>
          </div>
          <div className="wk-tasks">
            {Object.values(tasks).map(({ title, description, icon: Icon }) => (
              <div key={title}>
                <Icon size={22} strokeWidth={1.7} />
                <div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="wk-bar">
            <div>
              <strong>{name}</strong>
              <p>
                GEDCOM {tree.version} · {number.format(tree.people.length)} personen
              </p>
            </div>
            <div className="wk-actions">
              {previous.length > 0 && (
                <button className="btn" onClick={undo}>
                  <Undo2 size={17} />
                  Ongedaan maken
                </button>
              )}
              <button
                className="btn"
                onClick={() => {
                  if (
                    previous.length &&
                    !window.confirm(
                      'U hebt wijzigingen die u nog niet hebt gedownload. Als u het bestand sluit, gaan ze verloren. Toch sluiten?',
                    )
                  )
                    return
                  setTree(undefined)
                  setPrevious([])
                  setName('')
                  show('inspect')
                }}
              >
                <X size={17} />
                Bestand sluiten
              </button>
            </div>
          </div>
          <div className="wk-work">
            <nav aria-label="Wat wilt u doen met dit bestand?">
              {(Object.keys(tasks) as Task[]).map((key) => {
                const { icon: Icon, title } = tasks[key]
                return (
                  <button
                    key={key}
                    aria-current={key === task ? 'page' : undefined}
                    disabled={tree.blocked && key !== 'inspect' && key !== 'compare'}
                    onClick={() => show(key)}
                  >
                    <Icon size={18} />
                    {title}
                  </button>
                )
              })}
            </nav>
            <div className="card wk-content" key={revision}>
              {message && (
                <p role="status">
                  <Check size={18} />
                  {message}
                </p>
              )}
              {error && <p role="alert">{error}</p>}
              {task === 'browse' && <Research dataset={tree} />}
              {task === 'inspect' && <Inspect tree={tree} apply={apply} />}
              {task === 'compare' && <Compare tree={tree} apply={apply} />}
              {task === 'branch' && <Branch tree={tree} />}
              {task === 'merge' && <Identity tree={tree} apply={apply} split={false} />}
              {task === 'split' && <Identity tree={tree} apply={apply} split />}
              {task === 'export' && <Export tree={tree} />}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
