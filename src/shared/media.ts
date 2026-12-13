export const maxMediaBytes = 25 * 1024 * 1024

export const mediaTypes = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
}

export function mediaExtension(bytes: Uint8Array) {
  const head = String.fromCharCode(...bytes.subarray(0, 16))
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length >= 16 && /^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(head)) {
    const tail = String.fromCharCode(...bytes.subarray(-1024))
    if (/%%EOF[\t\n\f\r ]*$/.test(tail)) return 'pdf'
  }
  if (
    bytes.length >= 12 &&
    head.startsWith('\xff\xd8\xff') &&
    bytes[3] >= 0xc0 &&
    bytes[3] <= 0xfe &&
    data.getUint16(4) >= 2 &&
    data.getUint16(4) + 6 <= bytes.length &&
    data.getUint16(bytes.length - 2) === 0xffd9
  )
    return 'jpg'
  if (
    bytes.length >= 45 &&
    head.startsWith('\x89PNG\r\n\x1a\n\0\0\0\rIHDR') &&
    data.getUint32(16) > 0 &&
    data.getUint32(20) > 0 &&
    data.getUint32(bytes.length - 12) === 0 &&
    data.getUint32(bytes.length - 8) === 0x49454e44
  )
    return 'png'
  if (bytes.length >= 22 && head.startsWith('RIFF') && /^WEBPVP8[ LX]/.test(head.slice(8))) {
    const chunk = data.getUint32(16, true)
    const minChunk = head[15] === 'L' ? 5 : 10
    if (
      data.getUint32(4, true) === bytes.length - 8 &&
      chunk >= minChunk &&
      20 + chunk + (chunk % 2) <= bytes.length
    )
      return 'webp'
  }
}
