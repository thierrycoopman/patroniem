export const d1PartLimit = 1_800_000

export class CapacityError extends Error {
  constructor() {
    super('Byte limit exceeded')
  }
}

export function byteLimit<T extends Uint8Array = Uint8Array>(limit: number) {
  let total = 0
  return new TransformStream<T, T>({
    transform(bytes, controller) {
      total += bytes.byteLength
      if (total > limit) throw new CapacityError()
      controller.enqueue(bytes)
    },
  })
}

export function streamFrom<T>(iterator: Iterator<T> | AsyncIterator<T>, strategy?: QueuingStrategy<T>) {
  return new ReadableStream<T>(
    {
      async pull(controller) {
        const result = await iterator.next()
        if (result.done) controller.close()
        else controller.enqueue(result.value)
      },
      async cancel() {
        await iterator.return?.()
      },
    },
    strategy,
  )
}

export async function collect(stream: ReadableStream<Uint8Array>, limit: number) {
  const reader = stream.pipeThrough(byteLimit(limit)).getReader()
  const parts: Uint8Array[] = []
  let length = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      length += value.byteLength
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.byteLength
  }
  return bytes
}

// Give the encoder complete surrogate pairs without allocating a second copy of the input.
export function* utf8(text: string) {
  const encoder = new TextEncoder()
  for (let from = 0; from < text.length;) {
    let end = Math.min(text.length, from + 16_384)
    const last = text.charCodeAt(end - 1)
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end++
    yield encoder.encode(text.slice(from, end))
    from = end
  }
}

export function base64(bytes: Uint8Array) {
  const parts: string[] = []
  for (let i = 0; i < bytes.byteLength; i += 16_384)
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 16_384)))
  return btoa(parts.join(''))
}

export function fromBase64(value: string) {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))
    throw new Error('Invalid base64 payload')
  const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0))
  if (value.endsWith('==') && bytes.length >= 1 && value.at(-3) && 'AQgw'.includes(value.at(-3)!) === false)
    throw new Error('Noncanonical base64 padding')
  if (
    value.endsWith('=') &&
    !value.endsWith('==') &&
    value.at(-2) &&
    'AEIMQUYcgkosw048'.includes(value.at(-2)!) === false
  )
    throw new Error('Noncanonical base64 padding')
  return bytes
}
