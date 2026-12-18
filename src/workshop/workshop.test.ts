import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { gzipSync, strToU8, Zip, ZipDeflate, zipSync } from 'fflate'
import {
  branch,
  candidates,
  combine,
  content,
  convert,
  decodeFile,
  decodeInput,
  decodeLines,
  field,
  extract,
  first,
  GedcomError,
  mergePeople,
  parse,
  repair,
  restricted,
  splitPerson,
  write,
  type DiagnosticCode,
} from './index.ts'
import { loadArchive, sha256Fallback } from './archive.ts'
import { readTree } from './bridge.ts'
import { example } from './example.ts'

const hasDiagnostic = (code: DiagnosticCode) => (error: unknown) =>
  error instanceof GedcomError && error.diagnostic.code === code

test('display data is private by default and family members share events', () => {
  const { people, sources } = readTree(example)
  assert.ok(people.every((person) => person.private))
  assert.ok(sources.every((source) => !source.approved))
  assert.equal(people[0].birth, '12 mei 1874')
  assert.deepEqual(people[0].parents, ['I2', 'I3'])
  assert.deepEqual(people[0].partners, ['I4'])
  assert.equal(people[0].events.at(-1)?.type, 'Huwelijk')
  assert.equal(people[3].events.at(-1)?.type, 'Huwelijk')
})

test('scoped extraction keeps supporting evidence and drops external pointers', () => {
  const tree = parse(example)
  const selected = branch(tree, '@I1@', 'ancestors', 2)
  assert.deepEqual([...selected], ['@I1@', '@I2@', '@I3@'])
  const result = parse(convert(extract(tree, selected)).text)
  assert.equal(result.people.length, 3)
  assert.equal(result.families.length, 1)
  assert.ok(result.byId.has('@S1@'))
  assert.ok(!result.byId.has('@I4@'))
  assert.deepEqual(result.issues, [])
})

test('file-local references never imply identity', () => {
  const tree = parse(example)
  const combined = combine(tree, tree)
  assert.equal(combined.people.length, 12)
  assert.equal(combined.families.length, 4)
  assert.deepEqual(combined.issues, [])
  assert.equal(candidates(tree).matches.length, 1)
  const merged = mergePeople(tree, '@I1@', '@I6@')
  assert.equal(merged.people.length, 5)
  assert.equal(tree.people.length, 6)
  assert.equal(first(merged.people[0], 'OCCU')?.value, 'Weefster')
  assert.throws(() => mergePeople(tree, '@I1@', '@I2@'))
  assert.throws(() => mergePeople(tree, '@I1@', '@I4@'))
})

test('moving a family link reassigns the reciprocal link', () => {
  const tree = parse(example)
  const field = tree.people[0].children.findIndex((item) => item.tag === 'FAMS')
  const split = splitPerson(tree, '@I1@', 'Marie /Andere/', new Set([field]))
  assert.equal(first(split.families[1], 'WIFE')?.value, '@I7@')
  assert.equal(first(split.people[0], 'FAMS'), undefined)
  assert.equal(first(split.people[1], 'FAMS')?.value, '@F2@')
  assert.deepEqual(split.issues, [])
})

test('decode ANSEL and zipped data without following media links', () => {
  const archive = zipSync({ 'gedcom.ged': strToU8(example), 'media/photo.jpg': strToU8('fixture') })
  assert.equal(decodeFile(archive), example)
  assert.throws(() => decodeFile(zipSync({ 'a.ged': strToU8(example), 'b.ged': strToU8(example) })))
  const ansel = Uint8Array.from([...strToU8('0 HEAD\n1 CHAR ANSEL\n1 NOTE '), 0xe2, 0x65])
  assert.ok(decodeFile(ansel).endsWith('é'))
})

test('preserve unknown fields, Unicode, escaped at signs and multiline notes', () => {
  const text = example.replace('1 OCCU Weefster', '1 _LOCAL waarde\n1 NOTE @@begin@@midden\n2 CONT tweede')
  const tree = parse(text)
  const ged5 = parse(convert(tree, '5.5.1').text)
  const roundTrip = parse(convert(ged5, '7.0').text)
  assert.equal(first(roundTrip.people[5], '_LOCAL')?.value, 'waarde')
  assert.equal(content(first(roundTrip.people[5], 'NOTE'), '7.0'), '@begin@@midden\ntweede')
  assert.equal(ged5.version, '5.5.1')
  assert.deepEqual(roundTrip.issues, [])
})

test('repair missing reciprocal records and trailer', () => {
  const tree = parse(example.replace('1 FAMC @F1@\n', '').replace('0 TRLR\n', ''))
  assert.ok(tree.blocked)
  const fixed = repair(tree)
  assert.deepEqual(fixed.issues, [])
  assert.equal(first(fixed.people[0], 'FAMC')?.value, '@F1@')
  assert.equal(write(repair(fixed).records), write(fixed.records))
})

test('explicit privacy wins over death evidence and repeat import baselines', () => {
  const ordinary = readTree(example)
  const restricted = readTree(example.replace('0 @F2@ FAM', '0 @F2@ FAM\n1 _LIV'))
  assert.equal(ordinary.people[0].status, 'deceased')
  assert.equal(restricted.people[0].status, 'unknown')
  const living = readTree(example.replace('0 @I1@ INDI', '0 @I1@ INDI\n1 _LIVING Y'))
  assert.equal(living.people[0].status, 'living')
})

test('blocked inputs cannot be repaired by silently dropping broken records', () => {
  const broken = parse(example.replace('1 BIRT', '4 BIRT'))
  assert.ok(broken.blocked)
  assert.throws(() => repair(broken))
  assert.throws(() => convert(broken))
  const dangling = parse(example.replace('1 HUSB @I4@', '1 HUSB @P7@'))
  assert.throws(() => combine(dangling, parse(example)))
})

test('encoding sniffing reads all of HEAD and distinguishes Latin-1, CP1252, BOM and ASCII', () => {
  const opening = '0 HEAD\n1 NOTE ' + ' '.repeat(17_000) + '\n1 GEDC\n2 VERS 5.5.1\n'
  const sample = (encoding: string, value: number) =>
    Uint8Array.from([
      ...strToU8(opening + '1 CHAR ' + encoding + '\n1 NOTE '),
      value,
      ...strToU8('\n0 TRLR\n'),
    ])
  assert.match(decodeInput(sample('CP1252', 128)).text, /€/)
  assert.match(decodeInput(sample('LATIN1', 128)).text, /\u0080/)
  assert.throws(() => decodeInput(sample('ASCII', 128)), hasDiagnostic('invalid-encoding'))
  const utf8bom = Uint8Array.from([239, 187, 191, ...strToU8(example)])
  assert.deepEqual(decodeInput(utf8bom), { text: example, encoding: 'UTF-8', bom: 'UTF-8' })
  const utf16 = Buffer.from('\ufeff' + opening + '1 CHAR UNICODE\n0 TRLR\n', 'utf16le')
  assert.equal(decodeInput(utf16).encoding, 'UTF-16LE')
  assert.equal(decodeInput(utf16).bom, 'UTF-16LE')
  assert.equal(decodeInput(utf16.swap16()).encoding, 'UTF-16BE')
  assert.throws(
    () => decodeInput(Buffer.from('\ufeff' + example, 'utf16le')),
    hasDiagnostic('version-7-encoding'),
  )
  const invalid = Uint8Array.of(...strToU8(example.slice(0, -8)), 0xc3, 0x28)
  assert.throws(() => decodeFile(invalid), hasDiagnostic('invalid-encoding'))
  const ansel = Uint8Array.from([...strToU8(opening + '1 CHAR ANSEL\n1 NOTE '), 0xea, 0xe2, 0x61, 0xc4])
  assert.ok(decodeFile(ansel).endsWith('a\u030a\u0301'.normalize('NFC') + '♯'))
})

test('the line tokenizer preserves UTF-8 code points and CRLF boundaries across single-byte chunks', () => {
  const lines = [
    ...decodeLines(Array.from(strToU8('\ufeff0 HEAD\r\n1 NOTE Zoë\n0 TRLR'), (byte) => Uint8Array.of(byte))),
  ]
  assert.deepEqual(lines, [
    { text: '0 HEAD', line: 1 },
    { text: '1 NOTE Zoë', line: 2 },
    { text: '0 TRLR', line: 3 },
  ])
  assert.throws(() => [...decodeLines([Uint8Array.of(0xff)])], hasDiagnostic('invalid-encoding'))
})

test('the parser keeps the preceding valid stack, counts all errors, and never repairs a misplaced trailer', () => {
  const text = example.replace('2 DATE 12 MAY 1874', '2  DATE 12 MAY 1874\n2 PLAC Plaatsvoorbeeld')
  const broken = parse(text)
  assert.ok(broken.blocked)
  assert.equal(broken.errorCount, 1)
  assert.equal(first(first(broken.people[0], 'BIRT'), 'PLAC')?.value, 'Plaatsvoorbeeld')
  assert.equal(parse(example.replace('0 TRLR', 'dit is ongeldig\n'.repeat(104) + '0 TRLR')).errorCount, 104)
  assert.equal(
    parse(example.replace('0 TRLR', 'dit is ongeldig\n'.repeat(104) + '0 TRLR')).issues.length,
    100,
  )
  assert.throws(() => repair(parse(example + '0 @I7@ INDI\n1 NAME Zoë /Voorbeeld/\n')))
  assert.ok(parse(example.replace('1 BIRT', '1 @R1@ BIRT')).blocked)
  assert.ok(parse(example.replace('1 BIRT', '1 birt')).blocked)
  assert.ok(parse(example.replace('1 OCCU Weefster', '1 OCCU Onjuist\u0001')).blocked)
  assert.ok(parse(example.replace('0 TRLR', '0 TRLR\n1 NOTE Waarde')).blocked)
  assert.ok(parse(example.replace('0 HEAD', '0 @H1@ HEAD')).blocked)
  assert.ok(
    parse(example.replace('1 HUSB @I4@', '1 HUSB @VOID@')).issues.every(
      ({ code }) => code !== 'void-pointer',
    ),
  )
  assert.ok(
    parse(example.replace('2 VERS 7.0', '2 VERS 5.5.1').replace('1 HUSB @I4@', '1 HUSB @VOID@')).issues.some(
      ({ code }) => code === 'void-pointer',
    ),
  )
  assert.throws(() => write([field('NOTE', 'regel\nregel')]), hasDiagnostic('invalid-output-line'))
})

test('reciprocal repair can restore a missing family child or spouse from an explicit person link', () => {
  const tree = parse(example.replace('1 CHIL @I5@\n', '').replace('1 HUSB @I4@\n', ''))
  assert.equal(tree.issues.filter(({ code }) => code === 'missing-family-link').length, 2)
  const fixed = repair(tree)
  assert.equal(first(fixed.families[1], 'CHIL')?.value, '@I5@')
  assert.equal(first(fixed.families[1], 'HUSB')?.value, '@I4@')
  assert.equal(fixed.issueCount, 0)
})

test('restricted family assertions stay private on both sides, including after repair', () => {
  const hidden = example
    .replace('1 FAMS @F2@', '1 FAMS @F2@\n2 _PRIVATE Y')
    .replace('1 FAMC @F2@', '1 FAMC @F2@\n2 _PRIVATE Y')
    .replace('2 DATE 1898', '2 DATE 1898\n2 SOUR @S1@')
  function check(input: string | ReturnType<typeof parse>) {
    const { people, sources } = readTree(input)
    assert.deepEqual(people.find(({ id }) => id === 'I1')?.partners, [])
    assert.deepEqual(people.find(({ id }) => id === 'I4')?.partners, [])
    assert.deepEqual(people.find(({ id }) => id === 'I5')?.parents, [])
    assert.ok(people.every(({ events }) => events.every(({ type }) => type !== 'Huwelijk')))
    assert.equal(sources.length, 0)
  }
  check(hidden)
  const repaired = repair(parse(hidden.replace('1 WIFE @I1@\n', '').replace('1 CHIL @I5@\n', '')))
  const family = repaired.byId.get('@F2@')
  assert.equal(restricted(first(family, 'WIFE')), true)
  assert.equal(restricted(first(family, 'CHIL')), true)
  check(repaired)
})

test('conversion preserves dates, concatenation boundaries and legacy text while reporting extensions', () => {
  const prior = parse(
    example
      .replace('2 VERS 7.0', '2 VERS 5.5.1')
      .replace('2 DATE 12 MAY 1874', '2 DATE 30 JAN 1648/9')
      .replace('2 DATE 1898', '2 DATE @#DFRENCH R@ 3 VEND 2')
      .replace('1 OCCU Weefster', '1 OCCU Weefster\n1 NOTE begin@\n2 CONC @einde\n1 OBJE\n2 FILE beeld.png'),
  )
  const current = convert(prior, '7.0')
  const currentTree = parse(current.text)
  assert.equal(first(first(currentTree.people[0], 'BIRT'), 'DATE')?.value, '30 JAN 1649')
  assert.match(current.text, /3 PHRASE 30 JAN 1648\/9/)
  assert.match(current.text, /DATE FRENCH_R 3 VEND 2/)
  assert.equal(content(first(currentTree.people[5], 'NOTE'), '7.0'), 'begin@einde')
  assert.ok(
    current.diagnostics.some(({ code, params }) => code === 'preserved-extension' && params.tag === 'OBJE'),
  )
  const back = convert(currentTree, '5.5.1')
  assert.match(back.text, /DATE 30 JAN 1648\/9/)
  assert.match(back.text, /DATE @#DFRENCH R@ 3 VEND 2/)

  const text = 'ë'.repeat(125) + ' @@ ' + ' 📜 '.repeat(100)
  const long = parse(example.replace('1 OCCU Weefster', '1 NOTE ' + text))
  const converted = convert(long, '5.5.1')
  assert.ok(converted.text.split('\r\n').every((line) => strToU8(line + '\r\n').length <= 255))
  const roundTrip = parse(converted.text)
  assert.equal(content(first(roundTrip.people[5], 'NOTE'), '5.5.1'), text)
  const longName = parse(example.replace('1 NAME René /Maes/', '1 NAME ' + 'ë'.repeat(300)))
  assert.throws(() => convert(longName, '5.5.1'), hasDiagnostic('output-line-too-long'))
  assert.throws(() => convert(long, '8.0'), hasDiagnostic('invalid-target'))
  assert.doesNotMatch(convert(parse(example.replace('1 GEDC', '1 CHAR UTF-8\n1 GEDC')), '7.0').text, /1 CHAR/)
  const dangling = parse(example.replace('1 OCCU Weefster', '1 OCCU Weefster\n1 _WITNESS @U1@'))
  assert.match(convert(dangling, '5.5.1').text, /1 SUBM @U2@/)
})

test('combining accepts GEDCOM 7 patch versions and reports conflicting place formats', () => {
  const left = parse(example.replace('1 SOUR Patroniem', '1 PLAC\n2 FORM Plaats, Land'))
  const right = parse(
    example.replace('1 SOUR Patroniem', '1 PLAC\n2 FORM Plaats, Regio').replace('7.0', '7.0.18'),
  )
  const combined = combine(left, right)
  assert.equal(combined.people.length, 12)
  assert.ok(combined.issues.some(({ code }) => code === 'conflicting-place-form'))
  assert.equal(first(first(combined.records[0], 'PLAC'), 'FORM')?.value, 'Plaats, Land')
})

test('merge joins reciprocal link evidence, preserves restrictions, and detects an explicit sex conflict', () => {
  const family = `0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Anna /Voorbeeld/
1 RESN PRIVACY
1 FAMC @F1@
2 _FIRST Eerst
1 ASSO @I2@
0 @I2@ INDI
1 NAME Anna /Tweede/
1 RESN CONFIDENTIAL, LOCKED
1 FAMC @F1@
2 _SECOND Tweede
0 @F1@ FAM
1 CHIL @I1@
2 _FIRST Eerst
1 CHIL @I2@
2 _SECOND Tweede
0 TRLR
`
  const merged = mergePeople(parse(family), '@I1@', '@I2@')
  assert.equal(merged.issueCount, 0)
  assert.deepEqual(
    first(merged.families[0], 'CHIL')?.children.map(({ tag }) => tag),
    ['_FIRST', '_SECOND'],
  )
  assert.deepEqual(
    first(merged.people[0], 'FAMC')?.children.map(({ tag }) => tag),
    ['_FIRST', '_SECOND'],
  )
  assert.equal(first(merged.people[0], 'RESN')?.value, 'PRIVACY, CONFIDENTIAL, LOCKED')
  assert.equal(first(merged.people[0], 'ASSO'), undefined)
  const conflict = parse(
    family
      .replace('1 RESN PRIVACY', '1 SEX F\n1 RESN PRIVACY')
      .replace('1 RESN CONFIDENTIAL', '1 SEX M\n1 RESN CONFIDENTIAL'),
  )
  assert.throws(() => mergePeople(conflict, '@I1@', '@I2@'), hasDiagnostic('conflicting-sex'))
})

test('split reserves dangling IDs, leaves unused relationship roles, and rejects privacy-only selections', () => {
  const input = example
    .replace('1 FAMS @F2@', '1 FAMS @F2@\n1 FAMC @F2@\n1 RESN LOCKED\n1 _LINK @I7@')
    .replace('1 WIFE @I1@', '1 WIFE @I1@\n1 CHIL @I1@')
  const tree = parse(input)
  const role = tree.people[0].children.findIndex((item) => item.tag === 'FAMS')
  const privacy = tree.people[0].children.findIndex((item) => item.tag === 'RESN')
  const split = splitPerson(tree, '@I1@', 'Marie /Nieuwe/', new Set([role]))
  assert.equal(first(split.families[1], 'WIFE')?.value, '@I8@')
  assert.equal(first(split.families[1], 'CHIL')?.value, '@I1@')
  assert.equal(first(split.people[1], 'RESN')?.value, 'LOCKED')
  assert.throws(() => splitPerson(tree, '@I1@', 'Marie /Nieuwe/', new Set([privacy])))
  assert.throws(() => branch(tree, '@I1@', 'ancestors', NaN))
  assert.throws(() => extract(tree, new Set(['@F1@'])))
  const extracted = extract(
    parse(example.replace('1 CHIL @I1@', '1 CHIL @I1@\n1 CHIL @I1@')),
    new Set(['@I1@']),
  )
  assert.equal(extracted.families.length, 0)
  assert.ok(extracted.omissions.some(({ code }) => code === 'omitted-pointer'))
})

test('possible duplicates include multiple identifiers, typed external IDs and baptism dates', () => {
  const sample = parse(`0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NAME Clara /Voorbeeld/
1 UID first
1 _UID second
1 EXID identifier
2 TYPE register1
0 @I2@ INDI
1 NAME Zoë /Voorbeeld/
1 UID second
0 @I3@ INDI
1 NAME Anna /Voorbeeld/
1 EXID identifier
2 TYPE register2
0 @I4@ INDI
1 NAME Jo /Voorbeeld/
1 CHR
2 DATE 1870
0 @I5@ INDI
1 NAME Josef /Anders/
1 NAME Jo /Voorbeeld/
1 BAPM
2 DATE 1870
0 TRLR
`)
  assert.deepEqual(
    candidates(sample).matches.map(({ left, right, reasonCode }) => [left.id, right.id, reasonCode]),
    [
      ['@I1@', '@I2@', 'identity'],
      ['@I4@', '@I5@', 'name-and-date'],
    ],
  )
})

test('display conversion withholds restricted nested evidence and keeps reviewed citation details', () => {
  const text = example
    .replace(
      '1 NAME Marie /de Wilde/',
      '1 NAME Marie /de Wilde/ Jr\n2 SPFX de\n2 SURN Wilde\n2 NSFX Jr\n1 NAME Verzwegen /Naam/\n2 RESN CONFIDENTIAL',
    )
    .replace('2 DATE 12 MAY 1874', '2 DATE 12 MAY 1874 (BET JAN EN FEB)')
    .replace(
      '2 SOUR @S1@',
      '2 SOUR @S1@\n3 PAGE Folio 12\n3 DATA\n4 TEXT Voorbeeldakte\n3 QUAY 3\n2 SNOTE @N1@\n2 SNOTE @N2@',
    )
    .replace(
      '1 DEAT\n2 DATE 1942',
      '1 OCCU Verborgen beroep\n2 RESN CONFIDENTIAL\n1 DEAT\n2 DATE 1942\n1 FACT Verborgen feit\n2 RESN CONFIDENTIAL',
    )
    .replace('1 BIRT\n2 DATE 1872', '1 BIRT\n2 DATE 1872\n1 DEAT Y')
    .replace(
      '0 TRLR',
      '0 @N1@ SNOTE Voorbeeldnotitie\n0 @N2@ SNOTE Verborgen notitie\n1 RESN CONFIDENTIAL\n0 TRLR',
    )
  const { people, sources } = readTree(text)
  assert.equal(people[0].last, 'de Wilde Jr')
  assert.equal(people[0].birth, '12 mei 1874 (BET JAN EN FEB)')
  assert.equal(people[0].occupation, '')
  assert.deepEqual(people[0].aliases, [])
  assert.equal(people[0].events[0].description, 'Voorbeeldnotitie')
  assert.ok(people[0].events.at(-1)?.description?.includes('Jozef Maes'))
  assert.deepEqual(
    people[0].events.map(({ type }) => type),
    ['Geboorte', 'Overlijden', 'Huwelijk'],
  )
  const citation = sources.find((source) => source.id === people[0].events[0].sourceId)
  assert.equal(citation?.citation, 'Folio 12 · Bronkwaliteit 3')
  assert.equal(citation?.text, 'Voorbeeldakte')
  const restrictedFamily = readTree(text.replace('1 MARR\n2 DATE', '1 MARR\n2 RESN CONFIDENTIAL\n2 DATE'))
  assert.ok(restrictedFamily.people.every((person) => person.events.every(({ type }) => type !== 'Huwelijk')))
  const restrictedSource = readTree(text.replace('3 PAGE Folio 12', '3 RESN CONFIDENTIAL\n3 PAGE Folio 12'))
  assert.equal(restrictedSource.sources.length, 0)
  assert.equal(restrictedSource.people[0].events[0].sourceId, undefined)
})

test('archive verification keeps unverified input and its pure JavaScript SHA-256 agrees with Node', async () => {
  const bytes = strToU8(example)
  const digest = createHash('sha256').update(bytes).digest('hex')
  for (const size of [0, 1, 55, 56, 63, 64, 65, bytes.length]) {
    const testBytes = bytes.subarray(0, size)
    assert.equal(sha256Fallback(testBytes), createHash('sha256').update(testBytes).digest('hex'))
  }
  let removed = false
  const parts = gzipSync(bytes)
  const content = [parts.subarray(0, 1), parts.subarray(1, 2), parts.subarray(2)]
    .map((part) => Buffer.from(part).toString('base64'))
    .join('.')
  const archive = {
    textContent: content,
    dataset: { digest: '0'.repeat(64) },
    remove() {
      removed = true
    },
  }
  await assert.rejects(loadArchive(archive as unknown as HTMLElement), hasDiagnostic('invalid-archive'))
  assert.equal(removed, false)
  archive.dataset.digest = digest
  const tree = await loadArchive(archive as unknown as HTMLElement)
  assert.equal(tree.people.length, 6)
  assert.equal(removed, true)
})

test('read stored ZIP and streaming ZIP members with data descriptors and ignore attachments', () => {
  const gedcom = strToU8(example)
  assert.equal(decodeFile(zipSync({ 'gezin.ged': [gedcom, { level: 0 }] })), example)
  const parts: Uint8Array[] = []
  const archive = new Zip((error, chunk) => {
    if (error) throw error
    parts.push(chunk)
  })
  const attachment = new ZipDeflate('media/afbeelding.png')
  archive.add(attachment)
  attachment.push(strToU8('fictieve bijlage'), true)
  const record = new ZipDeflate('gezin.ged')
  archive.add(record)
  record.push(gedcom.subarray(0, 100))
  record.push(gedcom.subarray(100), true)
  archive.end()
  const bytes = Buffer.concat(parts)
  const original = Buffer.from(bytes)
  assert.equal(decodeFile(bytes), example)
  assert.deepEqual(bytes, original)
  // Older streaming archives may omit the four-byte data-descriptor signature.
  const central = bytes.readUInt32LE(bytes.length - 6)
  const withoutSignature = Buffer.concat([bytes.subarray(0, central - 16), bytes.subarray(central - 12)])
  withoutSignature.writeUInt32LE(central - 4, withoutSignature.length - 6)
  assert.equal(decodeFile(withoutSignature), example)
})

test('reject incomplete ZIP structures and inconsistent content checksums or lengths', () => {
  const archive = zipSync({ 'gezin.ged': strToU8(example) })
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength)
  const end = archive.length - 22
  const central = view.getUint32(end + 16, true)
  assert.throws(() => decodeFile(archive.subarray(0, end)), hasDiagnostic('invalid-zip'))
  assert.throws(() => decodeFile(archive.subarray(0, central)), hasDiagnostic('invalid-zip'))
  const mismatchedName = archive.slice()
  mismatchedName[central + 46] += 1
  assert.throws(() => decodeFile(mismatchedName), hasDiagnostic('invalid-zip'))
  const incorrectCrc = archive.slice()
  const crcView = new DataView(incorrectCrc.buffer, incorrectCrc.byteOffset, incorrectCrc.byteLength)
  const crc = view.getUint32(14, true) ^ 1
  crcView.setUint32(14, crc, true)
  crcView.setUint32(central + 16, crc, true)
  assert.throws(() => decodeFile(incorrectCrc), hasDiagnostic('invalid-zip'))
  const incorrectLength = archive.slice()
  const lengthView = new DataView(
    incorrectLength.buffer,
    incorrectLength.byteOffset,
    incorrectLength.byteLength,
  )
  const length = view.getUint32(22, true) + 1
  lengthView.setUint32(22, length, true)
  lengthView.setUint32(central + 24, length, true)
  assert.throws(() => decodeFile(incorrectLength), hasDiagnostic('invalid-zip'))
  const unsupported = archive.slice()
  new DataView(unsupported.buffer, unsupported.byteOffset, unsupported.byteLength).setUint32(
    end + 16,
    0xffffffff,
    true,
  )
  assert.throws(() => decodeFile(unsupported), hasDiagnostic('unsupported-zip64'))
})

test('required pointers block literal and missing payloads while retaining valid inline records', () => {
  for (const [original, replacement, tag] of [
    ['1 WIFE @I1@', '1 WIFE', 'WIFE'],
    ['1 HUSB @I4@', '1 HUSB Jozef', 'HUSB'],
    ['1 CHIL @I5@', '1 CHIL', 'CHIL'],
    ['1 FAMS @F2@', '1 FAMS F2', 'FAMS'],
    ['1 FAMC @F1@', '1 FAMC', 'FAMC'],
    ['2 SOUR @S1@', '2 SOUR Een bron', 'SOUR'],
  ]) {
    const malformed = parse(example.replace(original, replacement))
    assert.ok(malformed.blocked)
    assert.ok(malformed.issues.some((issue) => issue.code === 'required-pointer' && issue.params.tag === tag))
  }
  const modern = parse(
    example.replace('2 SOUR @S1@', '2 SOUR @VOID@').replace('1 WIFE @I1@', '1 WIFE @VOID@'),
  )
  assert.equal(modern.blocked, false)
  const legacy = parse(
    example
      .replace('2 VERS 7.0', '2 VERS 5.5.1')
      .replace('2 SOUR @S1@', '2 SOUR Een bron\n3 TEXT Een akte')
      .replace(
        '1 OCCU Weefster',
        '1 OCCU Weefster\n1 ALIA Een andere naam\n1 NOTE Een notitie\n1 OBJE\n2 FILE bestand.png',
      )
      .replace(
        '1 TITL Geboorteregister Lokeren',
        '1 TITL Geboorteregister Lokeren\n1 REPO\n2 NOTE Een bewaarplaats',
      ),
  )
  assert.equal(legacy.blocked, false)
  const migrated = convert(legacy, '7.0')
  assert.match(migrated.text, /1 _ALIA Een andere naam/)
  assert.match(migrated.text, /1 REPO @VOID@/)
  assert.equal(parse(migrated.text).blocked, false)
})

test('preserve GEDCOM 5.5 BLOB as an extension when writing 5.5.1', () => {
  const input = parse(
    example
      .replace('2 VERS 7.0', '2 VERS 5.5')
      .replace('0 TRLR', '0 @O1@ OBJE\n1 BLOB Zmlj\n2 CONC dGlvbg==\n0 TRLR'),
  )
  const converted = convert(input, '5.5.1')
  const result = parse(converted.text)
  assert.equal(content(first(result.byId.get('@O1@'), '_BLOB'), '5.5.1'), 'ZmljdGlvbg==')
  assert.ok(
    converted.diagnostics.some(
      (entry) => entry.code === 'preserved-extension' && entry.params.tag === 'BLOB',
    ),
  )
  assert.equal(converted.warnings.get('BLOB'), 1)
})

test('restricted recognises _RESN and _PRIV consistently and splitPerson keeps _PRIV on both sides', () => {
  const input = parse(
    [
      '0 HEAD',
      '1 GEDC',
      '2 VERS 5.5.1',
      '1 CHAR UTF-8',
      '0 @I1@ INDI',
      '1 NAME Jan /Test/',
      '1 _PRIV y',
      '1 DEAT',
      '2 DATE 1890',
      '1 BIRT',
      '2 DATE 1830',
      '0 @I2@ INDI',
      '1 NAME Anna /Test/',
      '1 _RESN privacy',
      '1 DEAT',
      '2 DATE 1895',
      '0 @I3@ INDI',
      '1 NAME Karel /Test/',
      '1 _PRIV N',
      '1 DEAT',
      '2 DATE 1895',
      '0 TRLR',
    ].join('\n'),
  )
  assert.equal(restricted(input.byId.get('@I1@')), true)
  assert.equal(restricted(input.byId.get('@I2@')), true)
  assert.equal(restricted(input.byId.get('@I3@')), false)
  assert.throws(
    () => splitPerson(input, '@I1@', 'Tweede /Test/', new Set([1])),
    hasDiagnostic('invalid-split-fields'),
  )
  const after = splitPerson(input, '@I1@', 'Tweede /Test/', new Set([2]))
  assert.equal(restricted(after.byId.get('@I1@')), true)
  assert.equal(restricted(after.byId.get('@I4@')), true)
})

test('workshop preserves secondary SEX evidence, cloned privacy nodes, deep write guard, and synthetic line-0 IDs', () => {
  const family = [
    '0 HEAD',
    '1 GEDC',
    '2 VERS 7.0',
    '0 @I1@ INDI',
    '1 NAME Jan /Test/',
    '1 SEX M',
    '2 SOUR @S1@',
    '0 @I2@ INDI',
    '1 NAME Jan /Test/',
    '1 SEX M',
    '2 RESN CONFIDENTIAL',
    '0 @S1@ SOUR',
    '1 TITL Register',
    '0 TRLR',
  ].join('\n')
  const merged = mergePeople(parse(family), '@I1@', '@I2@')
  const sex = first(merged.byId.get('@I1@'), 'SEX')
  assert.ok(sex?.children.some((c) => c.tag === 'SOUR'))
  assert.ok(sex?.children.some((c) => c.tag === 'RESN'))

  // splitPerson clones shared privacy nodes instead of aliasing object references.
  const withPrivacy = parse(
    '0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NAME A /B/\n1 RESN LOCKED\n1 BIRT\n2 DATE 1890\n0 TRLR',
  )
  const split = splitPerson(withPrivacy, '@I1@', 'C /D/', new Set([2]))
  assert.notEqual(first(split.byId.get('@I1@'), 'RESN'), first(split.byId.get('@I2@'), 'RESN'))

  // write() rejects depth > 99 that parse() cannot read back.
  let deep = field('NOTE', 'leaf')
  for (let i = 0; i < 100; i++) deep = field('NOTE', '', [deep])
  assert.throws(() => write([field('HEAD'), deep, field('TRLR')]), hasDiagnostic('invalid-output-line'))

  // convert() preserves restrictions attached under CONC/CONT instead of dropping them.
  const withSub = parse(
    '0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME A /B/\n1 NOTE Line\n2 CONT More\n3 RESN PRIVACY\n0 TRLR',
  )
  const converted = convert(withSub, '7.0')
  assert.match(converted.text, /RESN PRIVACY/)

  // bridge.ts assigns unique synthetic IDs to programmatic line-0 nodes.
  const head = field('HEAD', '', [field('GEDC', '', [field('VERS', '7.0')])])
  const p1 = field('INDI', '', [field('NAME', 'A /One/')])
  const p2 = field('INDI', '', [field('NAME', 'B /Two/')])
  const parsed = parse(
    '0 HEAD\n1 GEDC\n2 VERS 7.0\n0 @I1@ INDI\n1 NAME A /One/\n0 @I2@ INDI\n1 NAME B /Two/\n0 TRLR',
  )
  parsed.people[0].id = ''
  parsed.people[0].line = 0
  parsed.people[1].id = ''
  parsed.people[1].line = 0
  assert.ok(head && p1 && p2)
  const bridged = readTree(parsed)
  assert.equal(bridged.people.length, 2)
  assert.notEqual(bridged.people[0].id, bridged.people[1].id)

  // getHeader trims VERS trailing spaces and top-level 5.5.1 NOTE @handle@ is not treated as a pointer.
  const trimmed = parse('0 HEAD\n1 GEDC\n2 VERS 7.0 \n0 @N1@ NOTE @handle@\n0 TRLR')
  assert.equal(trimmed.version, '7.0')
  const legacyNote = parse(
    '0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME A /B/\n0 @N1@ NOTE @handle@\n0 TRLR',
  )
  assert.doesNotThrow(() => combine(legacyNote, legacyNote))
  assert.match(convert(legacyNote, '5.5.1').text, /0 @N1@ NOTE @handle@/)
  assert.match(convert(legacyNote, '7.0').text, /0 @N1@ SNOTE @@handle@/)
})
