import { useEffect, useRef, useState } from 'react'
import * as t from '../locales/index.ts'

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

async function request<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/users' + path, {
    cache: 'no-store',
    signal,
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (!response.ok) throw Error()
  return response.json()
}

export function Users() {
  const [users, setUsers] = useState<User[]>()
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const summary = useRef<HTMLParagraphElement>(null)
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
    } catch {
      if (signal?.aborted) return
      setUsers(undefined)
      setListError(copy.loadError)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal)
    })
    return () => controller.abort()
  }, [])

  async function bulk(mode: 'preview' | 'commit') {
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
        await load()
      }
    } catch {
      setRows([])
      setError(mode === 'preview' ? copy.previewError : copy.commitError)
    } finally {
      setBusy(false)
    }
  }

  async function disable(email: string) {
    if (!window.confirm(copy.confirm(email))) return
    setBusy(true)
    setNotice('')
    setListError('')
    try {
      await request('/disable', { email })
      setNotice(copy.disabled(email))
      setRows([])
      await load()
    } catch {
      setListError(copy.disableError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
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
      <button className="btn" disabled={busy || !text.trim() || !users} onClick={() => bulk('preview')}>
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
            <button className="btn primary" disabled={busy} onClick={() => bulk('commit')}>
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
              className="btn"
              disabled={busy}
              aria-label={copy.disableFor(user.email)}
              onClick={() => disable(user.email)}
            >
              {copy.disable}
            </button>
          )}
        </div>
      ))}
    </>
  )
}
