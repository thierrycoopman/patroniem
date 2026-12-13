import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const packer = fileURLToPath(new URL('./pack-workshop.mjs', import.meta.url))

test('hashes the inline script as parsed by HTML and requires an inline workshop bundle', (t) => {
  mkdirSync('.local', { recursive: true })
  const directory = mkdtempSync('.local/pack-workshop-')
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const build = join(directory, 'build')
  mkdirSync(build)
  const output = join(build, 'werkplaats.html')
  const template = (script: string) =>
    '<meta http-equiv="Content-Security-Policy" content="script-src PATRONIEM_SCRIPT_HASH">' +
    '<body><!--PATRONIEM_ARCHIVE-->' +
    script +
    '</body>'
  const run = () => spawnSync(process.execPath, [packer], { cwd: directory, encoding: 'utf8' })
  const inline = '\nvoid 0\n'

  writeFileSync(output, template('<script type="module">' + inline + '</script >'))
  const packed = run()
  assert.equal(packed.status, 0, packed.stderr)
  const expected = createHash('sha256').update(inline).digest('base64')
  assert.ok(readFileSync(output, 'utf8').includes("'sha256-" + expected + "'"))

  writeFileSync(output, template('<script type="module" src="/assets/workshop.js"></script>'))
  const external = run()
  assert.equal(external.status, 1)
  assert.match(external.stderr, /must contain one inlined script/)
})
