import { createHash } from 'node:crypto'
import { closeSync, linkSync, mkdtempSync, openSync, rmSync, writeFileSync } from 'node:fs'
import { readRegularFile } from './read-file.ts'
import { dirname, join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { decodeInput, maxGedcomBytes, parse } from '../src/workshop/codec.ts'

const partBytes = 70 * 1024
const statementLimit = 100_000
const partLimit = 1024
const help = 'Gebruik: node scripts/pack-archive.ts <origineel.ged> <privéarchief.sql>'

class ArchiveError extends Error {}

function originalFile(path: string) {
  let bytes: Buffer
  try {
    bytes = readRegularFile(path, {
      maxBytes: maxGedcomBytes,
      nonEmpty: true,
      invalidMessage: 'Kies een gewoon GEDCOM-bestand van hoogstens 64 MiB.',
      changedMessage: 'Het bronbestand is gewijzigd tijdens het lezen. Probeer het opnieuw.',
    })
  } catch (error) {
    if (
      (error instanceof Error && error.message.startsWith('Kies ')) ||
      (error instanceof Error && error.message.startsWith('Het '))
    )
      throw new ArchiveError(error.message)
    throw error
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b)
    throw new ArchiveError('Kies het oorspronkelijke GEDCOM-bestand uit het ZIP-archief.')
  return bytes
}

const digestOf = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

function checkedCounts(original: Uint8Array) {
  try {
    const parsed = parse(decodeInput(original).text)
    if (!parsed.blocked) return { people: parsed.people.length, families: parsed.families.length }
  } catch {
    // Parsing errors may include a private value from the source.
  }
  throw new ArchiveError('Het GEDCOM-bestand bevat fouten. Controleer het in de werkplaats.')
}

function* archiveSql(original: Uint8Array) {
  const { people, families } = checkedCounts(original)
  const digest = digestOf(original)
  const compressed = gzipSync(original)
  const restored = gunzipSync(compressed, { maxOutputLength: maxGedcomBytes })
  if (restored.length !== original.length || digestOf(restored) !== digest)
    throw new ArchiveError('De controle van het ingepakte bestand is mislukt.')
  const parts = Math.ceil(compressed.length / partBytes)
  if (parts > partLimit) throw new ArchiveError('Het archief bevat te veel delen.')

  // An orphaned partial import can be retried. Published chunks stay immutable.
  const unlisted = `NOT EXISTS (SELECT 1 FROM archive_manifest WHERE digest='${digest}')`
  yield '-- Private archive. Keep this file and the original outside Git.'
  yield `DELETE FROM archive_chunks WHERE digest='${digest}' AND ${unlisted};`
  for (let part = 0; part < parts; part++) {
    const payload = compressed.subarray(part * partBytes, (part + 1) * partBytes).toString('base64')
    const line =
      'INSERT INTO archive_chunks (digest, part, payload) ' +
      `SELECT '${digest}', ${part}, '${payload}' WHERE ${unlisted} ON CONFLICT(digest, part) DO NOTHING;`
    if (Buffer.byteLength(line) > statementLimit) throw new ArchiveError('Een SQL-opdracht is te groot.')
    yield line
  }

  // Use database import time and keep consecutive activations ordered even within one millisecond.
  const activated =
    "MAX(strftime('%Y-%m-%dT%H:%M:%fZ','now'), COALESCE((" +
    "SELECT strftime('%Y-%m-%dT%H:%M:%fZ',MAX(created),'+0.001 seconds') FROM archive_manifest), ''))"
  yield (
    'INSERT INTO archive_manifest (digest, people, families, parts, bytes, created) ' +
    `SELECT '${digest}', ${people}, ${families}, ${parts}, ${original.byteLength}, ${activated} ` +
    `WHERE (SELECT COUNT(*) FROM archive_chunks WHERE digest='${digest}') = ${parts} ` +
    `AND NOT EXISTS (SELECT 1 FROM archive_chunks WHERE digest='${digest}' AND (part < 0 OR part >= ${parts})) ` +
    'ON CONFLICT(digest) DO NOTHING;'
  )
}

function saveArchive(path: string, lines: Iterable<string>) {
  const directory = mkdtempSync(join(dirname(path), '.patroniem-archive-'))
  try {
    const temporary = join(directory, 'archive.sql')
    const output = openSync(temporary, 'wx', 0o600)
    try {
      for (const line of lines) writeFileSync(output, line + '\n')
    } finally {
      closeSync(output)
    }
    // Link the complete file into place without replacing an existing entry.
    linkSync(temporary, path)
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
}

function run(args: string[]) {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    console.log(help)
    return
  }
  if (args.length !== 2 || args.some((arg) => !arg || arg.startsWith('-'))) throw new ArchiveError(help)
  const [input, output] = args
  saveArchive(output, archiveSql(originalFile(input)))
  console.log('Privéarchief verpakt. Bewaar het SQL-bestand op een veilige plaats.')
}

try {
  run(process.argv.slice(2))
} catch (error) {
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  console.error(
    error instanceof ArchiveError
      ? error.message
      : code === 'EEXIST'
        ? 'Het uitvoerbestand bestaat al. Kies een nieuwe naam.'
        : 'Het archief kon niet worden verpakt. Controleer het bronbestand en de uitvoermap.',
  )
  process.exitCode = 1
}
