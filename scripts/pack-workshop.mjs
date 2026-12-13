import { readFileSync, writeFileSync } from 'node:fs'
const html = readFileSync('build/werkplaats.html', 'utf8')
writeFileSync('build/workshop.generated.js', 'export default ' + JSON.stringify(html))

writeFileSync('build/workshop.generated.d.ts', 'declare const html: string\nexport default html\n')
