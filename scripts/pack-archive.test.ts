import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import {
  closeSync,
  fstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  truncateSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test, { type TestContext } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { zipSync } from 'fflate'
import { maxGedcomBytes, parse } from '../src/workshop/codec.ts'
import { example } from '../src/workshop/example.ts'

const invocation = (...args: string[]) =>
  spawnSync(process.execPath, ['scripts/pack-archive.ts', ...args], { encoding: 'utf8' })

function temporary(t: TestContext) {
  mkdirSync('.local', { recursive: true })
  const directory = mkdtempSync('.local/pack-archive-')
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  return directory
}

function readPrivateArchive(path: string) {
  const descriptor = openSync(path, 'r')
  try {
    assert.equal(fstatSync(descriptor).mode & 0o077, 0)
    return readFileSync(descriptor, 'utf8')
  } finally {
    closeSync(descriptor)
  }
}

test('packages exact fictional bytes into D1-sized parts and can retry a partial import', (t) => {
  const directory = temporary(t)
  const input = join(directory, 'example.ged')
  const output = join(directory, 'example.sql')
  const text = example.replace(
    '\n1 FAMC @F1@',
    '\n1 NOTE ' + randomBytes(96 * 1024).toString('base64') + '\n1 FAMC @F1@',
  )
  const original = Buffer.from('\ufeff' + text.replaceAll('\n', '\r\n'), 'utf8')
  const digest = createHash('sha256').update(original).digest('hex')
  writeFileSync(input, original)
  const result = invocation(input, output)
  assert.equal(result.status, 0, result.stderr)
  const sql = readPrivateArchive(output)
  assert.ok(sql.trimEnd().split('\n').at(-1)?.startsWith('INSERT INTO archive_manifest'))
  assert.ok(sql.split('\n').every((line) => Buffer.byteLength(line) <= 100_000))
  assert.ok(!result.stdout.includes(digest))

  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync('migrations/0002_archive.sql', 'utf8'))
  db.prepare('INSERT INTO archive_chunks (digest, part, payload) VALUES (?, ?, ?)').run(digest, 0, 'AAAA')
  db.exec(sql)

  const manifest = db.prepare('SELECT digest, people, families, parts, bytes FROM archive_manifest').get()!
  const { people, families } = parse(text)
  assert.equal(manifest.digest, digest)
  assert.equal(manifest.people, people.length)
  assert.equal(manifest.families, families.length)
  assert.equal(manifest.bytes, original.length)
  const parts = db.prepare('SELECT part, payload FROM archive_chunks ORDER BY part').all()
  assert.equal(parts.length, manifest.parts)
  assert.ok(parts.length > 1)
  assert.deepEqual(
    parts.map(({ part }) => part),
    parts.map((_, part) => part),
  )
  assert.deepEqual(
    gunzipSync(Buffer.concat(parts.map(({ payload }) => Buffer.from(String(payload), 'base64')))),
    original,
  )

  db.prepare('UPDATE archive_manifest SET created = ? WHERE digest = ?').run(
    '2020-01-01T00:00:00.000Z',
    digest,
  )
  db.exec(sql)
  assert.equal(db.prepare('SELECT created FROM archive_manifest').get()?.created, '2020-01-01T00:00:00.000Z')
  assert.deepEqual(db.prepare('SELECT part, payload FROM archive_chunks ORDER BY part').all(), parts)
  assert.equal(invocation(input, output).status, 1)
  assert.equal(readPrivateArchive(output), sql)
  assert.deepEqual(readFileSync(input), original)
})

test('activates new digests in import order and preserves completed digests on retry', (t) => {
  const directory = temporary(t)
  function pack(name: string) {
    const input = join(directory, name + '.ged')
    const output = join(directory, name + '.sql')
    const original = example.replace('1 SOUR Patroniem', '1 SOUR ' + name)
    const digest = createHash('sha256').update(original).digest('hex')
    writeFileSync(input, original)
    const result = invocation(input, output)
    assert.equal(result.status, 0, result.stderr)
    return { digest, sql: readFileSync(output, 'utf8') }
  }
  const firstPackaged = pack('Fictief-eerste')
  const lastPackaged = pack('Fictief-tweede')
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(readFileSync('migrations/0002_archive.sql', 'utf8'))
  const active = db.prepare(
    'SELECT digest,created FROM archive_manifest ORDER BY created DESC,digest LIMIT 1',
  )
  db.exec(lastPackaged.sql)
  const initiallyActive = active.get()!
  assert.equal(initiallyActive.digest, lastPackaged.digest)
  db.exec(firstPackaged.sql)
  const replacement = active.get()!
  assert.equal(replacement.digest, firstPackaged.digest)
  assert.ok(String(replacement.created) > String(initiallyActive.created))
  db.exec(lastPackaged.sql)
  assert.deepEqual(active.get(), replacement)
})

test('rejects invalid, oversized, packaged or nonregular input before delivering output', (t) => {
  const directory = temporary(t)
  const output = join(directory, 'rejected.sql')
  const invalid = join(directory, 'invalid.ged')
  const zipped = join(directory, 'archive.zip')
  const oversized = join(directory, 'oversized.ged')
  writeFileSync(invalid, 'synthetic bad input')
  writeFileSync(zipped, zipSync({ 'example.ged': Buffer.from(example) }))
  writeFileSync(oversized, '')
  truncateSync(oversized, maxGedcomBytes + 1)

  for (const input of [invalid, zipped, oversized, directory]) {
    const result = invocation(input, output)
    assert.equal(result.status, 1)
    assert.ok(!result.stderr.includes(input))
    assert.throws(() => statSync(output), { code: 'ENOENT' })
  }
})
