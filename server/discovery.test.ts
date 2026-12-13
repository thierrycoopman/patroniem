import assert from 'node:assert/strict'
import test from 'node:test'
import { demo } from './demo.ts'
import { legacyResponse, sitemap } from './discovery.ts'
import { onRequest } from '../functions/sitemap.xml.ts'

const history = 'https://old.example/histories/Caf%C3%A9%20A%20B.html'
const media = 'https://www.old.example/showmedia.php?mediaID=M1&tree=A'
const person = 'https://tree.old.example/getperson.php?personID=I1&tree=A'
const mapping: Parameters<typeof legacyResponse>[1] = new Map([
  [history, { kind: 'durable', path: '/pagina/verhalen' }],
  [media, { kind: 'revocable', path: '/bron/huwelijk' }],
  [person, { kind: 'revocable', path: '/persoon/marie' }],
])

function fixture() {
  const live = { id: 1, live: 1, data: demo(), date: '', label: '' }
  const latest = { ...structuredClone(live), id: 2 }
  const store = {
    async read(id?: number) {
      return id === 1 ? live : latest
    },
  }
  const approval = {
    origin: 'https://new.example',
    live: 1,
    paths: new Set([
      '/persoon/marie',
      '/bron/huwelijk',
      '/verhaal/hoeve',
      '/pagina/verhalen',
      '/persoon/privaat',
      '/zoeken?q=secret',
      '/verwantschap/marie',
      '/beheer',
      '/?preview=1',
      '/api/media/file.pdf',
    ]),
  }
  return { store, latest, approval, live }
}

test('no discovery by default, stale approvals fail closed and only projected paths enter XML', async () => {
  const { store, approval, latest, live } = fixture()
  assert.equal(onRequest().status, 404)
  assert.equal((await sitemap(store)).status, 404)
  assert.equal((await legacyResponse(person, mapping, store)).status, 404)
  live.data.site.pages[0].id = 'a & b'
  approval.paths.add('/pagina/a%20%26%20b')
  const result = await sitemap(store, approval)
  assert.equal(result.headers.get('Cache-Control'), 'private, no-store')
  const xml = await result.text()
  assert.match(xml, /https:\/\/new.example\/pagina\/a%20%26%20b/)
  assert.doesNotMatch(xml, /privaat|secret|verwantschap|beheer|preview|file.pdf|jozef/)
  latest.live = 2
  assert.equal((await sitemap(store, approval)).status, 404)
})

test('current restrictions remove people, linked sources, stories and empty pages without republishing', async () => {
  for (const restriction of [
    { status: 'living' as const },
    { status: 'unknown' as const },
    { withdrawn: true },
    { private: true },
  ]) {
    const { store, approval, latest } = fixture()
    assert.equal((await (await sitemap(store, approval)).text()).match(/<loc>/g)?.length, 4)
    Object.assign(latest.data.people[0], restriction)
    assert.equal((await sitemap(store, approval)).status, 404)
    for (const url of mapping.keys()) {
      const response = await legacyResponse(url, mapping, store, approval)
      assert.equal(response.status, 404)
      assert.equal(response.headers.get('Location'), null)
      assert.equal(await response.text(), '')
    }
  }
})

test('legacy matches are exact and resolve in one hop to approved destinations only', async () => {
  const { store, approval } = fixture()
  for (const [url, rule] of mapping) {
    if (!('path' in rule)) assert.fail()
    const result = await legacyResponse(url, mapping, store, approval)
    assert.equal(result.status, url === history ? 301 : 302)
    assert.equal(result.headers.get('Cache-Control'), 'private, no-store')
    const destination = result.headers.get('Location')!
    assert.equal(destination, approval.origin + rule.path)
    assert.equal((await legacyResponse(destination, mapping, store, approval)).status, 404)
  }
  for (const url of [
    history.replaceAll('%20', '+'),
    history.replaceAll('%20', '%2520'),
    history.replace('old.', 'www.old.'),
    person.split('&')[0],
    person + '&tree=A',
    person.replace('tree=A', 'tree=B'),
    person.replace('personID=I1&tree=A', 'tree=A&personID=I1'),
    media + '&next=https://other.example',
  ]) {
    assert.equal((await legacyResponse(url, mapping, store, approval)).status, 404)
  }
  for (const path of [
    '/',
    '//other.example',
    'https://other.example',
    history,
    '/aanmelden',
    '/persoon/privaat',
    '/persoon/marie?preview=1',
  ]) {
    approval.paths.add(path)
    assert.equal(
      (await legacyResponse(history, new Map([[history, { kind: 'durable', path }]]), store, approval))
        .status,
      404,
    )
  }
  for (const kind of ['gone', 'protected'] as const) {
    const response = await legacyResponse(history, new Map([[history, { kind }]]), store, approval)
    assert.equal(response.status, kind === 'gone' ? 410 : 404)
    assert.equal(response.headers.get('Location'), null)
  }
})
