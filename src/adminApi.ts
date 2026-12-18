import type { Tree } from './model.ts'
import { adminText } from './locales/nl/admin.ts'

export interface State {
  draft: Tree
  revision: number
  role: 'admin' | 'editor'
  history: { id: number; label: string; date: string; actor?: string }[]
  publishedRevision: number
}

type ApiErrorCode = 'session-expired' | 'forbidden' | 'conflict' | 'request-failed'
export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number

  constructor(code: ApiErrorCode, status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

export async function apiResponse<T>(response: Response): Promise<T> {
  const type = response.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase()
  const authHtml =
    type === 'text/html' && (response.status < 400 || response.status === 401 || response.status === 403)
  if (
    response.status === 401 ||
    (response.status >= 300 && response.status < 400) ||
    response.type === 'opaqueredirect' ||
    response.redirected ||
    authHtml
  ) {
    throw new ApiError('session-expired', response.status, adminText.sessionExpired)
  }
  if (response.status === 403) throw new ApiError('forbidden', 403, adminText.forbidden)
  if (response.status === 409) throw new ApiError('conflict', 409, adminText.conflict)
  if (response.ok && type === 'application/json') {
    try {
      return (await response.json()) as T
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error
      throw new ApiError('request-failed', response.status, adminText.requestFailed)
    }
  }
  let message = response.status >= 500 ? adminText.unavailable : adminText.requestFailed
  if (type === 'text/plain' && response.status >= 400 && response.status < 500) {
    const detail = await response.text()
    if (detail.length <= 300 && detail.trim() && !/[<>]/.test(detail)) message = detail.trim()
  }
  throw new ApiError('request-failed', response.status, message)
}

export async function apiRequest<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'DELETE'; payload?: object; signal?: AbortSignal } = {},
): Promise<T> {
  const { payload, signal } = options
  const method = options.method ?? (payload ? 'POST' : 'GET')
  const response = await fetch(path, {
    method,
    cache: 'no-store',
    redirect: 'manual',
    signal,
    ...(payload && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  })
  return apiResponse<T>(response)
}

const request = <T>(action: string, payload?: object, signal?: AbortSignal) =>
  apiRequest<T>('/api/' + action, { payload, signal })

export const load = (signal?: AbortSignal) => request<State>('admin', undefined, signal)
export const save = (tree: Tree, revision: number, label: string) =>
  request<State>('save', { tree, revision, label })
export const importBackup = (tree: Tree, revision: number, label: string) =>
  request<State>('import-backup', { tree, revision, label })
export const publish = (revision: number) => request<State>('publish', { revision })
export const restore = (id: number, revision: number) => request<State>('restore', { id, revision })
export const preview = (signal?: AbortSignal) => request<Tree>('preview', undefined, signal)
export const getPublic = (signal?: AbortSignal) => request<Tree>('tree', undefined, signal)
