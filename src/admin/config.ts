export { readConfiguration as readYaml } from '../shared/validate'

export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], {
      type: name.endsWith('.md') ? 'text/markdown;charset=utf-8' : 'text/yaml;charset=utf-8',
    }),
  )
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
