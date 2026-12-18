import { Gunzip } from 'fflate'
import { sha256Hex } from '../shared/hash.ts'
import { compressedChunkBytes, decodeFile, GedcomError, joinBytes, maxGedcomBytes, parse } from './codec.ts'

const initialHash = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
])
const roundConstant = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
])
const rotate = (value: number, bits: number) => (value >>> bits) | (value << (32 - bits))

/** SHA-256 for offline origins without Web Crypto. Keep only the word schedule and final padding. */
export function sha256Fallback(input: Uint8Array) {
  const hash = initialHash.slice()
  const schedule = new Uint32Array(64)
  const bytes = new DataView(input.buffer, input.byteOffset, input.byteLength)
  const whole = input.length - (input.length % 64)
  const rest = input.length - whole
  const padding = new Uint8Array(rest < 56 ? 64 : 128)
  padding.set(input.subarray(whole))
  padding[rest] = 128
  const tail = new DataView(padding.buffer)
  tail.setBigUint64(padding.length - 8, BigInt(input.length) * 8n)
  function block(view: DataView, offset: number) {
    for (let word = 0; word < 16; word++) schedule[word] = view.getUint32(offset + word * 4)
    for (let word = 16; word < 64; word++) {
      const first = schedule[word - 15]
      const second = schedule[word - 2]
      const sigma0 = rotate(first, 7) ^ rotate(first, 18) ^ (first >>> 3)
      const sigma1 = rotate(second, 17) ^ rotate(second, 19) ^ (second >>> 10)
      schedule[word] = schedule[word - 16] + sigma0 + schedule[word - 7] + sigma1
    }
    let [a, b, c, d, e, f, g, h] = hash
    for (let round = 0; round < 64; round++) {
      const sum0 = rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)
      const sum1 = rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)
      const choice = (e & f) ^ (~e & g)
      const majority = (a & b) ^ (a & c) ^ (b & c)
      const subtotal = (h + sum1 + choice + roundConstant[round] + schedule[round]) | 0
      h = g
      g = f
      f = e
      e = (d + subtotal) | 0
      d = c
      c = b
      b = a
      a = (subtotal + sum0 + majority) | 0
    }
    hash[0] += a
    hash[1] += b
    hash[2] += c
    hash[3] += d
    hash[4] += e
    hash[5] += f
    hash[6] += g
    hash[7] += h
  }
  for (let offset = 0; offset < whole; offset += 64) block(bytes, offset)
  for (let offset = 0; offset < padding.length; offset += 64) block(tail, offset)
  return Array.from(hash, (word) => word.toString(16).padStart(8, '0')).join('')
}

export async function decodeArchivePayload(content: string | null, expected: string | undefined) {
  const compressedLimit = maxGedcomBytes + 1024 * 1024
  if (
    !expected ||
    !/^[a-f0-9]{64}$/.test(expected) ||
    !content ||
    content.length > Math.ceil(compressedLimit / 3) * 4 + 1_000_000
  )
    throw new GedcomError('invalid-archive')

  const chunks: Uint8Array[] = []
  let length = 0
  let compressed = 0
  const gunzip = new Gunzip((chunk) => {
    length += chunk.length
    if (length > maxGedcomBytes) throw new GedcomError('file-too-large')
    if (chunk.length) chunks.push(chunk)
  })
  try {
    let count = 0
    let countOffset = 0
    for (const match of content.matchAll(/([^.]+)(\.|$)/g)) {
      if (++count > 10_000 || match.index !== countOffset) throw new GedcomError('invalid-archive')
      countOffset += match[0].length
      const encoded = match[1]
      if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
        throw new GedcomError('invalid-archive')
      for (let offset = 0; offset < encoded.length; offset += compressedChunkBytes) {
        const part = atob(encoded.slice(offset, offset + compressedChunkBytes))
        const header = [31, 139, 8]
        for (let index = 0; compressed + index < header.length && index < part.length; index++) {
          if (part.charCodeAt(index) !== header[compressed + index]) throw new GedcomError('invalid-archive')
        }
        compressed += part.length
        if (compressed > compressedLimit) throw new GedcomError('file-too-large')
        gunzip.push(Uint8Array.from(part, (char) => char.charCodeAt(0)))
      }
    }
    if (compressed < 18 || countOffset !== content.length || content.endsWith('.'))
      throw new GedcomError('invalid-archive')
    gunzip.push(new Uint8Array(), true)
  } catch (error) {
    if (error instanceof GedcomError) throw error
    throw new GedcomError('invalid-archive')
  }

  const bytes = joinBytes(chunks, length)
  const digest = globalThis.crypto?.subtle ? await sha256Hex(bytes) : sha256Fallback(bytes)
  if (digest !== expected) throw new GedcomError('invalid-archive')
  return parse(decodeFile(bytes))
}

export async function loadArchive(element: HTMLElement) {
  const result = await decodeArchivePayload(element.textContent, element.dataset.digest)
  element.remove()
  return result
}
