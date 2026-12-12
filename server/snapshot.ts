import type { Tree } from '../src/model.ts'

// Keep existing JSON revisions readable. Compress larger snapshots before D1's row limit.
export async function encodeSnapshot(tree: Tree) {
  const json = JSON.stringify(tree)
  const bytes = new TextEncoder().encode(json)
  if (bytes.length < 500_000) return json
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))
  const packed = new Uint8Array(await new Response(stream).arrayBuffer())
  let binary = ''
  for (let i = 0; i < packed.length; i += 16384)
    binary += String.fromCharCode(...packed.subarray(i, i + 16384))
  const encoded = 'gzip:' + btoa(binary)
  if (encoded.length > 1_800_000) throw Error('capacity')
  return encoded
}

export async function decodeSnapshot(value: string): Promise<Tree> {
  if (!value.startsWith('gzip:')) return JSON.parse(value)
  const packed = Uint8Array.from(atob(value.slice(5)), (c) => c.charCodeAt(0))
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  return (await new Response(stream).json()) as Tree
}
