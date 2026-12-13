import { Unzip, UnzipInflate } from 'fflate'

export const maxGedcomBytes = 64 * 1024 * 1024
export const compressedChunkBytes = 4096
const maxLines = 2_500_000
const shownIssues = 100

// Keep the Dutch compatibility message in one place. Callers can localize by code and params.
const diagnosticText = {
  'file-too-large': () => 'Het bestand is groter dan 64 MB.',
  'invalid-zip': () => 'Kies een geldig archief met één GEDCOM-bestand in de hoofdmap.',
  'unsupported-zip64': () => 'Kies een gewoon ZIP-archief zonder ZIP64.',
  'unsupported-zip-entry': () => 'Kies een ZIP-archief zonder versleuteling, met gewone ZIP-compressie.',
  'missing-zip-entry': () => 'Geen GEDCOM-bestand gevonden in het archief.',
  'invalid-archive': () => 'Het privéarchief is beschadigd.',
  'ansel-character': ({ byte }: { byte: number }) =>
    'Onbekend ANSEL-teken op byte ' + byte + '. Exporteer als UTF-8.',
  'ansel-incomplete': () => 'Onvolledig ANSEL-teken aan het einde van het bestand.',
  'unknown-encoding': ({ encoding }: { encoding: string }) =>
    'Onbekende tekenset: ' + encoding + '. Exporteer als UTF-8.',
  'invalid-encoding': () => 'De tekenset komt niet overeen met het bestand. Exporteer als UTF-8.',
  'version-7-encoding': () => 'GEDCOM 7 gebruikt UTF-8. Exporteer het bestand opnieuw.',
  'line-limit': () => 'Het bestand heeft meer dan 2,5 miljoen regels.',
  'invalid-line': () => 'Controleer de regel en het inspringniveau.',
  'missing-head': () => 'Het bestand begint niet met een GEDCOM-kop (0 HEAD).',
  'unsupported-version': () => 'Deze versie is onbekend. Kies GEDCOM 5.5, 5.5.1 of 7.0.',
  'missing-trailer': () => 'De afsluitregel (0 TRLR) ontbreekt.',
  'misplaced-header-trailer': () => 'Controleer de plaats van de kop en de afsluitregel.',
  'invalid-header-trailer': () =>
    'De kop en afsluitregel hebben geen nummer of waarde. De afsluitregel staat alleen.',
  'invalid-id': ({ id }: { id: string }) => 'Dubbel of ongeldig nummer ' + id,
  'missing-pointer': ({ value }: { value: string }) => 'Verwijzing naar ontbrekend gegeven ' + value,
  'pointer-type': ({ tag, value }: { tag: string; value: string }) =>
    'Onjuist type verwijzing bij ' + tag + ' naar ' + value,
  'required-pointer': ({ tag }: { tag: string }) => 'Vul een geldige verwijzing in bij ' + tag + '.',
  'unexpected-pointer': ({ tag }: { tag: string }) => 'Controleer de verwijzing bij ' + tag + '.',
  'void-pointer': () => 'Deze lege verwijzing is alleen toegestaan in GEDCOM 7.',
  'legacy-conc': () => 'Samengevoegde regel (CONC) is verouderd in GEDCOM 7.',
  'missing-person-link': ({ id }: { id: string }) => 'De persoon mist een koppeling terug naar gezin ' + id,
  'missing-family-link': ({ id }: { id: string }) => 'Het gezin mist een koppeling terug naar persoon ' + id,
  'invalid-output-line': () => 'Een veld bevat een ongeldig nummer, label of regeleinde.',
  'blocked-dataset': () => 'Herstel de blokkerende meldingen in het origineel en open het opnieuw.',
  'incompatible-versions': () => 'Zet beide bestanden eerst om naar dezelfde GEDCOM-versie.',
  'custom-grammar': () => 'Archieven met een eigen tagwoordenboek vereisen een handmatige vergelijking.',
  'dangling-pointer': () =>
    'Controleer eerst de ontbrekende verwijzingen om verkeerde koppelingen te voorkomen.',
  'conflicting-place-form': () =>
    'De plaatsindeling verschilt. De combinatie houdt de plaatsindeling van het eerste bestand.',
  'invalid-person': () => 'Kies een persoon met een geldig nummer.',
  'invalid-depth': () => 'Kies een heel aantal stappen.',
  'empty-branch': () => 'Deze tak bevat geen personen.',
  'invalid-merge': () => 'Kies twee verschillende personen.',
  'related-by-descent': () => 'Deze personen zijn voorouder en nakomeling van elkaar.',
  'related-as-partners': () => 'Deze personen zijn partners.',
  'conflicting-sex': () =>
    'De geregistreerde geslachten verschillen. Controleer de oorspronkelijke gegevens.',
  'invalid-split-name': () => 'Vul een geldige tweede naam in.',
  'invalid-split-fields': () =>
    'Selecteer geldige velden. De eerste naam hoort bij de oorspronkelijke persoon.',
  'output-line-too-long': ({ tag }: { tag: string }) =>
    'Het veld ' + tag + ' past niet op één regel in GEDCOM 5.5.1.',
  'invalid-target': () => 'Kies GEDCOM 5.5.1 of 7.0 als uitvoerformaat.',
  'incompatible-field': ({ tag }: { tag: string }) => 'Controleer ' + tag + ' in de gekozen GEDCOM-versie.',
  'preserved-extension': ({ tag }: { tag: string }) =>
    'Het oorspronkelijke veld ' + tag + ' blijft bewaard als uitbreiding.',
  'converted-field': ({ tag }: { tag: string }) => 'Het veld ' + tag + ' is aangepast.',
  'omitted-record': ({ tag }: { tag: string }) => 'Het gegeven ' + tag + ' valt buiten deze tak.',
  'omitted-pointer': ({ tag }: { tag: string }) => 'De koppeling ' + tag + ' valt buiten deze tak.',
  'duplicate-display-id': () => 'Controleer de persoons- en bronnummers. Sommige nummers zijn dubbel.',
} as const

export type DiagnosticCode = keyof typeof diagnosticText
type DiagnosticArgs<Code extends DiagnosticCode> = Parameters<(typeof diagnosticText)[Code]>
export type Diagnostic<Code extends DiagnosticCode = DiagnosticCode> = {
  [Key in Code]: { code: Key; params: DiagnosticArgs<Key>[0]; message: string }
}[Code]

export function diagnostic<Code extends DiagnosticCode>(
  code: Code,
  ...args: DiagnosticArgs<Code>
): Diagnostic<Code> {
  const format = diagnosticText[code] as (...values: DiagnosticArgs<Code>) => string
  return { code, params: args[0], message: format(...args) } as Diagnostic<Code>
}

export class GedcomError<Code extends DiagnosticCode = DiagnosticCode> extends Error {
  readonly diagnostic: Diagnostic<Code>

  constructor(code: Code, ...args: DiagnosticArgs<Code>) {
    const detail = diagnostic(code, ...args)
    super(detail.message)
    this.name = 'GedcomError'
    this.diagnostic = detail
  }
}

// ANSI/NISO Z39.47 and the GEDCOM additions. Paired half marks use their compatible Unicode forms.
const accents: Record<number, string> = {
  0xe0: '\u0309',
  0xe1: '\u0300',
  0xe2: '\u0301',
  0xe3: '\u0302',
  0xe4: '\u0303',
  0xe5: '\u0304',
  0xe6: '\u0306',
  0xe7: '\u0307',
  0xe8: '\u0308',
  0xe9: '\u030c',
  0xea: '\u030a',
  0xeb: '\ufe20',
  0xec: '\ufe21',
  0xed: '\u0315',
  0xee: '\u030b',
  0xef: '\u0310',
  0xf0: '\u0327',
  0xf1: '\u0328',
  0xf2: '\u0323',
  0xf3: '\u0324',
  0xf4: '\u0325',
  0xf5: '\u0333',
  0xf6: '\u0332',
  0xf7: '\u0326',
  0xf8: '\u031c',
  0xf9: '\u032e',
  0xfa: '\ufe22',
  0xfb: '\ufe23',
  0xfc: '\u0338',
  0xfe: '\u0313',
}
const spacing: Record<number, string> = {
  0x88: '\u0098',
  0x89: '\u009c',
  0x8d: '\u200d',
  0x8e: '\u200c',
  0xa1: 'Ł',
  0xa2: 'Ø',
  0xa3: 'Đ',
  0xa4: 'Þ',
  0xa5: 'Æ',
  0xa6: 'Œ',
  0xa7: 'ʹ',
  0xa8: '·',
  0xa9: '♭',
  0xaa: '®',
  0xab: '±',
  0xac: 'Ơ',
  0xad: 'Ư',
  0xae: 'ʼ',
  0xb0: 'ʻ',
  0xb1: 'ł',
  0xb2: 'ø',
  0xb3: 'đ',
  0xb4: 'þ',
  0xb5: 'æ',
  0xb6: 'œ',
  0xb7: 'ʺ',
  0xb8: 'ı',
  0xb9: '£',
  0xba: 'ð',
  0xbc: 'ơ',
  0xbd: 'ư',
  0xbe: '□',
  0xbf: '■',
  0xc0: '°',
  0xc1: 'ℓ',
  0xc2: '℗',
  0xc3: '©',
  0xc4: '♯',
  0xc5: '¿',
  0xc6: '¡',
  0xc7: 'ß',
  0xc8: '€',
  0xcd: 'e',
  0xce: 'o',
  0xcf: 'ß',
}

function decodeAnsel(bytes: Uint8Array) {
  const output: string[] = []
  const buffer: string[] = []
  let marks = ''
  let offset = 0
  for (const byte of bytes) {
    const position = offset++
    const accent = accents[byte]
    if (accent) {
      if (marks.length >= 1024) throw new GedcomError('ansel-character', { byte: position })
      marks += accent
      continue
    }
    const character = byte < 128 ? String.fromCharCode(byte) : spacing[byte]
    if (!character || (marks.length && byte < 32))
      throw new GedcomError('ansel-character', { byte: position })
    buffer.push(character + marks)
    marks = ''
    if (buffer.length === 8192) {
      output.push(buffer.join(''))
      buffer.length = 0
    }
  }
  if (marks.length) throw new GedcomError('ansel-incomplete')
  output.push(buffer.join(''))
  return output.join('').normalize('NFC')
}

export function joinBytes(chunks: Uint8Array[], length: number) {
  const output = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

const zipSignature = {
  local: 0x04034b50,
  central: 0x02014b50,
  end: 0x06054b50,
  zip64Locator: 0x07064b50,
  descriptor: 0x08074b50,
}
const zipCentralHeader = 46
const zipLocalHeader = 30
const zipEndRecord = 22
const zipDescriptorFlag = 0x08
const zipWordMax = 0xffff
const zipLongMax = 0xffffffff

interface ZipMember {
  name: Uint8Array
  localOffset: number
  flags: number
  method: number
  crc: number
  compressed: number
  original: number
}

function zip32ExtraFields(view: DataView, start: number, end: number) {
  for (let offset = start; offset < end;) {
    if (offset + 4 > end) throw new GedcomError('invalid-zip')
    if (view.getUint16(offset, true) === 1) throw new GedcomError('unsupported-zip64')
    offset += 4 + view.getUint16(offset + 2, true)
    if (offset > end) throw new GedcomError('invalid-zip')
  }
}

function zipMembers(bytes: Uint8Array, view: DataView) {
  const searchStart = Math.max(0, bytes.length - zipEndRecord - zipWordMax)
  let end = bytes.length - zipEndRecord
  while (
    end >= searchStart &&
    (view.getUint32(end, true) !== zipSignature.end ||
      end + zipEndRecord + view.getUint16(end + 20, true) !== bytes.length)
  )
    end--
  if (end < searchStart) throw new GedcomError('invalid-zip')
  const count = view.getUint16(end + 10, true)
  const size = view.getUint32(end + 12, true)
  const start = view.getUint32(end + 16, true)
  if (
    count === zipWordMax ||
    size === zipLongMax ||
    start === zipLongMax ||
    (end >= 20 && view.getUint32(end - 20, true) === zipSignature.zip64Locator)
  )
    throw new GedcomError('unsupported-zip64')
  if (
    view.getUint16(end + 4, true) ||
    view.getUint16(end + 6, true) ||
    view.getUint16(end + 8, true) !== count ||
    start + size !== end ||
    count > 10_000 ||
    size < count * zipCentralHeader
  )
    throw new GedcomError('invalid-zip')

  const members: ZipMember[] = []
  let offset = start
  for (let index = 0; index < count; index++) {
    if (offset + zipCentralHeader > end || view.getUint32(offset, true) !== zipSignature.central)
      throw new GedcomError('invalid-zip')
    const nameStart = offset + zipCentralHeader
    const nameEnd = nameStart + view.getUint16(offset + 28, true)
    const extraEnd = nameEnd + view.getUint16(offset + 30, true)
    const next = extraEnd + view.getUint16(offset + 32, true)
    const member = {
      name: bytes.subarray(nameStart, nameEnd),
      localOffset: view.getUint32(offset + 42, true),
      flags: view.getUint16(offset + 8, true),
      method: view.getUint16(offset + 10, true),
      crc: view.getUint32(offset + 16, true),
      compressed: view.getUint32(offset + 20, true),
      original: view.getUint32(offset + 24, true),
    }
    const disk = view.getUint16(offset + 34, true)
    if (disk === zipWordMax || [member.localOffset, member.compressed, member.original].includes(zipLongMax))
      throw new GedcomError('unsupported-zip64')
    if (disk || next > end || nameStart === nameEnd || member.localOffset >= start)
      throw new GedcomError('invalid-zip')
    zip32ExtraFields(view, nameEnd, extraEnd)
    members.push(member)
    offset = next
  }
  if (offset !== end || (!members.length && start !== 0)) throw new GedcomError('invalid-zip')
  return { members: members.sort((a, b) => a.localOffset - b.localOffset), start }
}

function zipDataOffset(bytes: Uint8Array, view: DataView, member: ZipMember, next: number) {
  const offset = member.localOffset
  if (offset + zipLocalHeader > next || view.getUint32(offset, true) !== zipSignature.local)
    throw new GedcomError('invalid-zip')
  const flags = view.getUint16(offset + 6, true)
  const hasDescriptor = Boolean(flags & zipDescriptorFlag)
  // Some streaming writers omit the descriptor bit from the central header.
  if (
    (flags & ~zipDescriptorFlag) !== (member.flags & ~zipDescriptorFlag) ||
    (!hasDescriptor && member.flags & zipDescriptorFlag) ||
    view.getUint16(offset + 8, true) !== member.method
  )
    throw new GedcomError('invalid-zip')
  const nameStart = offset + zipLocalHeader
  const nameEnd = nameStart + view.getUint16(offset + 26, true)
  const data = nameEnd + view.getUint16(offset + 28, true)
  const dataEnd = data + member.compressed
  const expected = [member.crc, member.compressed, member.original]
  const local = [14, 18, 22].map((field) => view.getUint32(offset + field, true))
  if (local.slice(1).includes(zipLongMax)) throw new GedcomError('unsupported-zip64')
  if (
    dataEnd > next ||
    nameEnd - nameStart !== member.name.length ||
    !member.name.every((byte, index) => byte === bytes[nameStart + index]) ||
    local.some((value, index) => value !== expected[index] && !(hasDescriptor && value === 0))
  )
    throw new GedcomError('invalid-zip')
  zip32ExtraFields(view, nameEnd, data)
  if (!hasDescriptor) {
    if (dataEnd !== next) throw new GedcomError('invalid-zip')
  } else {
    const length = next - dataEnd
    if (length === 20 || length === 24) throw new GedcomError('unsupported-zip64')
    const hasSignature = length === 16 && view.getUint32(dataEnd, true) === zipSignature.descriptor
    if (length !== 12 && !hasSignature) throw new GedcomError('invalid-zip')
    const descriptor = dataEnd + (hasSignature ? 4 : 0)
    if (expected.some((value, index) => view.getUint32(descriptor + index * 4, true) !== value))
      throw new GedcomError('invalid-zip')
  }
  return data
}

const zipCrcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  return crc
})

function unzipGedcom(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const { members, start } = zipMembers(bytes, view)
  if (members.length && members[0].localOffset !== 0) throw new GedcomError('invalid-zip')
  // Only filename punctuation and suffix matter. ZIP's legacy filename code page keeps these ASCII bytes.
  const decoder = new TextDecoder()
  let selected: { member: ZipMember; data: number } | undefined
  for (const [index, member] of members.entries()) {
    const data = zipDataOffset(bytes, view, member, members[index + 1]?.localOffset ?? start)
    const name = decoder.decode(member.name)
    if (!/\.ged(com)?$/i.test(name)) continue
    if (selected || /[\\/:\0]/.test(name)) throw new GedcomError('invalid-zip')
    selected = { member, data }
  }
  if (!selected) throw new GedcomError('missing-zip-entry')
  const { member, data } = selected
  if (member.flags & 0x2041 || (member.method !== 0 && member.method !== 8))
    throw new GedcomError('unsupported-zip-entry')
  if (member.original > maxGedcomBytes) throw new GedcomError('file-too-large')
  if (member.method === 0 && member.original !== member.compressed) throw new GedcomError('invalid-zip')
  if (!member.compressed) {
    if (member.method !== 0 || member.crc || member.original) throw new GedcomError('invalid-zip')
    return new Uint8Array()
  }

  // Use the verified boundaries even for archives written to a non-seekable output. This lets the
  // inflater consume exact compressed lengths without scanning payload bytes for a descriptor signature.
  const header = Uint8Array.from(bytes.subarray(member.localOffset, data))
  const headerView = new DataView(header.buffer, header.byteOffset, header.byteLength)
  headerView.setUint16(6, member.flags & ~zipDescriptorFlag, true)
  headerView.setUint32(14, member.crc, true)
  headerView.setUint32(18, member.compressed, true)
  headerView.setUint32(22, member.original, true)

  const chunks: Uint8Array[] = []
  let length = 0
  let crc = zipLongMax
  let finished = false
  let started = false
  const unzip = new Unzip((entry) => {
    if (
      started ||
      entry.size !== member.compressed ||
      entry.originalSize !== member.original ||
      entry.compression !== member.method
    )
      throw new GedcomError('invalid-zip')
    started = true
    entry.ondata = (error, output, final) => {
      if (error) throw error
      length += output.length
      if (length > maxGedcomBytes) throw new GedcomError('file-too-large')
      if (length > member.original) throw new GedcomError('invalid-zip')
      for (const byte of output) crc = (crc >>> 8) ^ zipCrcTable[(crc ^ byte) & 255]
      if (output.length) chunks.push(output)
      finished = final
    }
    entry.start()
  })
  unzip.register(UnzipInflate)
  try {
    for (let offset = 0; offset < header.length; offset += compressedChunkBytes)
      unzip.push(header.subarray(offset, offset + compressedChunkBytes))
    const end = data + member.compressed
    for (let offset = data; offset < end; offset += compressedChunkBytes) {
      const next = Math.min(offset + compressedChunkBytes, end)
      unzip.push(bytes.subarray(offset, next), next === end)
    }
  } catch (error) {
    if (error instanceof GedcomError) throw error
    throw new GedcomError('invalid-zip')
  }
  if (!finished || length !== member.original || ~crc >>> 0 !== member.crc)
    throw new GedcomError('invalid-zip')
  return joinBytes(chunks, length)
}

export type Encoding = 'UTF-8' | 'UTF-16LE' | 'UTF-16BE' | 'ASCII' | 'ANSEL' | 'WINDOWS-1252' | 'ISO-8859-1'
type Bom = Extract<Encoding, `UTF-${string}`> | null
export interface DecodedGedcom {
  text: string
  encoding: Encoding
  bom: Bom
}

function getHeader(lines: Iterable<{ text: string }>) {
  let started = false
  let gedcom = false
  let charset = ''
  let version = ''
  for (const { text } of lines) {
    const line = text.trimStart()
    if (started && /^0 /.test(line)) break
    if (!started) {
      if (!line) continue
      if (!/^0 HEAD(?: |$)/.test(line)) break
      started = true
      continue
    }
    if (/^1 /.test(line)) gedcom = /^1 GEDC(?: |$)/.test(line)
    if (line.startsWith('1 CHAR ')) {
      const declaration = line.slice(7).trim().toUpperCase()
      if (charset && declaration && declaration !== charset) throw new GedcomError('invalid-encoding')
      charset ||= declaration
    }
    if (gedcom && line.startsWith('2 VERS ')) version ||= line.slice(7)
  }
  return { charset, version }
}

function* singleByteChunks(bytes: Uint8Array) {
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    yield String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  }
}

const windows1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'

function encodingOf(charset: string): Encoding | undefined {
  switch (charset) {
    case '':
      return undefined
    case 'UTF-8':
    case 'UTF8':
      return 'UTF-8'
    case 'ASCII':
    case 'ANSEL':
    case 'UTF-16LE':
    case 'UTF-16BE':
      return charset
    case 'ANSI':
    case 'WINDOWS-1252':
    case 'CP1252':
      return 'WINDOWS-1252'
    case 'ISO-8859-1':
    case 'LATIN1':
      return 'ISO-8859-1'
    default:
      throw new GedcomError('unknown-encoding', { encoding: charset })
  }
}

function decodeWith(bytes: Uint8Array, encoding: Encoding) {
  if (encoding === 'ANSEL') return decodeAnsel(bytes)
  if (encoding === 'ISO-8859-1' || encoding === 'WINDOWS-1252') {
    // Decode the single-byte tables directly. TextDecoder aliases Latin-1 to Windows-1252,
    // and older Node versions differ from browsers on some Windows-1252 control-range bytes.
    const chunks: string[] = []
    for (const chunk of singleByteChunks(bytes)) {
      chunks.push(
        encoding === 'WINDOWS-1252'
          ? chunk.replace(/[\u0080-\u009f]/g, (char) => windows1252[char.charCodeAt(0) - 128])
          : chunk,
      )
    }
    return chunks.join('')
  }
  if (encoding === 'ASCII' && bytes.some((byte) => byte > 127)) throw new GedcomError('invalid-encoding')
  try {
    return new TextDecoder(encoding === 'ASCII' ? 'utf-8' : encoding, { fatal: true }).decode(bytes)
  } catch {
    throw new GedcomError('invalid-encoding')
  }
}

export function decodeInput(input: Uint8Array): DecodedGedcom {
  if (input.length > maxGedcomBytes) throw new GedcomError('file-too-large')
  const bytes = input[0] === 80 && input[1] === 75 ? unzipGedcom(input) : input
  let bom: Bom = null
  let skip = 0
  if (bytes[0] === 255 && bytes[1] === 254) {
    bom = 'UTF-16LE'
    skip = 2
  }
  if (bytes[0] === 254 && bytes[1] === 255) {
    bom = 'UTF-16BE'
    skip = 2
  }
  if (bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191) {
    bom = 'UTF-8'
    skip = 3
  }
  const payload = bytes.subarray(skip)
  const utf16 =
    bom === 'UTF-16LE' || bom === 'UTF-16BE'
      ? bom
      : payload[0] === 48 && payload[1] === 0
        ? 'UTF-16LE'
        : payload[0] === 0 && payload[1] === 48
          ? 'UTF-16BE'
          : undefined
  const unicode = utf16 ? decodeWith(payload, utf16) : undefined
  const { charset, version } = getHeader(decodeLines(unicode ?? singleByteChunks(payload)))
  const declared = utf16 && charset === 'UNICODE' ? utf16 : encodingOf(charset)
  const encoding = utf16 ?? bom ?? declared ?? 'UTF-8'
  if (isVersion7(version) && (encoding !== 'UTF-8' || (declared && declared !== 'UTF-8')))
    throw new GedcomError('version-7-encoding')
  if ((declared && declared !== encoding) || (!utf16 && encoding.startsWith('UTF-16')))
    throw new GedcomError('invalid-encoding')
  return { text: unicode ?? decodeWith(payload, encoding), encoding, bom }
}

export function decodeFile(bytes: Uint8Array): string {
  return decodeInput(bytes).text
}

export async function readInput(file: File) {
  if (file.size > maxGedcomBytes) throw new GedcomError('file-too-large')
  return decodeInput(new Uint8Array(await file.arrayBuffer()))
}

export async function readFile(file: File) {
  return (await readInput(file)).text
}

/** Read decoded text chunks or UTF-8 byte chunks without retaining complete input or all lines. */
export function* decodeLines(input: string | Iterable<string | Uint8Array>) {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const fragments: string[] = []
  let length = 0
  let line = 0
  let afterCarriageReturn = false
  function append(text: string) {
    if (!text.length) return
    length += text.length
    if (length > maxGedcomBytes) throw new GedcomError('file-too-large')
    fragments.push(text)
  }
  function finish() {
    if (++line > maxLines) throw new GedcomError('line-limit')
    let text = fragments.join('')
    if (line === 1) text = text.replace(/^\uFEFF/, '')
    fragments.length = 0
    length = 0
    return { text, line }
  }
  function* read(chunk: string) {
    if (!chunk.length) return
    let start = afterCarriageReturn && chunk[0] === '\n' ? 1 : 0
    afterCarriageReturn = false
    const ends = /\r\n|\r|\n/g
    ends.lastIndex = start
    for (const match of chunk.matchAll(ends)) {
      append(chunk.slice(start, match.index))
      yield finish()
      start = match.index + match[0].length
      afterCarriageReturn = start === chunk.length && match[0] === '\r'
    }
    append(chunk.slice(start))
  }
  function decode(chunk?: Uint8Array) {
    try {
      return decoder.decode(chunk, { stream: chunk !== undefined })
    } catch {
      throw new GedcomError('invalid-encoding')
    }
  }
  for (const chunk of typeof input === 'string' ? [input] : input) {
    if (typeof chunk === 'string') {
      yield* read(decode())
      yield* read(chunk)
    } else {
      yield* read(decode(chunk))
    }
  }
  yield* read(decode())
  if (length) yield finish()
}

export interface Field {
  tag: string
  id: string
  value: string
  children: Field[]
  line: number
}

export type Issue = Diagnostic & { line: number; blocking: boolean }

export function field(tag: string, value = '', children: Field[] = [], id = ''): Field {
  return { tag, value, children, id, line: 0 }
}

export function first(record: Field | undefined, tag: string) {
  return record?.children.find((child) => child.tag === tag)
}
export function all(record: Field, tag: string) {
  return record.children.filter((child) => child.tag === tag)
}
export function isVersion7(version: string) {
  return /^7\.0(?:\.\d+)?$/.test(version)
}
export function isPointer(value: string) {
  return /^@[^@\s]+@$/.test(value) && value !== '@VOID@'
}

const expected: Readonly<Record<string, string>> = {
  CHIL: 'INDI',
  HUSB: 'INDI',
  WIFE: 'INDI',
  FAMS: 'FAM',
  FAMC: 'FAM',
  SUBM: 'SUBM',
  SUBN: 'SUBN',
  OBJE: 'OBJE',
  SNOTE: 'SNOTE',
  NOTE: 'NOTE',
  REPO: 'REPO',
  SOUR: 'SOUR',
  ASSO: 'INDI',
  ALIA: 'INDI',
  ANCI: 'SUBM',
  DESI: 'SUBM',
}

function pointerTarget(tag: string, modern: boolean, parent?: Field) {
  if (tag === 'SOUR' && parent?.tag === 'HEAD') return undefined
  if (modern && tag === 'NOTE') return undefined
  if (!Object.hasOwn(expected, tag)) return undefined
  return expected[tag]
}

function requiresPointer(record: Field, version: string, modern: boolean) {
  if (modern) return true
  if (['OBJE', 'NOTE', 'SOUR', 'ALIA'].includes(record.tag)) return false
  // GEDCOM 5.5.1 allows a repository citation without a repository record.
  return record.tag !== 'REPO' || version !== '5.5.1' || record.value.length !== 0
}

export function isReference(record: Field, version: string) {
  return (
    isPointer(record.value) &&
    (Boolean(pointerTarget(record.tag, isVersion7(version))) || record.tag.startsWith('_'))
  )
}

/** A restriction applies to its record or field and every descendant of that field. */
export function restricted(record: Field | undefined): boolean {
  return !!record?.children.some(
    (item) =>
      item.tag === 'RESN' ||
      (['_LIVING', '_LIV', '_PRIVATE'].includes(item.tag) && item.value.trim().toUpperCase() !== 'N'),
  )
}

export function unescapeText(value: string, version: string) {
  return isVersion7(version) ? value.replace(/^@@/, '@') : value.replaceAll('@@', '@')
}

export function content(record: Field | undefined, version: string): string {
  if (!record) return ''
  const lines: string[] = []
  const chunks: string[] = [record.value]
  function append(item: Field) {
    for (const child of item.children) {
      if (child.tag !== 'CONT' && child.tag !== 'CONC') continue
      if (child.tag === 'CONT') lines.push(unescapeText(chunks.splice(0).join(''), version))
      chunks.push(child.value)
      append(child)
    }
  }
  append(record)
  lines.push(unescapeText(chunks.join(''), version))
  return lines.join('\n')
}

export function visit(records: Field[], action: (record: Field, parent?: Field) => void) {
  function walk(nodes: Field[], parent?: Field) {
    for (const record of nodes) {
      action(record, parent)
      if (record.children.length) walk(record.children, record)
    }
  }
  walk(records)
}

const tagPattern = /^(?:[A-Z]|_[A-Z0-9_])[A-Z0-9_]*$/
const id7Pattern = /^@[A-Z0-9_]+@$/

export function parse(input: string | Iterable<string | Uint8Array>) {
  const roots: Field[] = []
  const stack: Field[] = []
  const errors: Issue[] = []
  let malformed = 0
  let legacyCount = 0
  const legacyLines: number[] = []
  for (const { text, line } of decodeLines(input)) {
    const raw = text.trimStart()
    if (raw !== text || !raw) {
      legacyCount++
      if (legacyLines.length < shownIssues) legacyLines.push(line)
    }
    if (!raw) continue
    const parts = /^(0|[1-9]\d?) (?:(@[^@\s]+@) )?([^ ]+)(?: (.*))?$/su.exec(raw)
    const depth = parts ? Number(parts[1]) : -1
    if (!parts || depth > stack.length || (depth > 0 && parts[2]) || !tagPattern.test(parts[3])) {
      malformed++
      if (errors.length < shownIssues) errors.push({ ...diagnostic('invalid-line'), line, blocking: true })
      continue
    }
    const child = field(parts[3], parts[4] ?? '', [], parts[2] ?? '')
    child.line = line
    if (depth === 0) roots.push(child)
    else stack[depth - 1].children.push(child)
    stack[depth] = child
    stack.length = depth + 1
  }
  if (roots[0]?.tag !== 'HEAD') throw new GedcomError('missing-head')
  if (isVersion7(first(first(roots[0], 'GEDC'), 'VERS')?.value ?? '')) {
    malformed += legacyCount
    for (const line of legacyLines.slice(0, shownIssues - errors.length)) {
      errors.push({ ...diagnostic('invalid-line'), line, blocking: true })
    }
  }
  return index(roots, errors, malformed)
}

export type Dataset = ReturnType<typeof index>

export function index(
  records: Field[],
  initial: Issue[] = [],
  initialBlocking = initial.filter((item) => item.blocking).length,
) {
  const head = records[0]
  if (head?.tag !== 'HEAD') throw new GedcomError('missing-head')
  const version = first(first(head, 'GEDC'), 'VERS')?.value ?? ''
  const modern = isVersion7(version)
  const issues = [...initial].slice(0, shownIssues)
  const byId = new Map<string, Field>()
  const people: Field[] = []
  const families: Field[] = []
  const extensions = new Map<string, number>()
  let lines = 0
  let issueCount =
    initial.length + Math.max(0, initialBlocking - initial.filter((item) => item.blocking).length)
  let errorCount = initialBlocking
  function report(record: Field, detail: Diagnostic, blocking = true) {
    if (blocking) errorCount++
    issueCount++
    if (issues.length < shownIssues) issues.push({ ...detail, line: record.line, blocking })
  }
  if (!/^5\.5(?:\.1)?$/.test(version) && !modern) report(head, diagnostic('unsupported-version'))
  const incompatibleEncoding = all(head, 'CHAR').some(
    ({ value }) => !['', 'UTF-8', 'UTF8'].includes(value.trim().toUpperCase()),
  )
  if (modern && incompatibleEncoding) report(head, diagnostic('version-7-encoding'))
  const trailer = records.find((record) => record.tag === 'TRLR')
  if (!trailer) report(records.at(-1)!, diagnostic('missing-trailer'))
  for (const record of records) {
    if (
      (record.tag === 'HEAD' && record !== head) ||
      (record.tag === 'TRLR' && (record !== trailer || record !== records.at(-1)))
    )
      report(record, diagnostic('misplaced-header-trailer'))
    if (record.tag === 'INDI') people.push(record)
    if (record.tag === 'FAM') families.push(record)
    if (!record.id) continue
    if (byId.has(record.id) || !isPointer(record.id) || (modern && !id7Pattern.test(record.id))) {
      report(record, diagnostic('invalid-id', { id: record.id }))
    } else {
      byId.set(record.id, record)
    }
  }
  visit(records, (record, parent) => {
    lines++
    if (record.tag.startsWith('_')) extensions.set(record.tag, (extensions.get(record.tag) ?? 0) + 1)
    if (record.tag === 'HEAD' || record.tag === 'TRLR') {
      if (parent || record.id || record.value || (record.tag === 'TRLR' && record.children.length))
        report(record, diagnostic('invalid-header-trailer'))
    }
    if (modern) {
      // GEDCOM 7 excludes C0/C1 controls other than tabs and line terminators, and lone surrogates.
      // eslint-disable-next-line no-control-regex
      if (/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\ud800-\udfff\ufffe\uffff]/u.test(record.value))
        report(record, diagnostic('invalid-line'))
      if (record.value.startsWith('@') && !record.value.startsWith('@@') && !id7Pattern.test(record.value))
        report(record, diagnostic('invalid-line'))
    }
    const targetTag = parent ? pointerTarget(record.tag, modern, parent) : undefined
    const extension = record.tag.startsWith('_')
    if (record.value === '@VOID@') {
      if (!modern) report(record, diagnostic('void-pointer'))
      else if (!targetTag && !extension) report(record, diagnostic('unexpected-pointer', { tag: record.tag }))
    } else if (isPointer(record.value)) {
      const target = byId.get(record.value)
      if (targetTag || extension) {
        if (!target) report(record, diagnostic('missing-pointer', { value: record.value }), false)
        else if (targetTag && target.tag !== targetTag)
          report(record, diagnostic('pointer-type', { tag: record.tag, value: record.value }))
      } else if (modern) report(record, diagnostic('unexpected-pointer', { tag: record.tag }))
    } else if (targetTag && requiresPointer(record, version, modern)) {
      report(record, diagnostic('required-pointer', { tag: record.tag }))
    }
    if (record.tag === 'CONC' && modern) report(record, diagnostic('legacy-conc'), false)
  })

  const links = new Map<Field, Set<string>>()
  const key = (tag: string, id: string) => tag + ':' + id
  for (const person of people) {
    links.set(
      person,
      new Set(
        person.children
          .filter(({ tag }) => tag === 'FAMC' || tag === 'FAMS')
          .map(({ tag, value }) => key(tag, value)),
      ),
    )
  }
  for (const family of families) {
    links.set(
      family,
      new Set(
        family.children
          .filter(({ tag }) => tag === 'CHIL' || tag === 'HUSB' || tag === 'WIFE')
          .map(({ tag, value }) => key(tag === 'CHIL' ? 'FAMC' : 'FAMS', value)),
      ),
    )
    if (!family.id) continue
    for (const relation of family.children) {
      if (!['CHIL', 'HUSB', 'WIFE'].includes(relation.tag)) continue
      const person = byId.get(relation.value)
      const inverse = relation.tag === 'CHIL' ? 'FAMC' : 'FAMS'
      if (person?.tag === 'INDI' && !links.get(person)?.has(key(inverse, family.id)))
        report(relation, diagnostic('missing-person-link', { id: family.id }), false)
    }
  }
  for (const person of people) {
    if (!person.id) continue
    for (const relation of person.children) {
      if (relation.tag !== 'FAMC' && relation.tag !== 'FAMS') continue
      const family = byId.get(relation.value)
      if (family?.tag === 'FAM' && !links.get(family)?.has(key(relation.tag, person.id)))
        report(relation, diagnostic('missing-family-link', { id: person.id }), false)
    }
  }
  return {
    records,
    byId,
    people,
    families,
    version,
    lines,
    extensions,
    issues,
    issueCount,
    errorCount,
    blocked: errorCount > 0,
    canRepair: errorCount === 0 || (errorCount === 1 && !trailer),
  }
}

export function write(records: Field[]) {
  const lines: string[] = []
  function emit(record: Field, depth: number) {
    if (
      !tagPattern.test(record.tag) ||
      (record.id && (depth > 0 || !isPointer(record.id))) ||
      /[\r\n]/.test(record.value)
    )
      throw new GedcomError('invalid-output-line')
    const id = record.id ? record.id + ' ' : ''
    const value = record.value ? ' ' + record.value : ''
    lines.push(depth + ' ' + id + record.tag + value)
    for (const child of record.children) emit(child, depth + 1)
  }
  for (const record of records) emit(record, 0)
  return lines.join('\r\n') + '\r\n'
}
