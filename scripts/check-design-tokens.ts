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
  [/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i, 'colour written out; use a colour token'],
  [/\bfont-size:\s*[\d.]+(?:px|rem|vw|vh)\b/, 'type size written out; use a --text-* token'],
  [/\bfont-weight:\s*(?:\d+|bold|bolder|lighter)\b/, 'weight written out; use a --weight-* token'],
  [/\bfont:[^;]*\b\d[\d.]*(?:px|rem|vw|vh)\b/, 'type size written out in font; use a --text-* token'],
  [
    /\bborder-radius:[^;]*\b[\d.]*[1-9][\d.]*(?:px|rem|em)\b/,
    'radius written out; use a --radius-* token',
  ],
]

const problems: string[] = []
for (const path of stylesheets(join(root, 'src'))) {
  const name = relative(root, path).replaceAll('\\', '/')
  if (exempt.has(name)) continue
  let inComment = false
  readFileSync(path, 'utf8')
    .split('\n')
    .forEach((rawLine, index) => {
      if (rawLine.includes('/* raw:')) return
      let line = ''
      let cursor = 0
      while (cursor < rawLine.length) {
        if (inComment) {
          const end = rawLine.indexOf('*/', cursor)
          if (end === -1) return
          inComment = false
          cursor = end + 2
        } else {
          const start = rawLine.indexOf('/*', cursor)
          if (start === -1) {
            line += rawLine.slice(cursor)
            break
          }
          line += rawLine.slice(cursor, start)
          inComment = true
          cursor = start + 2
        }
      }
      if (!line.trim()) return
      for (const [pattern, message] of rules)
        if (pattern.test(line)) problems.push(`${name}:${index + 1}: ${message}\n    ${rawLine.trim()}`)
    })
}

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} value(s) outside the design tokens. See docs/design/system.md.`)
  process.exit(1)
}
console.log('Stylesheets use design tokens only.')
