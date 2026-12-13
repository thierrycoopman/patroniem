import { useState } from 'react'
import { TreeDeciduous } from 'lucide-react'
import * as t from './locales/index.ts'

const copy = t.login
export type Session = {
  role?: 'admin' | 'editor' | 'reader' | 'guest'
  magic?: boolean
  inviteOnly?: boolean
  authenticated: boolean
  archive?: boolean
  local: boolean
}
export async function logout() {
  const response = await fetch('/api/session', { method: 'DELETE' })
  if (!response.ok) throw Error()
  for (const key of Object.keys(sessionStorage))
    if (key.startsWith('patroniem-draft-')) sessionStorage.removeItem(key)
  location.replace('/')
}
export function Login({ token, embedded = false }: { token: string | null; embedded?: boolean }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  async function submit() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/auth/' + (token ? 'verify' : 'request'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(token ? { token } : { email }),
      })
      if (!response.ok) {
        setError(token && response.status < 500 ? copy.invalid : copy.error)
        return
      }
      if (token) location.replace('/')
      else setSent(true)
    } catch {
      setError(copy.error)
    } finally {
      setBusy(false)
    }
  }
  const content = (
    <section className="entry card login">
      <TreeDeciduous size={32} />
      <h1>{token ? copy.confirm : copy.title}</h1>
      {sent ? (
        <p role="status">{copy.sent}</p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          {!token && (
            <>
              <p>{copy.intro}</p>
              <label>
                {copy.label}
                <input
                  required
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
            </>
          )}
          <p>{copy.help}</p>
          <button className="btn primary" disabled={busy}>
            {busy ? t.common.waiting : token ? copy.title : copy.send}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {(sent || token) && (
        <p>
          <a href="/aanmelden">{copy.again}</a>
        </p>
      )}
    </section>
  )
  return embedded ? content : <main className="wrap">{content}</main>
}
