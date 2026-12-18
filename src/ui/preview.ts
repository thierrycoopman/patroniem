import { useSearchParams } from 'react-router'

export function withPreview(to: string, preview: boolean): string {
  if (!preview || !to.startsWith('/')) return to
  const hashIndex = to.indexOf('#')
  const hash = hashIndex >= 0 ? to.slice(hashIndex) : ''
  const base = hashIndex >= 0 ? to.slice(0, hashIndex) : to
  const queryIndex = base.indexOf('?')
  const pathname = queryIndex >= 0 ? base.slice(0, queryIndex) : base
  const params = new URLSearchParams(queryIndex >= 0 ? base.slice(queryIndex + 1) : '')
  params.set('preview', '1')
  return pathname + '?' + params.toString() + hash
}

export function usePreviewHref() {
  const [params] = useSearchParams()
  const preview = params.get('preview') === '1'
  return (to: string) => withPreview(to, preview)
}
