export function downloadName(source: string, suffix: string) {
  const cleaned = source
    .replace(/\.(?:ged(?:com)?|gdz|zip)$/i, '')
    .replace(/[<>:"/\\|?*\p{Cc}]/gu, '-')
    .replace(/^[.\s]+|[.\s]+$/g, '')
  const stem = Array.from(cleaned).slice(0, 100).join('')
  return (stem || 'patroniem') + '-' + suffix + '.ged'
}

export function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.hidden = true
  const timer = window.setTimeout(revoke, 30_000)

  function revoke() {
    window.clearTimeout(timer)
    window.removeEventListener('pagehide', revoke)
    URL.revokeObjectURL(url)
  }

  window.addEventListener('pagehide', revoke, { once: true })
  try {
    document.body.appendChild(anchor)
    anchor.click()
  } catch (error) {
    revoke()
    throw error
  } finally {
    anchor.remove()
  }
}
