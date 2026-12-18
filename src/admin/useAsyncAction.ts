import { useCallback, useRef, useState } from 'react'

export function useAsyncAction(fallbackError: string) {
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = useCallback(
    async <T,>(task: () => Promise<T>, mapError?: (reason: unknown) => string): Promise<T | undefined> => {
      if (running.current) return undefined
      running.current = true
      setBusy(true)
      setError('')
      try {
        return await task()
      } catch (reason) {
        setError(mapError ? mapError(reason) : reason instanceof Error ? reason.message : fallbackError)
        return undefined
      } finally {
        running.current = false
        setBusy(false)
      }
    },
    [fallbackError],
  )

  return { busy, error, setError, run, running }
}
