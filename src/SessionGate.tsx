import { Settings2 } from 'lucide-react'
import { lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Login, logout, type Session } from './Login'
import * as t from './locales/index.ts'
import { clearSavedDrafts } from './ui/drafts'

const Admin = lazy(() => import('./admin/Admin'))

export function SessionGate({
  initialSession,
  onSessionChange,
  onPublish,
}: {
  initialSession: Session | null | undefined
  onSessionChange: (session: Session) => void
  onPublish: () => void
}) {
  const [session, setSession] = useState<Session | undefined>(initialSession ?? undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const action = useRef(false)

  const check = useCallback(
    async (method: 'GET' | 'POST' | 'DELETE' = 'GET') => {
      pending.current?.abort()
      const controller = new AbortController()
      pending.current = controller
      try {
        const response = await fetch('/api/session', { method, signal: controller.signal })
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
          throw new Error(t.site.access.unavailable)
        }
        const result = (await response.json()) as Session
        if (controller.signal.aborted) return false
        setError('')
        setSession(result)
        onSessionChange(result)
        return true
      } catch {
        if (!controller.signal.aborted) setError(t.site.access.unavailable)
        return false
      } finally {
        if (pending.current === controller) pending.current = null
      }
    },
    [onSessionChange],
  )

  useEffect(() => {
    if (initialSession !== undefined && initialSession !== null) return
    const start = new AbortController()
    queueMicrotask(() => {
      if (!start.signal.aborted) void check()
    })
    return () => {
      start.abort()
      pending.current?.abort()
    }
  }, [check, initialSession])

  async function changeSession(method: 'POST' | 'DELETE') {
    if (action.current) return
    action.current = true
    setBusy(true)
    setError('')
    try {
      if ((await check(method)) && method === 'DELETE') window.location.assign('/')
    } finally {
      action.current = false
      setBusy(false)
    }
  }

  function signOut() {
    if (session?.magic) {
      if (action.current) return
      action.current = true
      setBusy(true)
      void logout().catch(() => {
        setError(t.login.error)
        action.current = false
        setBusy(false)
      })
      return
    }
    clearSavedDrafts()
    if (session?.local) void changeSession('DELETE')
    else window.location.assign('/cdn-cgi/access/logout')
  }

  if (!session) {
    return error ? (
      <section className="entry card">
        <p role="alert">{error}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError('')
            void check()
          }}
        >
          {t.site.shell.retry}
        </button>
      </section>
    ) : (
      <p role="status">{t.common.waiting}</p>
    )
  }

  if (session.magic && session.role !== 'admin') {
    return session.authenticated ? <p role="alert">{t.login.denied}</p> : <Login token={null} embedded />
  }
  if (!session.authenticated) {
    return (
      <section className="entry card">
        <Settings2 />
        <h1>{t.site.access.title}</h1>
        {session.local ? (
          <>
            <p>{t.site.access.localIntro}</p>
            <button
              type="button"
              className="btn primary"
              disabled={busy}
              onClick={() => void changeSession('POST')}
            >
              {t.site.access.openLocal}
            </button>
          </>
        ) : (
          <p>{t.site.access.adminsOnly}</p>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    )
  }
  return (
    <>
      <Admin
        onPublish={onPublish}
        archive={session.archive}
        usersEnabled={session.magic}
        signOut={signOut}
        leaving={busy}
      />
      {error && <p role="alert">{error}</p>}
    </>
  )
}

export function useInitialSession(skip: boolean) {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    if (skip) return
    const controller = new AbortController()
    void fetch('/api/session', { signal: controller.signal })
      .then(async (response) =>
        response.ok && response.headers.get('content-type')?.includes('application/json')
          ? ((await response.json()) as Session)
          : null,
      )
      .then((result) => {
        if (!controller.signal.aborted) setSession(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setSession(null)
      })
    return () => controller.abort()
  }, [skip])
  return [session, setSession] as const
}

export function LoginRedirect({
  session,
  loginToken,
  children,
}: {
  session: Session | null | undefined
  loginToken: string | null
  children: React.ReactNode
}) {
  const { pathname } = useLocation()
  if (loginToken) return <Login token={loginToken} />
  if (session?.magic && !session.authenticated && (session.inviteOnly || pathname === '/aanmelden'))
    return <Login token={null} />
  if (session?.magic && session.authenticated && pathname === '/aanmelden') return <Navigate to="/" replace />
  return children
}
