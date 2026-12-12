import { readFileSync, writeFileSync } from 'node:fs'
import {
  branch,
  candidates,
  combine,
  convert,
  decodeFile,
  extract,
  mergePeople,
  parse,
  repair,
  splitPerson,
  type Dataset,
  type Direction,
} from '../src/workshop/index.ts'

const help = `Patroniem · GEDCOM-werkplaats

npm run gedcom -- <opdracht> <bestand> [argumenten]

  controleer bestand
  vergelijk bestand tweede-bestand
  combineer bestand tweede-bestand uitvoer
  herstel bestand uitvoer
  voeg-samen bestand I1 I2 uitvoer
  splits bestand I1 "Naam /Voorbeeld/" 2,3 uitvoer
  tak bestand I1 voorouders|nakomelingen|iedereen stappen uitvoer
  omzet bestand 5.5.1|7.0 uitvoer

De opdrachten werken lokaal. Bij splits zijn de veldnummers één-gebaseerd.
Een combinatie behoudt de eerste kop en voegt afzonderlijke records toe.
Uitvoer is voor privéonderzoek, inclusief persoonlijke gegevens, zonder mediabestanden.
Controleer versiewissels ook in uw doelprogramma. Bestaande bestanden blijven intact.`

const directions: Record<string, Direction> = {
  voorouders: 'ancestors',
  nakomelingen: 'descendants',
  iedereen: 'connected',
}
function open(path: string) {
  return parse(decodeFile(readFileSync(path)))
}
function id(value: string) {
  return value.startsWith('@') ? value : '@' + value + '@'
}
function save(path: string, tree: Dataset, version = tree.version) {
  const result = convert(tree, version)
  const check = parse(result.text)
  if (check.blocked || check.people.length !== tree.people.length)
    throw new Error('Controle van het resultaat mislukt.')
  writeFileSync(path, result.text, { flag: 'wx', mode: 0o600 })
  console.log(
    JSON.stringify(
      {
        bestand: path,
        personen: check.people.length,
        meldingen: check.issueCount,
        veldenNakijken: Object.fromEntries(result.warnings),
      },
      null,
      2,
    ),
  )
}

function run() {
  const [command, path, ...args] = process.argv.slice(2)
  if (!command || command === '--help') return console.log(help)
  if (!path) throw new Error(help)
  const tree = open(path)
  if (command === 'controleer' && !args.length) {
    console.log(
      JSON.stringify(
        {
          versie: tree.version,
          personen: tree.people.length,
          gezinnen: tree.families.length,
          regels: tree.lines,
          uitbreidingen: Object.fromEntries(tree.extensions),
          aantalMeldingen: tree.issueCount,
          meldingen: tree.issues,
        },
        null,
        2,
      ),
    )
    if (tree.blocked) process.exitCode = 2
    return
  }
  if (command === 'vergelijk' && args.length === 1) {
    const other = open(args[0])
    const { matches, truncated } = candidates(tree, other)
    console.log(
      JSON.stringify(
        {
          personen: [tree.people.length, other.people.length],
          beperkt: truncated,
          suggesties: matches.map((pair) => ({
            links: pair.left.id,
            rechts: pair.right.id,
            reden: pair.reason,
          })),
        },
        null,
        2,
      ),
    )
    return
  }
  if (command === 'combineer' && args.length === 2) return save(args[1], combine(tree, open(args[0])))
  if (command === 'herstel' && args.length === 1) return save(args[0], repair(tree))
  if (command === 'voeg-samen' && args.length === 3)
    return save(args[2], mergePeople(tree, id(args[0]), id(args[1])))
  if (command === 'splits' && args.length === 4) {
    const fields = new Set(args[2].split(',').map((value) => Number(value) - 1))
    return save(args[3], splitPerson(tree, id(args[0]), args[1], fields))
  }
  if (command === 'tak' && args.length === 4 && Object.hasOwn(directions, args[1])) {
    const steps = Number(args[2])
    if (!Number.isSafeInteger(steps) || steps < 0) throw new Error('Kies een heel aantal stappen.')
    return save(args[3], extract(tree, branch(tree, id(args[0]), directions[args[1]], steps)))
  }
  if (command === 'omzet' && args.length === 2 && ['7.0', '5.5.1'].includes(args[0]))
    return save(args[1], tree, args[0])
  throw new Error(help)
}

try {
  run()
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Onbekende fout')
  process.exitCode = 1
}
