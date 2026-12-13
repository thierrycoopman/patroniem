import type { Tree } from './model'

export interface State {
  draft: Tree
  revision: number
  role: 'admin' | 'editor'
  history: { id: number; label: string; date: string }[]
  publishedRevision: number
}
async function request<T>(action: string, payload?: object): Promise<T> {
  const response = await fetch(
    '/api/' + action,
    payload
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      : {},
  )
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}
export const load = () => request<State>('admin')
export const save = (tree: Tree, revision: number, label: string) =>
  request<State>('save', { tree, revision, label })
export const importBackup = (tree: Tree, revision: number, label: string) =>
  request<State>('import-backup', { tree, revision, label })
export const publish = (revision: number) => request<State>('publish', { revision })
export const restore = (id: number, revision: number) => request<State>('restore', { id, revision })
export const preview = () => request<Tree>('preview')
export const getPublic = () => request<Tree>('tree')
