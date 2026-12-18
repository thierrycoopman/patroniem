import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { parse } from 'parse5'

const path = 'build/werkplaats.html'
const html = readFileSync(path, 'utf8').replace(/\r\n?/g, '\n')
const scripts = []
const nodes = [parse(html)]
while (nodes.length) {
  const node = nodes.pop()
  if (node.tagName === 'script') scripts.push(node)
  if (node.childNodes) nodes.push(...node.childNodes)
}
if (
  scripts.length !== 1 ||
  scripts[0].attrs.some(({ name }) => name === 'src' || name === 'href' || name === 'xlink:href')
)
  throw new Error('The offline workshop must contain one inlined script.')
const scriptText = scripts[0].childNodes.map(({ value }) => value).join('')
if (html.split('<!--PATRONIEM_ARCHIVE-->').length !== 2)
  throw new Error('The offline workshop must contain one archive placeholder.')
if (html.split('PATRONIEM_SCRIPT_HASH').length !== 2)
  throw new Error('The offline workshop must contain one script hash placeholder.')
const hash = createHash('sha256').update(scriptText).digest('base64')
const packed = html.replace('PATRONIEM_SCRIPT_HASH', `'sha256-${hash}'`)

writeFileSync(path, packed)
writeFileSync('build/workshop.generated.js', 'export default ' + JSON.stringify(packed) + '\n')
writeFileSync('build/workshop.generated.d.ts', 'declare const html: string\nexport default html\n')
