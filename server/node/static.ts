import { createReadStream, realpathSync, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { server as serverText } from '../../src/locales/nl/server.ts'
import { methodNotAllowed, reply } from '../http.ts'

const types = new Map([
  ['.txt', 'text/plain; charset=utf-8'],
  ['.css', 'text/css'],
  ['.js', 'text/javascript'],
  ['.html', 'text/html; charset=utf-8'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.woff2', 'font/woff2'],
  ['.svg', 'image/svg+xml'],
  ['.ico', 'image/x-icon'],
])

// Keep the shell for application deep links, including private routes. Never look up
// records to decide the status of an unauthenticated request.
function appPath(path: string) {
  return (
    path === '/' ||
    /^\/(?:aanmelden|werkplaats(?:\.html)?|takken|statistieken|zoeken|familienamen|plaatsen|collecties)\/?$/i.test(
      path,
    ) ||
    /^\/beheer(?:\/.*)?$/i.test(path) ||
    /^\/(?:takken|plaats|familienaam|stamboom|verwantschap|bron|collectie|pagina|verhaal)\/[^/]+\/?$/i.test(
      path,
    ) ||
    /^\/persoon\/[^/]+(?:\/(?:levensloop|bronnen|tree|kinship))?\/?$/i.test(path)
  )
}

export function staticFile(request: Request, root: string): Response {
  if (request.method !== 'GET' && request.method !== 'HEAD') return methodNotAllowed(['GET', 'HEAD'])
  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(request.url).pathname)
  } catch {
    return reply(400, serverText.invalidData)
  }
  let realRoot: string
  try {
    realRoot = realpathSync.native(root)
  } catch {
    return reply(503, serverText.unavailableWebsite)
  }
  const path = resolve(root, '.' + pathname)
  const type = types.get(extname(path).toLowerCase())
  const exists = path.startsWith(root + sep) && type && statSync(path, { throwIfNoEntry: false })?.isFile()
  const asset =
    exists &&
    (() => {
      try {
        return realpathSync.native(path).startsWith(realRoot + sep)
      } catch {
        return false
      }
    })()
  if (pathname === '/sitemap.xml' || (!asset && /\.php$/i.test(pathname))) return reply(404, null)
  const status = asset || appPath(pathname) ? 200 : 404
  const file = asset ? path : resolve(root, 'index.html')
  const stat = statSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile()) return reply(503, serverText.unavailableWebsite)
  const headers = {
    'Content-Type': (asset && type) || 'text/html; charset=utf-8',
    'Content-Length': String(stat.size),
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy':
      "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
    'Cache-Control': 'private, no-store',
  }
  return new Response(
    request.method === 'HEAD' ? null : (Readable.toWeb(createReadStream(file)) as ReadableStream),
    { status, headers },
  )
}
