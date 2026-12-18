import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Download,
  FileCheck2,
  Users,
  FilePlus2,
  GitCompare,
  GitFork,
  LockKeyhole,
  Merge,
  Split,
  Undo2,
  X,
} from 'lucide-react'
import { formatWorkshopError, workshop } from '../../locales/nl/workshop.ts'
import { ConfirmDialog } from '../../ui/ConfirmDialog.tsx'
import Research from '../Research.tsx'
import { loadArchive } from '../archive.ts'
import { parse, type Dataset } from '../codec.ts'
import { example } from '../example.ts'
import { BranchPanel } from './BranchPanel.tsx'
import { ChooseFile } from './ChooseFile.tsx'
import { ComparePanel } from './ComparePanel.tsx'
import { ExportPanel } from './ExportPanel.tsx'
import { InspectPanel } from './InspectPanel.tsx'
import { MergeSplitPanel } from './MergeSplitPanel.tsx'
import type { Apply } from './types.ts'

const taskIcons = {
  browse: Users,
  inspect: FileCheck2,
  compare: GitCompare,
  branch: GitFork,
  merge: Merge,
  split: Split,
  export: Download,
}

type Task = keyof typeof taskIcons
const tasks = Object.keys(taskIcons) as Task[]
const undoLimit = 5

type Document = { tree: Dataset; name: string }

export function Workbench() {
  const [file, setFile] = useState<Document>()
  const [previous, setPrevious] = useState<Dataset[]>([])
  const [historyTruncated, setHistoryTruncated] = useState(false)
  const [task, setTask] = useState<Task>('inspect')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [archiveState, setArchiveState] = useState(() =>
    document.getElementById('private-archive') ? 'loading' : 'ready',
  )
  const [confirmingClose, setConfirmingClose] = useState(false)
  const archiveRequest = useRef<Promise<Dataset> | undefined>(undefined)
  const hasChanges = previous.length > 0 || historyTruncated

  useEffect(() => {
    const source = document.getElementById('private-archive')
    const pending = archiveRequest.current ?? (source && loadArchive(source))
    if (!pending) return
    archiveRequest.current = pending
    let active = true
    void pending.then(
      (tree) => {
        if (!active) return
        archiveRequest.current = undefined
        setFile({ tree, name: workshop.privateArchive })
        setTask(tree.blocked ? 'inspect' : 'browse')
        setArchiveState('ready')
      },
      (reason: unknown) => {
        if (!active) return
        archiveRequest.current = undefined
        setError(formatWorkshopError(reason, workshop.archiveError))
        setArchiveState('failed')
      },
    )
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!hasChanges) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasChanges])

  function show(next: Task) {
    setTask(next)
    setNotice('')
    setError('')
  }

  function load(tree: Dataset, name: string) {
    setFile({ tree, name })
    setPrevious([])
    setHistoryTruncated(false)
    show('inspect')
  }

  const apply: Apply = (build, description) => {
    if (!file) return false
    try {
      const next = build()
      const truncated = previous.length === undoLimit
      if (truncated) setHistoryTruncated(true)
      setPrevious([...previous.slice(1 - undoLimit), file.tree])
      setFile({ ...file, tree: next })
      if (next.blocked && task !== 'compare') setTask('inspect')
      setError('')
      setNotice(workshop.statusAfterEdit(description) + (truncated ? ' ' + workshop.undoTruncated : ''))
      return true
    } catch (reason) {
      setError(formatWorkshopError(reason))
      return false
    }
  }

  function undo() {
    const tree = previous.at(-1)
    if (!file || !tree) return
    setFile({ ...file, tree })
    setPrevious(previous.slice(0, -1))
    if (tree.blocked && task !== 'compare') setTask('inspect')
    setError('')
    setNotice(
      workshop.lastChangeUndone +
        (previous.length === 1 && historyTruncated ? ' ' + workshop.earlierChangesRemain : ''),
    )
  }

  function finishClose() {
    setConfirmingClose(false)
    setFile(undefined)
    setPrevious([])
    setHistoryTruncated(false)
    show('inspect')
  }

  function close() {
    if (hasChanges) {
      setConfirmingClose(true)
      return
    }
    finishClose()
  }

  function openExample() {
    try {
      load(parse(example), workshop.exampleFilename)
    } catch (reason) {
      setError(formatWorkshopError(reason))
    }
  }

  return (
    <section className="wk">
      <ConfirmDialog
        open={confirmingClose}
        title={workshop.confirmClose}
        confirmLabel={workshop.close}
        cancelLabel={workshop.identity.cancel}
        onCancel={() => setConfirmingClose(false)}
        onConfirm={finishClose}
      />
      <h1>{workshop.title}</h1>
      <p className="wk-lead">
        <LockKeyhole size={18} />
        {workshop.privacyLead}
      </p>
      {file && (
        <div className="wk-bar">
          <div>
            <strong>{file.name}</strong>
            <p>{workshop.fileSummary(file.tree.version, file.tree.people.length)}</p>
          </div>
          <div className="wk-actions">
            <button type="button" className="btn" aria-disabled={!previous.length} onClick={undo}>
              <Undo2 size={17} />
              {workshop.undo}
            </button>
            <button type="button" className="btn" onClick={close}>
              <X size={17} />
              {workshop.close}
            </button>
          </div>
        </div>
      )}
      <p className="wk-status" role="status">
        {notice && (
          <>
            <Check size={18} />
            {notice}
          </>
        )}
        {archiveState === 'loading' && workshop.loadingArchive}
      </p>
      {error && <p role="alert">{error}</p>}
      {archiveState === 'ready' &&
        (file ? (
          <div className="wk-work">
            <nav aria-label={workshop.toolNavigation}>
              {tasks.map((key) => {
                const Icon = taskIcons[key]
                return (
                  <button
                    key={key}
                    type="button"
                    aria-current={key === task ? 'page' : undefined}
                    disabled={file.tree.blocked && key !== 'inspect' && key !== 'compare'}
                    onClick={() => show(key)}
                  >
                    <Icon size={18} />
                    {workshop.tasks[key].title}
                  </button>
                )
              })}
            </nav>
            <div className="card wk-content">
              {task === 'browse' && <Research dataset={file.tree} />}
              {task === 'inspect' && <InspectPanel tree={file.tree} apply={apply} />}
              {task === 'compare' && <ComparePanel tree={file.tree} apply={apply} />}
              {task === 'branch' && <BranchPanel tree={file.tree} filename={file.name} />}
              {(task === 'merge' || task === 'split') && (
                <MergeSplitPanel key={task} tree={file.tree} apply={apply} split={task === 'split'} />
              )}
              {task === 'export' && <ExportPanel tree={file.tree} filename={file.name} />}
            </div>
          </div>
        ) : (
          <div className="wk-start">
            <div>
              <ChooseFile title={workshop.openTree} onLoad={load} />
              <button type="button" className="btn" onClick={openExample}>
                <FilePlus2 size={18} />
                {workshop.openExample}
              </button>
            </div>
            <div className="wk-tasks">
              {tasks.map((key) => {
                const Icon = taskIcons[key]
                const { title, description } = workshop.tasks[key]
                return (
                  <div key={key}>
                    <Icon size={22} strokeWidth={1.7} />
                    <div>
                      <strong>{title}</strong>
                      <p>{description}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
    </section>
  )
}
