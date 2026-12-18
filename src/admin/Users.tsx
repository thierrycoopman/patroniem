import { useEffect, useRef, useState } from 'react'
import { apiRequest } from '../adminApi'
import * as t from '../locales/index.ts'
import { ConfirmDialog } from './ConfirmDialog'

const copy = t.users

type User = {
  email: string
  role: 'reader' | 'admin'
  status: 'invited' | 'active' | 'disabled'
}
type Row = {
  line: number
  email: string
  status: User['status'] | 'new' | 'invalid' | 'duplicate' | 'added'
}

const request = <T,>(path: string, body?: object, signal?: AbortSignal) =>
  apiRequest<T>('/api/users' + path, { payload: body, signal })

export function Users() {
  const [users, setUsers] = useState<User[]>()
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const summary = useRef<HTMLParagraphElement>(null)
  const running = useRef(false)
  const controller = useRef<AbortController | null>(null)
  const [confirmDisable, setConfirmDisable] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')
  const [notice, setNotice] = useState('')
  const count = rows.filter((row) => row.status === 'new').length
  const added = rows.filter((row) => row.status === 'added').length
  const preview = count ? copy.review : copy.none

  useEffect(() => {
    if (rows.length) summary.current?.focus()
  }, [rows])

  async function load(signal?: AbortSignal) {
    try {
      const result = await request<{ users: User[] }>('', undefined, signal)
      if (signal?.aborted) return
      setUsers(result.users)
      setListError('')
    } catch (reason) {
      if (signal?.aborted) return
      setUsers(undefined)
      setListError(reason instanceof Error && reason.message ? reason.message : copy.loadError)
    }
  }

  useEffect(() => {
    const start = new AbortController()
    controller.current = start
    queueMicrotask(() => {
      if (!start.signal.aborted) void load(start.signal)
    })
    return () => {
      start.abort()
      controller.current?.abort()
    }
  }, [])

  async function bulk(mode: 'preview' | 'commit') {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const submitted =
        mode === 'preview'
          ? text
          : rows
              .filter((row) => row.status === 'new')
              .map((row) => row.email)
              .join('\n')
      const result = await request<{ rows: Row[] }>('/bulk', { text: submitted, mode })
      setRows(result.rows)
      if (mode === 'commit') {
        setText('')
        await load(controller.current?.signal)
      }
    } catch (reason) {
      setRows([])
      setError(
        reason instanceof Error && reason.message
          ? reason.message
          : mode === 'preview'
            ? copy.previewError
            : copy.commitError,
      )
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  async function disable(email: string) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setNotice('')
    setListError('')
    try {
      await request('/disable', { email })
      setNotice(copy.disabled(email))
      setRows([])
      await load(controller.current?.signal)
    } catch (reason) {
      setListError(reason instanceof Error && reason.message ? reason.message : copy.disableError)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <ConfirmDialog
        open={!!confirmDisable}
        title={confirmDisable ? copy.confirm(confirmDisable) : ''}
        confirmLabel={copy.disable}
        onCancel={() => setConfirmDisable(undefined)}
        onConfirm={() => {
          const email = confirmDisable
          setConfirmDisable(undefined)
          if (email) void disable(email)
        }}
      />
      <h2>{copy.title}</h2>
      <h3>{copy.add}</h3>
      <p>{copy.instructions}</p>
      <label className="ad-field">
        {copy.label}
        <textarea
          rows={5}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setRows([])
            setError('')
          }}
        />
      </label>
      <button
        type="button"
        className="btn"
        disabled={busy || !text.trim() || !users}
        onClick={() => void bulk('preview')}
      >
        {copy.preview}
      </button>
      {error && <p role="alert">{error}</p>}
      {rows.length > 0 && (
        <>
          <p className="ad-note" role="status" tabIndex={-1} ref={summary}>
            {text ? preview : copy.summary(added)}
          </p>
          {rows.map((row) => (
            <div className="ad-paired" key={row.line}>
              <span>
                <small>
                  {copy.line} {row.line}
                </small>
                {row.email}
              </span>
              <strong>{copy.status[row.status]}</strong>
            </div>
          ))}
          {count > 0 && (
            <button type="button" className="btn primary" disabled={busy} onClick={() => void bulk('commit')}>
              {copy.commit(count)}
            </button>
          )}
        </>
      )}
      <h3>{copy.list}</h3>
      {listError && <p role="alert">{listError}</p>}
      {notice && <p role="status">{notice}</p>}
      {!users && !listError && <p role="status">{copy.loading}</p>}
      {users?.length === 0 && <p>{copy.empty}</p>}
      {users?.map((user) => (
        <div className="ad-paired" key={user.email}>
          <span>
            <strong>{user.email}</strong>
            <small>
              {copy.role[user.role]} · {copy.status[user.status]}
            </small>
          </span>
          {user.role === 'reader' && user.status !== 'disabled' && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              aria-label={copy.disableFor(user.email)}
              onClick={() => setConfirmDisable(user.email)}
            >
              {copy.disable}
            </button>
          )}
        </div>
      ))}
    </>
  )
}
