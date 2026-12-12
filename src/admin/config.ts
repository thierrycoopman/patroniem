import Ajv2020 from 'ajv/dist/2020'
import { isAlias, isMap, isScalar, parseDocument, visit } from 'yaml'
import articleSchema from '../../schemas/article.v1.schema.json'
import siteSchema from '../../schemas/site.v1.schema.json'
import importSchema from '../../schemas/import.v1.schema.json'

const validator = new Ajv2020({ strict: false })
const schemas = {
  article: validator.compile(articleSchema),
  site: validator.compile(siteSchema),
  profile: validator.compile(importSchema),
}

export function readYaml(text: string, type: keyof typeof schemas) {
  if (text.length > 200_000) throw Error('Gebruik een instellingenbestand van hoogstens 200.000 tekens.')
  const document = parseDocument(text, { version: '1.2', uniqueKeys: true, prettyErrors: true })
  const error = document.errors[0] ?? document.warnings[0]
  if (error) {
    const line = error.linePos?.[0].line
    throw Error(
      `Ongeldige YAML${line ? ' op regel ' + line : ''}. Controleer dubbele sleutels, aanhalingstekens en inspringing.`,
    )
  }
  visit(document, (_, node, path) => {
    if (!node || typeof node !== 'object') return
    if (
      path.length > 40 ||
      isAlias(node) ||
      ('tag' in node && node.tag) ||
      ('anchor' in node && node.anchor)
    ) {
      throw Error('Gebruik gewone waarden zonder verwijzingen, ankers of speciale tags.')
    }
    if (
      isMap(node) &&
      node.items.some(({ key }) => !isScalar(key) || typeof key.value !== 'string' || key.value === '<<')
    ) {
      throw Error('Gebruik tekst voor iedere sleutel.')
    }
    if (isScalar(node) && typeof node.value === 'number' && !Number.isFinite(node.value)) {
      throw Error('Gebruik een eindig getal.')
    }
  })
  const value = document.toJS({ maxAliasCount: 0 })
  const check = schemas[type]
  if (!check(value)) {
    const problem = check.errors?.[0]
    const path = problem?.instancePath || '/'
    const detail = problem?.params.additionalProperty ?? problem?.params.missingProperty ?? ''
    throw Error(`Controleer de instelling bij ${path} ${detail}. De waarde ontbreekt of is niet toegestaan.`)
  }
  return document
}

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
