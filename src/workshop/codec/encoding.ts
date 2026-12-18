import { decodeAnsel } from './ansel.ts'
import { GedcomError, isVersion7, maxGedcomBytes, maxLines } from './types.ts'
import { unzipGedcom } from './zip.ts'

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
    if (gedcom && line.startsWith('2 VERS ')) version ||= line.slice(7).trim()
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
  const declared = charset === 'UNICODE' ? utf16 : encodingOf(charset)
  if (charset === 'UNICODE' && !utf16) throw new GedcomError('invalid-encoding')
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
