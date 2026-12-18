import { loginMail } from '../src/locales/nl/login.ts'
import { normalizeEmail } from './auth.ts'

export function emailMessage(email: string, link: string, from: string) {
  const to = normalizeEmail(email)
  const sender = normalizeEmail(from)
  // Both providers accept address lists. A login link must have exactly one recipient.
  if (!to || !sender || !/^https:\/\//.test(link)) throw new Error('Invalid login email')
  const { subject, instructions, action, ignore } = loginMail
  const href = link
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  return {
    from: sender,
    to,
    subject,
    text: `${instructions}\n\n${action}: ${link}\n\n${ignore}`,
    html: `<p>${instructions}</p><p><a href="${href}">${action}</a></p><p>${ignore}</p>`,
  }
}

export function cloudflareMailer(config: {
  CLOUDFLARE_ACCOUNT_ID?: string
  EMAIL_API_TOKEN?: string
  EMAIL_FROM?: string
}) {
  return async (email: string, link: string): Promise<void> => {
    const { CLOUDFLARE_ACCOUNT_ID: account, EMAIL_API_TOKEN: token, EMAIL_FROM: from } = config
    if (!account || !token || !from) throw new Error('Email Sending is not configured')
    try {
      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/email/sending/send`,
        {
          method: 'POST',
          redirect: 'error',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(emailMessage(email, link, from)),
          signal: AbortSignal.timeout(15000),
        },
      )
      if (response.ok) {
        const { success, result } = (await response.json()) as {
          success: boolean
          result?: { delivered?: string[]; queued?: string[] }
        }
        // A successful HTTP response can also report a permanent bounce or suppression.
        const expected = normalizeEmail(email)
        if (
          success === true &&
          [result?.delivered, result?.queued].some(
            (list) => Array.isArray(list) && list.some((entry) => normalizeEmail(String(entry)) === expected),
          )
        )
          return
      }
    } catch {
      // Provider exceptions and response bodies may include credentials or the login link.
    }
    throw new Error('Email Sending failed')
  }
}
