export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  document.body.append(anchor)
  try {
    anchor.click()
  } finally {
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}

export function downloadText(name: string, text: string) {
  downloadBlob(
    name,
    new Blob([text], {
      type: name.endsWith('.md') ? 'text/markdown;charset=utf-8' : 'text/yaml;charset=utf-8',
    }),
  )
}
