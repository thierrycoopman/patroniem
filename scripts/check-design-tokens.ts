// Keeps the design system honest: a stylesheet takes its colours, type sizes, weights and radii
// from src/ui/tokens.css. Add `/* raw: reason */` on a line that needs a literal value.
// See docs/design/system.md.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = join(import.meta.dirname, '..')
const exempt = new Set(['src/ui/tokens.css', 'src/ui/fonts.css'])

function stylesheets(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return stylesheets(path)
    return entry.name.endsWith('.css') ? [path] : []
  })
}

const rules: [RegExp, string][] = [
  [/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/i, 'colour written out; use a colour token'],
  [/\bfont-size:\s*[\d.]+(?:px|rem)\b/, 'type size written out; use a --text-* token'],
  [/\bfont-weight:\s*(?:\d+|bold|bolder|lighter)\b/, 'weight written out; use a --weight-* token'],
  [/\bfont:[^;]*\b\d[\d.]*(?:px|rem)\b/, 'type size written out in font; use a --text-* token'],
  [/\bborder-radius:\s*[\d.]*[1-9][\d.]*(?:px|rem)\b/, 'radius written out; use a --radius-* token'],
]

const problems: string[] = []
for (const path of stylesheets(join(root, 'src'))) {
  const name = relative(root, path).replaceAll('\\', '/')
  if (exempt.has(name)) continue
  readFileSync(path, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (line.includes('/* raw:') || /^\s*(?:\/\*|\*)/.test(line)) return
      for (const [pattern, message] of rules)
        if (pattern.test(line)) problems.push(`${name}:${index + 1}: ${message}\n    ${line.trim()}`)
    })
}

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} value(s) outside the design tokens. See docs/design/system.md.`)
  process.exit(1)
}
console.log('Stylesheets use design tokens only.')
