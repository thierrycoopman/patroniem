import { reply } from '../server/http.ts'

// Keep Pages' SPA fallback from advertising an HTML page as a sitemap.
export function onRequest() {
  return reply(404, null)
}
