import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Site } from '../model'

type ChartAnchor =
  | { kind: 'zoom'; ratio: number; left: number; top: number }
  | { kind: 'node'; id: string; left: number; top: number }
  | { kind: 'origin' }

export function useDiagramViewport({
  mobileMode,
  pedigree,
  scope,
  layout,
}: {
  mobileMode: Site['charts']['mobile']
  pedigree: boolean
  scope: string
  layout: unknown
}) {
  const [isList, setList] = useState(
    () =>
      mobileMode === 'list' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 700px)').matches,
  )
  useEffect(() => {
    if (mobileMode !== 'list' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(max-width: 700px)')
    const listener = (event: MediaQueryListEvent) => setList(event.matches)
    query.addEventListener('change', listener)
    return () => query.removeEventListener('change', listener)
  }, [mobileMode])

  const [zoom, setZoom] = useState(1)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const container = useRef<HTMLDivElement>(null)
  const chart = useRef<HTMLDivElement>(null)
  const anchor = useRef<ChartAnchor | null>(null)
  const isDiagram = !isList && !pedigree

  useLayoutEffect(() => {
    const element = chart.current
    if (!isDiagram || !element) return
    const resize = new ResizeObserver(() => {
      const width = element.offsetWidth
      const height = element.offsetHeight
      setSize((previous) =>
        width === previous.width && height === previous.height ? previous : { width, height },
      )
    })
    resize.observe(element)
    return () => resize.disconnect()
  }, [isDiagram])

  useLayoutEffect(() => {
    if (!isDiagram) {
      anchor.current = null
      return
    }
    const viewport = container.current
    const change = anchor.current
    if (!viewport || !change) return
    const element = chart.current
    if (!element || element.offsetWidth !== size.width || element.offsetHeight !== size.height) return
    anchor.current = null
    if (change.kind === 'origin') viewport.scrollTo(0, 0)
    if (change.kind === 'zoom') {
      viewport.scrollTo(
        change.left * change.ratio - viewport.clientWidth / 2,
        change.top * change.ratio - viewport.clientHeight / 2,
      )
    }
    if (change.kind === 'node') {
      const current = document.getElementById(change.id)?.getBoundingClientRect()
      if (current) viewport.scrollBy(current.left - change.left, current.top - change.top)
    }
  }, [layout, zoom, isDiagram, size])

  function changeZoom(next: number, fit = false) {
    const viewport = container.current
    if (!viewport) return
    if (fit) {
      viewport.scrollTo(0, 0)
      anchor.current = next === zoom ? null : { kind: 'origin' }
    } else if (next !== zoom) {
      anchor.current = {
        kind: 'zoom',
        ratio: next / zoom,
        left: viewport.scrollLeft + viewport.clientWidth / 2,
        top: viewport.scrollTop + viewport.clientHeight / 2,
      }
    }
    setZoom(Math.round(next * 100) / 100)
  }

  function fit() {
    if (!chart.current || !container.current) return
    changeZoom(
      Math.max(0.35, Math.min(1, (container.current.clientWidth - 8) / chart.current.offsetWidth)),
      true,
    )
  }

  function resetOrigin() {
    container.current?.scrollTo(0, 0)
    anchor.current = { kind: 'origin' }
    setZoom(1)
  }

  function keepAnchored(key: string) {
    if (!isDiagram) return
    const id = scope + '-' + key
    const card = document.getElementById(id)?.getBoundingClientRect()
    if (card) anchor.current = { kind: 'node', id, left: card.left, top: card.top }
  }

  return {
    isList,
    setList,
    isDiagram,
    zoom,
    size,
    container,
    chart,
    changeZoom,
    fit,
    resetOrigin,
    keepAnchored,
  }
}
