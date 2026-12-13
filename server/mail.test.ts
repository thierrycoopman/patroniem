import assert from 'node:assert/strict'
import test from 'node:test'
import nodemailer from 'nodemailer'
import { cloudflareMailer, emailMessage } from './mail.ts'
import { smtpMailer } from './smtp.ts'

const email = 'reader@example.com'
const link = 'https://example.com/aanmelden#token=fictional&v=1'
const from = 'login@mail.example.com'
const config = { CLOUDFLARE_ACCOUNT_ID: 'test', EMAIL_API_TOKEN: 'fictional', EMAIL_FROM: from }

test('a sign-in email has one recipient and a link in both formats', () => {
  const message = emailMessage(email, link, from)
  assert.equal(message.from, from)
  assert.equal(message.to, email)
  assert.ok(message.text.includes(link))
  assert.ok(message.html.includes('href="https://example.com/aanmelden#token=fictional&amp;v=1"'))
  assert.throws(() => emailMessage(email + ', another@example.com', link, from))
  assert.throws(() => emailMessage(email + '\r\nBcc: other@example.com', link, from))
  assert.throws(() => emailMessage(email, 'javascript:example()', from))
})

test('Email Sending accepts delivered and queued recipients using the REST API', async (t) => {
  let outcome = 'delivered'
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ success: true, result: { [outcome]: [email] } }),
  )
  const send = cloudflareMailer(config)
  await send(email, link)
  outcome = 'queued'
  await send(email, link)
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, 'https://api.cloudflare.com/client/v4/accounts/test/email/sending/send')
  assert.equal(options?.method, 'POST')
  assert.equal(options?.redirect, 'error')
  assert.equal(new Headers(options?.headers).get('authorization'), 'Bearer fictional')
  assert.deepEqual(JSON.parse(String(options?.body)), emailMessage(email, link, from))
})

test('Email Sending fails closed and never relays provider diagnostics', async (t) => {
  const replies = [
    Response.json({ success: true, result: { permanent_bounces: [email] } }),
    Response.json({ success: true, result: { suppressed_recipients: [email] } }),
    Response.json({ success: true, result: { delivered: ['someone@example.com'] } }),
    Response.json({ success: false, result: { queued: [email] } }),
    Response.json({ success: true, result: { queued: [email] } }, { status: 429 }),
    new Response('invalid JSON'),
  ]
  const request = t.mock.method(globalThis, 'fetch', async () => {
    const reply = replies.shift()
    if (!reply) throw new Error(link)
    return reply
  })
  await assert.rejects(cloudflareMailer({})(email, link), /not configured/)
  assert.equal(request.mock.callCount(), 0)
  const send = cloudflareMailer(config)
  const count = replies.length + 1
  for (let i = 0; i < count; i++) await assert.rejects(send(email, link), { message: 'Email Sending failed' })
  assert.equal(request.mock.callCount(), count)
})

test('SMTP requires TLS away from loopback and keeps provider errors private', async (t) => {
  const sendMail = t.mock.fn(async (_message: unknown) => ({ accepted: [email] }))
  const transport = t.mock.method(nodemailer, 'createTransport', () => ({ sendMail }))
  await smtpMailer('smtp://localhost:1025', from)(email, link)
  assert.deepEqual(sendMail.mock.calls[0].arguments[0], emailMessage(email, link, from))
  const send = smtpMailer('smtp://smtp.example.com:587', from)
  await send(email, link)
  assert.deepEqual(
    transport.mock.calls.map((call) => (call.arguments[0] as { requireTLS: boolean }).requireTLS),
    [false, true],
  )
  sendMail.mock.mockImplementationOnce(async () => ({ accepted: [] }))
  await assert.rejects(send(email, link), { message: 'SMTP delivery failed' })
  sendMail.mock.mockImplementationOnce(async () => {
    throw new Error(link)
  })
  await assert.rejects(send(email, link), { message: 'SMTP delivery failed' })
  await assert.rejects(smtpMailer('smtp://smtp.example.com?debug=true', from)(email, link))
  assert.equal(sendMail.mock.callCount(), 4)
})
