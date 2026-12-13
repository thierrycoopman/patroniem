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
import { workshop } from './nl.ts'
import './workshop.css'

const tasks = {
  browse: { ...workshop.tasks.browse, icon: Users },
  inspect: { ...workshop.tasks.inspect, icon: FileCheck2 },
  compare: { ...workshop.tasks.compare, icon: GitCompare },
  branch: { ...workshop.tasks.branch, icon: GitFork },
  merge: { ...workshop.tasks.merge, icon: Merge },
  split: { ...workshop.tasks.split, icon: Split },
  export: { ...workshop.tasks.export, icon: Download },
}
type Task = keyof typeof tasks
type Change = (build: () => Dataset, description: string) => void
const number = new Intl.NumberFormat('nl-BE')
const errorText = (error: unknown) => (error instanceof Error ? error.message : workshop.failed)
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
      <p>{workshop.file.dropHint}</p>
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
        {busy ? workshop.file.reading : workshop.file.choose}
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
        aria-label={workshop.people.searchLabel}
        placeholder={workshop.people.searchPlaceholder}
        value={query}
        onChange={(event) => {
          setPage(0)
          setQuery(event.target.value)
        }}
      />
      {!rows.length && <p role="status">{workshop.people.noResults}</p>}
      {rows.slice(current * 8, current * 8 + 8).map((person) => {
        const row = (
          <>
            <strong>{label(person, tree)}</strong>
            <span>{evidence(person, tree)}</span>
            <small>{person.id || workshop.people.line(person.line)}</small>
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
            {workshop.people.previous}
          </button>
          <span>{workshop.people.pageOf(current + 1, pages)}</span>
          <button className="btn" disabled={current + 1 === pages} onClick={() => setPage(current + 1)}>
            {workshop.people.next}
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
          {workshop.people.chooseOther}
        </button>
      )}
      <details>
        <summary>{workshop.people.showRaw}</summary>
        <pre>{write([person])}</pre>
      </details>
    </div>
  )
}

function Inspect({ tree, apply }: { tree: Dataset; apply: Change }) {
  const [fixed, setFixed] = useState<Dataset>()
  return (
    <>
      <h2>{workshop.inspect.heading}</h2>
      <p>
        {workshop.inspect.summary(
          tree.lines,
          tree.families.length,
          tree.records.filter((item) => item.tag === 'SOUR').length,
        )}
      </p>
      <div className="wk-note">
        <strong>
          {tree.issueCount ? workshop.inspect.issues(tree.issueCount) : workshop.inspect.noIssues}
        </strong>
        <p>{workshop.inspect.whatWasChecked}</p>
        {!!tree.issues.length && (
          <details open>
            <summary>{workshop.inspect.showIssues}</summary>
            <ol>
              {tree.issues.map((issue, i) => (
                <li key={i}>
                  {issue.blocking && <b>{workshop.inspect.blocking}</b>}
                  {workshop.inspect.issue(issue.line, issue.message)}
                </li>
              ))}
            </ol>
          </details>
        )}
        {!!tree.extensions.size && (
          <details>
            <summary>{workshop.inspect.extensions(tree.extensions.size)}</summary>
            <p>
              {Array.from(tree.extensions, ([key, count]) => key + ' × ' + number.format(count)).join(' · ')}
            </p>
          </details>
        )}
        {tree.canRepair &&
          (!fixed ? (
            <button className="btn" onClick={() => setFixed(repair(tree))}>
              {workshop.inspect.findMissingLinks}
            </button>
          ) : fixed.lines === tree.lines ? (
            <p>{workshop.inspect.nothingMissing}</p>
          ) : (
            <button className="btn primary" onClick={() => apply(() => fixed, workshop.done.repaired)}>
              {workshop.inspect.addMissingLines(fixed.lines - tree.lines)}
            </button>
          ))}
      </div>
      <h3>{workshop.inspect.peopleHeading}</h3>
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
      <h3>{workshop.matches.heading(matches.length, truncated)}</h3>
      <p>{workshop.matches.intro}</p>
      {matches.slice(0, limit).map(({ left, right, reason }, index) => (
        <div className="wk-match" key={index}>
          <strong>{reason}</strong>
          <div className="wk-pair">
            <PersonBox tree={tree} person={left} />
            <PersonBox tree={other ?? tree} person={right} />
          </div>
          {choose && left.id && right.id && (
            <button className="btn" onClick={() => choose(left, right)}>
              {workshop.matches.compare} <ArrowRight size={16} />
            </button>
          )}
        </div>
      ))}
      {matches.length > limit && (
        <button className="btn" onClick={() => setLimit(limit + 8)}>
          {workshop.matches.showMore}
        </button>
      )}
      {truncated && <p>{workshop.matches.truncated}</p>}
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
          title={workshop.compare.openSecond}
          onLoad={(data, filename) => {
            setOther(data)
            setName(filename)
          }}
        />
        <button
          className="btn"
          onClick={() => {
            setOther(parse(example.replace('12 MAY 1874', '23 JUN 1878').replace('Lokeren', 'Gent')))
            setName(workshop.compare.exampleName)
          }}
        >
          {workshop.compare.tryExample}
        </button>
      </>
    )
  return (
    <>
      <h2>{name}</h2>
      <p>
        {workshop.compare.summary(
          other.version,
          other.people.length,
          other.families.length,
          other.issueCount,
        )}
      </p>
      <p>{workshop.compare.explanation(other.people.length)}</p>
      <div className="wk-actions">
        <button
          className="btn primary"
          disabled={other.blocked || tree.blocked}
          onClick={() => apply(() => combine(tree, other), workshop.done.combined)}
        >
          {workshop.compare.combine}
        </button>
        <button className="btn" onClick={() => setOther(undefined)}>
          {workshop.compare.chooseOther}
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
        <h2>{split ? workshop.split.heading : workshop.merge.heading}</h2>
        {split && <p>{workshop.split.intro}</p>}
        {!split && (
          <MatchList
            tree={tree}
            choose={(left, right) => {
              setA(left)
              setB(right)
            }}
          />
        )}
        <h3>{split ? workshop.split.choosePerson : workshop.merge.chooseTwo}</h3>
        <People tree={tree} choose={setA} />
      </>
    )
  if (split) return <SplitPerson tree={tree} person={a} apply={apply} reset={() => setA(undefined)} />
  return (
    <>
      <h2>{b ? workshop.merge.samePerson : workshop.merge.chooseSecond}</h2>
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
          <p>{workshop.merge.explanation(label(b, tree), b.id, label(a, tree), a.id)}</p>
          <div className="wk-actions">
            <button
              className="btn primary"
              onClick={() => apply(() => mergePeople(tree, a.id, b.id), workshop.done.merged)}
            >
              {workshop.merge.confirm}
            </button>
            <button
              className="btn"
              onClick={() => {
                setA(undefined)
                setB(undefined)
              }}
            >
              {workshop.merge.decline}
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
      <h2>{workshop.split.divideHeading}</h2>
      <PersonBox tree={tree} person={person} clear={reset} />
      <label>
        {workshop.split.secondName}
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={workshop.split.secondNamePlaceholder}
        />
        <small>{workshop.split.secondNameHint}</small>
      </label>
      <p>{workshop.split.explanation}</p>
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
        onClick={() => apply(() => splitPerson(tree, person.id, name, chosen), workshop.done.split)}
      >
        {workshop.split.submit}
      </button>
      {(!name.trim() || !chosen.size) && <small>{workshop.split.incomplete}</small>}
    </>
  )
}

function PrivateCopy({ children }: { children: ReactNode }) {
  const [checked, setChecked] = useState(false)
  return (
    <div className="wk-note">
      <label className="wk-check">
        <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
        <span>{workshop.privateCopy}</span>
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
        <h2>{workshop.branch.chooseStart}</h2>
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
      <h2>{workshop.branch.heading}</h2>
      <PersonBox tree={tree} person={start} clear={() => setStart(undefined)} />
      <div className="wk-pair">
        <label>
          {workshop.branch.direction}
          <select value={direction} onChange={(event) => setDirection(event.target.value as Direction)}>
            <option value="ancestors">{workshop.branch.ancestors}</option>
            <option value="descendants">{workshop.branch.descendants}</option>
            <option value="connected">{workshop.branch.connected}</option>
          </select>
        </label>
        <label>
          {workshop.branch.depth}
          <select value={depth} onChange={(event) => setDepth(Number(event.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, Infinity].map((n) => (
              <option value={n} key={n}>
                {isFinite(n) ? n : workshop.branch.unlimited}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="wk-check">
        <input type="checkbox" checked={partners} onChange={(event) => setPartners(event.target.checked)} />
        {workshop.branch.includePartners}
      </label>
      <h3>{workshop.branch.size(only.size)}</h3>
      <p>{workshop.branch.explanation}</p>
      <PrivateCopy key={[start.id, direction, depth, partners].join('/')}>
        <button className="btn primary" onClick={() => copy(only, 'familietak.ged')}>
          <Download size={18} />
          {workshop.branch.download}
        </button>
        {remaining.length > 0 && (
          <button
            className="btn"
            onClick={() => copy(new Set(remaining.map((person) => person.id)), 'overige-personen.ged')}
          >
            {workshop.branch.downloadOthers(remaining.length)}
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
      <h2>{workshop.export.heading}</h2>
      <p>{workshop.export.intro}</p>
      <label>
        {workshop.export.version}
        <select
          value={target}
          onChange={(event) => {
            setTarget(event.target.value)
            setResult(undefined)
          }}
        >
          <option value="7.0">{workshop.export.version7}</option>
          <option value="5.5.1">{workshop.export.version551}</option>
        </select>
      </label>
      <p>{workshop.export.versionHint}</p>
      <button className="btn" onClick={() => setResult(convert(tree, target))}>
        {workshop.export.prepare}
      </button>
      {result && (
        <>
          <h3>{workshop.versionAndPeople(target, tree.people.length)}</h3>
          {result.warnings.size > 0 && (
            <p>
              {workshop.export.warnings(
                Array.from(result.warnings, ([tag, count]) => tag + ' (' + count + ')').join(', '),
              )}
            </p>
          )}
          <PrivateCopy>
            <button
              className="btn primary"
              onClick={() => download(result.text, 'patroniem-' + target + '.ged')}
            >
              <Download size={18} />
              {workshop.export.download}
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
        load(data, workshop.archive.name)
        show('browse')
      })
      .catch(() => setArchiveError(true))
      .finally(() => setLoading(false))
  }, [])
  if (loading) return <p role="status">{workshop.archive.opening}</p>
  if (archiveError) return <p role="alert">{workshop.archive.damaged}</p>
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
    setMessage(workshop.applied(description))
  }
  function undo() {
    setTree(previous.at(-1))
    setPrevious(previous.slice(0, -1))
    setRevision(revision + 1)
    show('inspect')
    setMessage(workshop.undone)
  }
  return (
    <section className="wk">
      {/* While a family is being browsed, the person or search page inside it is the one main heading. */}
      {tree && task === 'browse' ? <p className="wk-title">{workshop.title}</p> : <h1>{workshop.title}</h1>}
      <p className="wk-lead">
        <LockKeyhole size={18} />
        {workshop.lead}
      </p>
      {!tree ? (
        <div className="wk-start">
          <div>
            <ChooseFile title={workshop.start.openTree} onLoad={load} />
            <button className="btn" onClick={() => load(parse(example), workshop.start.exampleName)}>
              <FilePlus2 size={18} />
              {workshop.start.tryExample}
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
              <p>{workshop.versionAndPeople(tree.version, tree.people.length)}</p>
            </div>
            <div className="wk-actions">
              {previous.length > 0 && (
                <button className="btn" onClick={undo}>
                  <Undo2 size={17} />
                  {workshop.undo}
                </button>
              )}
              <button
                className="btn"
                onClick={() => {
                  if (previous.length && !window.confirm(workshop.file.confirmClose)) return
                  setTree(undefined)
                  setPrevious([])
                  setName('')
                  show('inspect')
                }}
              >
                <X size={17} />
                {workshop.file.close}
              </button>
            </div>
          </div>
          <div className="wk-work">
            <nav aria-label={workshop.tasksLabel}>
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
