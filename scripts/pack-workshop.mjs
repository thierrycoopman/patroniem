import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const path = 'build/werkplaats.html'
const html = readFileSync(path, 'utf8').replace(/\r\n?/g, '\n')
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
if (scripts.length !== 1 || /\bsrc\s*=/i.test(scripts[0][1]))
  throw new Error('The offline workshop must contain one inlined script.')
if (html.split('<!--PATRONIEM_ARCHIVE-->').length !== 2)
  throw new Error('The offline workshop must contain one archive placeholder.')
if (html.split('PATRONIEM_SCRIPT_HASH').length !== 2)
  throw new Error('The offline workshop must contain one script hash placeholder.')
const hash = createHash('sha256').update(scripts[0][2]).digest('base64')
const packed = html.replace('PATRONIEM_SCRIPT_HASH', `'sha256-${hash}'`)

writeFileSync(path, packed)
writeFileSync('build/workshop.generated.js', 'export default ' + JSON.stringify(packed) + '\n')
writeFileSync('build/workshop.generated.d.ts', 'declare const html: string\nexport default html\n')
