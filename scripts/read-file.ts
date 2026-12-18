import { closeSync, constants, fstatSync, openSync, readSync, type Stats } from 'node:fs'

export interface ReadRegularFileOptions {
  maxBytes: number
  nonEmpty?: boolean
  invalidMessage: string
  changedMessage: string
}

export function readRegularFile(path: string, options: ReadRegularFileOptions): Buffer {
  function check(stat: Stats) {
    if (!stat.isFile() || stat.size > options.maxBytes || (options.nonEmpty && stat.size === 0))
      throw new Error(options.invalidMessage)
  }

  const descriptor = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(descriptor)
    check(stat)
    const bytes = Buffer.alloc(stat.size + 1)
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(descriptor, bytes, offset, bytes.length - offset, null)
      if (!count) break
      offset += count
    }
    const final = fstatSync(descriptor)
    if (offset !== stat.size || final.size !== stat.size || final.mtimeMs !== stat.mtimeMs)
      throw new Error(options.changedMessage)
    return bytes.subarray(0, offset)
  } finally {
    closeSync(descriptor)
  }
}
