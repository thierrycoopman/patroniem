import { Unzip, UnzipInflate } from 'fflate'
import { compressedChunkBytes, GedcomError, joinBytes, maxGedcomBytes } from './types.ts'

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

export function unzipGedcom(bytes: Uint8Array) {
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
