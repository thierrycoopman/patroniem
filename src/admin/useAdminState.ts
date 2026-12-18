import { useEffect, useRef, useState } from 'react'
import * as api from '../adminApi'
import { adminText, conflictText } from '../locales/nl/admin'
import { canonicalEqual, canonicalStringify } from '../shared/equality'
import type { Tree } from '../model'

export function useAdminState() {
  const [state, setState] = useState<api.State>()
  const [generation, setGeneration] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<api.ApiError>()
  const [latest, setLatest] = useState<api.State>()
  const [attempted, setAttempted] = useState<Tree>()
  const running = useRef(false)

  function clearFeedback() {
    setMessage('')
    setError(undefined)
    setLatest(undefined)
    setAttempted(undefined)
  }

  function report(error: unknown) {
    setError(
      error instanceof api.ApiError ? error : new api.ApiError('request-failed', 0, adminText.requestFailed),
    )
  }

  useEffect(() => {
    const controller = new AbortController()
    void api
      .load(controller.signal)
      .then(setState)
      .catch((reason) => {
        if (!controller.signal.aborted) report(reason)
      })
    return () => controller.abort()
  }, [])

  async function action(operation: () => Promise<api.State>, notice: string, candidate?: Tree) {
    if (running.current) return false
    running.current = true
    setBusy(true)
    clearFeedback()
    try {
      setState(await operation())
      setMessage(notice)
      return true
    } catch (reason) {
      report(reason)
      if (reason instanceof api.ApiError && reason.code === 'conflict') setAttempted(candidate)
      window.scrollTo(0, 0)
      return false
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  async function inspectLatest() {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      const current = await api.load()
      if (state) setLatest(current)
      else {
        setState(current)
        clearFeedback()
      }
    } catch (reason) {
      report(reason)
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  function acceptLatest() {
    if (!latest) return
    setState(latest)
    setGeneration((value) => value + 1)
    clearFeedback()
  }

  return {
    state,
    generation,
    busy,
    message,
    error,
    latest,
    attempted,
    clearFeedback,
    action,
    acceptLatest,
    inspectLatest,
  }
}

export function changedSections(before: Tree, after: Tree) {
  const result: string[] = []
  for (const key of ['people', 'sources', 'stories'] as const) {
    const older = new Map(before[key].map((record) => [record.id, canonicalStringify(record)]))
    const newer = new Map(after[key].map((record) => [record.id, canonicalStringify(record)]))
    let changed = 0
    let added = 0
    let removed = 0
    for (const [id, value] of newer) {
      if (!older.has(id)) added++
      else if (older.get(id) !== value) changed++
    }
    for (const id of older.keys()) if (!newer.has(id)) removed++
    if (added || changed || removed)
      result.push(conflictText[key] + ' · ' + conflictText.changes(added, changed, removed))
  }
  if (!canonicalEqual(before.site, after.site) || before.siteYaml !== after.siteYaml)
    result.push(conflictText.site)
  if (before.importYaml !== after.importYaml) result.push(conflictText.profile)
  if (!canonicalEqual(before.imports, after.imports)) result.push(conflictText.imports)
  return result
}
