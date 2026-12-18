import { Inflate, Zip, ZipDeflate, ZipPassThrough } from 'fflate'
import { backupText as text } from '../locales/nl/admin.ts'

export const maxBackupEntries = 10_000
export const backupManifestLimit = 64 * 1024 * 1024
const zipSizeLimit = 0xff_ff_ff_ff
const compressedChunkBytes = 4096
const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })

type Member = {
  name: string
  flags: number
  method: number
  crc: number
  compressed: number
  expanded: number
  offset: number
}
export interface BackupZip {
  members: ReadonlyMap<string, Member>
  read(name: string, limit: number): Promise<Uint8Array<ArrayBuffer>>
}
const invalid = () => Error(text.invalidArchive)

export class BackupWriter {
  readonly #chunks: BlobPart[] = []
  readonly #zip: Zip
  readonly #names = new Set<string>()
  #count = 0
  #size = 0
  #error?: Error

  constructor() {
    this.#zip = new Zip((error, chunk) => {
      if (error) {
        this.#error = error
        return
      }
      this.#size += chunk.byteLength
      if (this.#size > zipSizeLimit) throw Error(text.fileTooLarge)
      this.#chunks.push(chunk as Uint8Array<ArrayBuffer>)
    })
  }

  add(name: string, bytes: Uint8Array, limit: number, compress = false) {
    if (this.#names.has(name)) throw invalid()
    if (++this.#count > maxBackupEntries) throw Error(text.tooManyFiles)
    if (bytes.byteLength > limit) throw Error(text.fileTooLarge)
    this.#names.add(name)
    const entry = compress ? new ZipDeflate(name) : new ZipPassThrough(name)
    this.#zip.add(entry)
    for (let offset = 0; offset < bytes.length; offset += 64 * 1024)
      entry.push(bytes.subarray(offset, offset + 64 * 1024))
    entry.push(new Uint8Array(), true)
    if (this.#error) throw invalid()
  }

  text(name: string, content: string, limit: number) {
    const encoded = encoder.encode(content)
    this.add(name, encoded, limit, true)
  }

  finish() {
    this.#zip.end()
    if (this.#error) throw invalid()
    return new Blob(this.#chunks, { type: 'application/zip' })
  }
}

function directoryFromTail(tail: Uint8Array, tailOffset: number) {
  const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength)
  for (let end = tail.length - 22; end >= 0; end--) {
    if (view.getUint32(end, true) !== 0x06054b50 || end + 22 + view.getUint16(end + 20, true) !== tail.length)
      continue
    const entries = view.getUint16(end + 10, true)
    const size = view.getUint32(end + 12, true)
    const offset = view.getUint32(end + 16, true)
    if (entries > maxBackupEntries) throw Error(text.tooManyFiles)
    if (
      view.getUint32(end + 4, true) ||
      entries !== view.getUint16(end + 8, true) ||
      offset + size !== tailOffset + end
    )
      throw invalid()
    return { entries, start: offset, end: offset + size }
  }
  throw invalid()
}

async function header(file: Blob, offset: number, size: number, end: number) {
  if (offset > end || size > end - offset) throw invalid()
  return new DataView(await file.slice(offset, offset + size).arrayBuffer())
}

async function fileName(file: Blob, offset: number, length: number, end: number) {
  if (!length || offset > end || length > end - offset) throw invalid()
  let name: string
  try {
    name = decoder.decode(await file.slice(offset, offset + length).arrayBuffer())
  } catch {
    throw invalid()
  }
  const route = name.endsWith('/') ? name.slice(0, -1) : name
  // Only ZIP member names are compared. No archive member becomes a filesystem path.
  if (/[\\:\0]/.test(route) || route.split('/').some((part) => !part || part === '.' || part === '..'))
    throw invalid()
  return name
}

const checksums = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0)
  return value
})

export async function openBackup(file: Blob): Promise<BackupZip> {
  const tailOffset = Math.max(0, file.size - (0xff_ff + 22))
  const directory = directoryFromTail(new Uint8Array(await file.slice(tailOffset).arrayBuffer()), tailOffset)
  const members = new Map<string, Member>()
  let offset = directory.start
  for (let index = 0; index < directory.entries; index++) {
    const view = await header(file, offset, 46, directory.end)
    if (view.getUint32(0, true) !== 0x02014b50 || view.getUint16(34, true)) throw invalid()
    const length = view.getUint16(28, true)
    const name = await fileName(file, offset + 46, length, directory.end)
    const flags = view.getUint16(8, true)
    const member: Member = {
      name,
      flags,
      method: view.getUint16(10, true),
      crc: view.getUint32(16, true),
      compressed: view.getUint32(20, true),
      expanded: view.getUint32(24, true),
      offset: view.getUint32(42, true),
    }
    if (flags & 1 || members.has(name) || member.offset >= directory.start) throw invalid()
    members.set(name, member)
    offset += 46 + length + view.getUint16(30, true) + view.getUint16(32, true)
  }
  if (offset !== directory.end) throw invalid()

  async function read(name: string, limit: number) {
    const member = members.get(name)
    if (!member || name.endsWith('/') || (member.method !== 0 && member.method !== 8)) throw invalid()
    if (member.expanded > limit || member.compressed > limit + 1024 * 1024) throw Error(text.fileTooLarge)
    const view = await header(file, member.offset, 30, directory.start)
    const localFlags = view.getUint16(6, true)
    const descriptor = (localFlags & 8) !== 0
    // fflate uses a descriptor locally but omits the corresponding bit in its central header.
    if (
      view.getUint32(0, true) !== 0x04034b50 ||
      (localFlags & ~8) !== (member.flags & ~8) ||
      (!descriptor && !!(member.flags & 8)) ||
      view.getUint16(8, true) !== member.method
    )
      throw invalid()
    if (
      !descriptor &&
      (view.getUint32(14, true) !== member.crc ||
        view.getUint32(18, true) !== member.compressed ||
        view.getUint32(22, true) !== member.expanded)
    )
      throw invalid()
    const nameLength = view.getUint16(26, true)
    if ((await fileName(file, member.offset + 30, nameLength, directory.start)) !== name) throw invalid()
    const data = member.offset + 30 + nameLength + view.getUint16(28, true)
    const end = data + member.compressed
    if (end > directory.start) throw invalid()
    if (descriptor) {
      const first = await header(file, end, 12, directory.start)
      const signed = first.getUint32(0, true) === 0x08074b50
      const record = signed ? await header(file, end + 4, 12, directory.start) : first
      if (
        record.getUint32(0, true) !== member.crc ||
        record.getUint32(4, true) !== member.compressed ||
        record.getUint32(8, true) !== member.expanded
      )
        throw invalid()
    }
    const parts: Uint8Array[] = []
    let size = 0
    let crc = ~0
    function append(chunk: Uint8Array) {
      size += chunk.length
      if (size > limit) throw Error(text.fileTooLarge)
      if (size > member!.expanded) throw invalid()
      for (const byte of chunk) crc = (crc >>> 8) ^ checksums[(crc ^ byte) & 255]
      if (chunk.length) parts.push(chunk)
    }
    const inflate = member.method === 8 ? new Inflate(append) : undefined
    try {
      for (let position = data; position < end; position += compressedChunkBytes) {
        const next = Math.min(end, position + compressedChunkBytes)
        const chunk = new Uint8Array(await file.slice(position, next).arrayBuffer())
        if (inflate) inflate.push(chunk, next === end)
        else append(chunk)
      }
    } catch (error) {
      if (error instanceof Error && error.message === text.fileTooLarge) throw error
      throw invalid()
    }
    if (size !== member.expanded || ~crc >>> 0 !== member.crc) throw invalid()
    const bytes = new Uint8Array(size)
    let position = 0
    for (const part of parts) {
      bytes.set(part, position)
      position += part.length
    }
    return bytes
  }

  return { members, read }
}
