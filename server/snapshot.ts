import type { Tree } from '../src/model.ts'
import { base64, byteLimit, CapacityError, collect, fromBase64, streamFrom, utf8 } from './streams.ts'

export const snapshotLimit = 32 * 1024 * 1024
const encodedLimit = 1_800_000
const packedLimit = Math.floor((encodedLimit - 'gzip:'.length) / 4) * 3

// Keep existing JSON revisions readable. Compress larger snapshots before D1's row limit.
export async function encodeSnapshot(tree: Tree) {
  const json = JSON.stringify(tree)
  if (json.length > snapshotLimit) throw new CapacityError()
  if (json.length < 500_000) {
    let bytes = 0
    for (const chunk of utf8(json)) {
      bytes += chunk.byteLength
      if (bytes >= 500_000) break
    }
    if (bytes < 500_000) return json
  }
  const stream = streamFrom(utf8(json))
    .pipeThrough(byteLimit<Uint8Array<ArrayBuffer>>(snapshotLimit))
    .pipeThrough(new CompressionStream('gzip'))
  const packed = await collect(stream, packedLimit)
  return 'gzip:' + base64(packed)
}

export async function decodeSnapshot(value: string): Promise<Tree> {
  if (!value.startsWith('gzip:')) {
    if (value.length > snapshotLimit) throw new CapacityError()
    let bytes = 0
    for (const chunk of utf8(value)) {
      bytes += chunk.byteLength
      if (bytes > snapshotLimit) throw new CapacityError()
    }
    return JSON.parse(value)
  }
  if (value.length > encodedLimit) throw new CapacityError()
  const packed = fromBase64(value.slice(5))
  const stream = streamFrom([packed].values()).pipeThrough(new DecompressionStream('gzip'))
  const bytes = await collect(stream, snapshotLimit)
  return JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes))
}
