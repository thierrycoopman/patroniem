import type { Store } from './api.ts'
import { privateHeaders, reply } from './http.ts'
import { project } from './publication.ts'

// For private cutover rehearsals only. No runtime adapter enables indexing.
type Approval = {
  origin: string
  live: number
  paths: ReadonlySet<string>
}
type Decision = { kind: 'durable' | 'revocable'; path: string } | { kind: 'gone' | 'protected' }

const missing = () => reply(404, null)

async function destinations(store: Pick<Store, 'read'>, approval: Approval) {
  const { origin, paths } = approval
  if (!/^https:\/\/[a-z0-9.-]+$/.test(origin) || new URL(origin).origin !== origin) return
  const latest = await store.read()
  if (!latest || latest.live !== approval.live) return
  const live = latest.live === latest.id ? latest : await store.read(latest.live)
  if (!live || live.id !== latest.live) return
  const tree = project(live.data, latest.data)
  const urls = new Map<string, string>()
  function add(path: string) {
    if (paths.has(path) && origin.length + path.length < 2048) urls.set(path, origin + path)
  }
  add('/')
  function records(prefix: string, entries: { id: string }[]) {
    for (const { id } of entries) {
      if (!id || id === '.' || id === '..' || /[\\/%?#]/.test(id)) continue
      add(prefix + encodeURIComponent(id).replaceAll("'", '%27'))
    }
  }
  records('/pagina/', tree.site.pages)
  records('/verhaal/', tree.stories)
  records('/bron/', tree.sources)
  records('/persoon/', tree.people)
  return urls
}

export async function sitemap(store: Pick<Store, 'read'>, approval?: Approval) {
  if (!approval) return missing()
  try {
    const urls = await destinations(store, approval)
    if (!urls?.size) return missing()
    if (urls.size > 50000) return reply(503, null)
    // Origins and encoded path segments above are ASCII and XML-safe.
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      Array.from(urls.values(), (url) => '<url><loc>' + url + '</loc></url>\n').join('') +
      '</urlset>'
    if (xml.length > 50 * 1024 * 1024) return reply(503, null)
    return reply(200, xml, { ...privateHeaders, 'Content-Type': 'application/xml; charset=utf-8' })
  } catch {
    return reply(503, null)
  }
}

// Match the original absolute URL byte for byte, before any URL normalization.
// Only legacy namespaces can be sources. Destinations cannot be sources themselves.
export async function legacyResponse(
  raw: string,
  mapping: ReadonlyMap<string, Decision>,
  store: Pick<Store, 'read'>,
  approval?: Approval,
) {
  if (!approval || !mapping.has(raw)) return missing()
  try {
    const url = new URL(raw)
    if (url.href !== raw || url.protocol !== 'https:' || url.username || url.password || raw.includes('#'))
      return missing()
    const { pathname, searchParams } = url
    if (pathname.startsWith('/histories/')) {
      if (
        !pathname.slice('/histories/'.length) ||
        /[\\%]/.test(decodeURIComponent(pathname)) ||
        /%2f/i.test(pathname)
      )
        return missing()
    } else {
      const key =
        pathname === '/showmedia.php' ? 'mediaID' : pathname === '/getperson.php' ? 'personID' : undefined
      if (!key || !searchParams.get(key) || !searchParams.get('tree')) return missing()
    }
    if (new Set(searchParams.keys()).size !== searchParams.size) return missing()
    const decision = mapping.get(raw)!
    if (decision.kind === 'gone') return reply(410, null)
    if (decision.kind !== 'durable' && decision.kind !== 'revocable') return missing()
    if (decision.path === '/') return missing()
    const target = (await destinations(store, approval))?.get(decision.path)
    if (!target) return missing()
    return reply(decision.kind === 'durable' ? 301 : 302, null, { ...privateHeaders, Location: target })
  } catch {
    return missing()
  }
}
