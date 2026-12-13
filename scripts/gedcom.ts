import { closeSync, constants, fstatSync, openSync, readSync, statSync, writeFileSync } from 'node:fs'
import {
  branch,
  candidates,
  combine,
  convert,
  decodeInput,
  extract,
  isPointer,
  maxGedcomBytes,
  mergePeople,
  parse,
  repair,
  restricted,
  splitPerson,
  visit,
  type Dataset,
  type Diagnostic,
  type Direction,
} from '../src/workshop/index.ts'
import { readTree } from '../src/workshop/bridge.ts'
import { formatWorkshopDiagnostic, formatWorkshopError, workshop } from '../src/locales/nl/workshop.ts'

const help = `Patroniem · GEDCOM-werkplaats

npm run gedcom -- <opdracht> <bestand> [argumenten]

  controleer bestand
  persoon bestand I1
  vergelijk bestand tweede-bestand
  combineer bestand tweede-bestand uitvoer
  herstel bestand uitvoer
  voeg-samen bestand I1 I2 uitvoer
  splits bestand I1 "Naam /Voorbeeld/" 2,3 uitvoer
  tak bestand I1 voorouders|nakomelingen|iedereen stappen|onbeperkt uitvoer [--partners]
  omzet bestand 5.5.1|7.0 uitvoer

Gebruik --allow-private bij uitvoer met levende personen, onbekende status of afgeschermde gegevens.
De opdrachten werken lokaal. Bij splits zijn de veldnummers één-gebaseerd.
Een combinatie behoudt de eerste kop en voegt afzonderlijke records toe.
Uitvoer is voor privéonderzoek en bevat geen mediabestanden.
Controleer versiewissels ook in uw doelprogramma. Bestaande bestanden blijven intact.`

const directions: Record<string, Direction> = {
  voorouders: 'ancestors',
  nakomelingen: 'descendants',
  iedereen: 'connected',
}
const arity = {
  controleer: 1,
  persoon: 2,
  vergelijk: 2,
  combineer: 3,
  herstel: 2,
  'voeg-samen': 4,
  splits: 5,
  tak: 5,
  omzet: 3,
}
type Command = keyof typeof arity

function id(input: string) {
  const value = input.trim()
  const ref = value.startsWith('@') || value.endsWith('@') ? value : '@' + value + '@'
  if (!isPointer(ref)) throw new Error('Gebruik een geldig persoonsnummer, bijvoorbeeld I1 of @I1@.')
  return ref
}

function open(path: string) {
  const initial = statSync(path)
  if (!initial.isFile() || initial.size > maxGedcomBytes)
    throw new Error('Kies een gewoon bestand van maximaal 64 MB.')
  const descriptor = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(descriptor)
    if (!stat.isFile() || stat.size > maxGedcomBytes)
      throw new Error('Kies een gewoon bestand van maximaal 64 MB.')
    const bytes = Buffer.alloc(stat.size + 1)
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(descriptor, bytes, offset, bytes.length - offset, null)
      if (!count) break
      offset += count
    }
    if (offset !== stat.size) throw new Error('Het bestand veranderde tijdens het lezen. Open het opnieuw.')
    const { text, ...encoding } = decodeInput(bytes.subarray(0, offset))
    return { ...encoding, tree: parse(text) }
  } finally {
    closeSync(descriptor)
  }
}

const localized = <Message extends Diagnostic>(detail: Message) => ({
  ...detail,
  message: formatWorkshopDiagnostic(detail),
})

function report(value: unknown) {
  console.log(JSON.stringify(value, null, 2))
}

function privacy(tree: Dataset) {
  const { people } = readTree(tree)
  let restrictedFields = 0
  visit(tree.records, (item) => {
    if (restricted(item)) restrictedFields++
  })
  return {
    levend: people.filter(({ status }) => status === 'living').length,
    onbekendeStatus: people.filter(({ status }) => status === 'unknown').length,
    afgeschermdeVelden: restrictedFields,
  }
}

function save(
  path: string,
  tree: Dataset & { omissions?: Diagnostic[]; omittedCount?: number },
  allowPrivate: boolean,
  version?: string,
) {
  const counts = privacy(tree)
  if (!allowPrivate && Object.values(counts).some(Boolean))
    throw new Error('Dit bestand bevat privégegevens. Gebruik --allow-private om een privékopie te bewaren.')
  const result = convert(tree, version)
  const check = parse(result.text)
  if (check.blocked || check.people.length !== tree.people.length)
    throw new Error('Controle van het resultaat mislukt.')
  writeFileSync(path, result.text, { flag: 'wx', mode: 0o600 })
  report({
    bestand: path,
    personen: check.people.length,
    meldingen: check.issueCount,
    ...counts,
    veldenNakijken: Object.fromEntries(result.warnings),
    omzetMeldingen: result.diagnostics.map(localized),
    weggelaten: tree.omissions?.map(localized),
    aantalWeggelaten: tree.omittedCount,
  })
}

function flagsFor(command: Command, input: string[]) {
  const flags = new Set<string>()
  const args: string[] = []
  for (const word of input) {
    if (!word.startsWith('-')) {
      args.push(word)
      continue
    }
    const allowed =
      (word === '--partners' && command === 'tak') ||
      (word === '--allow-private' && !['controleer', 'persoon', 'vergelijk'].includes(command))
    if (!allowed || flags.has(word)) throw new Error(help)
    flags.add(word)
  }
  if (args.length !== arity[command] || args.some((value) => !value)) throw new Error(help)
  return { args, partners: flags.has('--partners'), allowPrivate: flags.has('--allow-private') }
}

function run(argv: string[]) {
  const [name, ...input] = argv
  if (!name || (['-h', '--help'].includes(name) && !input.length)) return console.log(help)
  if (!Object.hasOwn(arity, name)) throw new Error(help)
  const command = name as Command
  if (input.length === 1 && ['-h', '--help'].includes(input[0])) return console.log(help)
  const { args, partners, allowPrivate } = flagsFor(command, input)
  const [path, first, second, third, fourth] = args
  const personId = ['persoon', 'tak', 'voeg-samen', 'splits'].includes(command) ? id(first) : ''
  const otherId = command === 'voeg-samen' ? id(second) : ''
  if (
    command === 'splits' &&
    (!second.trim() || /[\r\n@]/.test(second) || !/^[1-9]\d*(?:,[1-9]\d*)*$/.test(third))
  )
    throw new Error(help)
  const indexes = command === 'splits' ? third.split(',').map(Number) : []
  if (indexes.some((index) => !Number.isSafeInteger(index))) throw new Error(help)
  const depth = command === 'tak' && third === 'onbeperkt' ? Infinity : command === 'tak' ? Number(third) : 0
  if (
    command === 'tak' &&
    (!Object.hasOwn(directions, second) ||
      (third !== 'onbeperkt' && (!/^\d+$/.test(third) || !Number.isSafeInteger(depth))))
  )
    throw new Error(help)
  if (command === 'omzet' && !['7.0', '5.5.1'].includes(first)) throw new Error(help)

  const { tree, encoding, bom } = open(path)
  if (command === 'controleer') {
    report({
      versie: tree.version,
      tekenset: encoding,
      bom,
      personen: tree.people.length,
      gezinnen: tree.families.length,
      regels: tree.lines,
      uitbreidingen: Object.fromEntries(tree.extensions),
      aantalMeldingen: tree.issueCount,
      aantalBlokkerend: tree.errorCount,
      meldingen: tree.issues.map(localized),
    })
    if (tree.blocked) process.exitCode = 2
    return
  }
  if (command === 'persoon') {
    const record = tree.byId.get(personId)
    if (record?.tag !== 'INDI') throw new Error('De persoon is niet gevonden.')
    const { people } = readTree(tree)
    const person = people.find(({ id }) => id === personId.slice(1, -1))
    return report({
      nummer: personId,
      naam: (person && [person.first, person.last].filter(Boolean).join(' ')) || 'Onbekende naam',
      persoon: person,
    })
  }
  if (command === 'vergelijk') {
    const other = open(first).tree
    const { matches, truncated } = candidates(tree, other)
    return report({
      personen: [tree.people.length, other.people.length],
      beperkt: truncated,
      suggesties: matches.map((pair) => ({
        links: pair.left.id,
        rechts: pair.right.id,
        reden: workshop.matches.reasons[pair.reasonCode],
      })),
    })
  }
  if (command === 'combineer') return save(second, combine(tree, open(first).tree), allowPrivate)
  if (command === 'herstel') return save(first, repair(tree), allowPrivate)
  if (command === 'voeg-samen') return save(third, mergePeople(tree, personId, otherId), allowPrivate)
  if (command === 'splits')
    return save(
      fourth,
      splitPerson(tree, personId, second, new Set(indexes.map((value) => value - 1))),
      allowPrivate,
    )
  if (command === 'tak')
    return save(
      fourth,
      extract(tree, branch(tree, personId, directions[second], depth, partners)),
      allowPrivate,
    )
  if (command === 'omzet') return save(second, tree, allowPrivate, first)
}

try {
  run(process.argv.slice(2))
} catch (error) {
  console.error(formatWorkshopError(error, 'Onbekende fout'))
  process.exitCode = 1
}
