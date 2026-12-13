import assert from 'node:assert/strict'
import test from 'node:test'
import { demo } from '../../server/demo.ts'
import { articleFile, readArticle } from './articleFile.ts'

test('an article can close its metadata at end of file or with CRLF and a BOM', () => {
  const tree = demo()
  assert.equal(readArticle('---\n\ntitle: Een oefening\n---', tree).text, '')
  const article = readArticle('\uFEFF---\r\ntitle: Een oefening\r\n---\r\nTekst\r\n---\r\n', tree)
  assert.equal(article.title, 'Een oefening')
  assert.equal(article.text, 'Tekst\n---\n')
})

test('article import keeps relationships and rejects unsupported approval and missing references', () => {
  const tree = demo()
  const original = {
    ...tree.stories[0],
    format: 'markdown' as const,
    text: '## Een fictief verhaal\n\nTekst.',
  }
  const article = readArticle(articleFile(original), tree)
  assert.deepEqual(article.people, original.people)
  assert.equal(article.text, original.text)
  assert.throws(() => readArticle('---\ntitle: Voorbeeld\napproved: true\n---', tree))
  assert.throws(() => readArticle('---\ntitle: Voorbeeld\npeople: [ontbrekend]\n---', tree), /koppeling/i)
  assert.throws(() => readArticle('---\ntitle: Voorbeeld\n', tree))
})

test('plain stories escape Markdown syntax when offered as an article file', () => {
  const tree = demo()
  const original = { ...tree.stories[0], format: 'plain' as const, text: '# **Fictief**' }
  assert.equal(readArticle(articleFile(original), tree).text, '\\# \\*\\*Fictief\\*\\*')
})
