import nodemailer from 'nodemailer'
import { emailMessage } from './mail.ts'

export function smtpMailer(url: string, from: string) {
  return async (email: string, link: string): Promise<void> => {
    try {
      const { protocol, hostname, search } = new URL(url)
      // URL options can enable debug logging or override transport security.
      if (!['smtp:', 'smtps:'].includes(protocol) || !hostname || search) throw new Error()
      const local = ['127.0.0.1', 'localhost', '[::1]'].includes(hostname)
      const transport = nodemailer.createTransport({
        url,
        requireTLS: protocol === 'smtp:' && !local,
        connectionTimeout: 15000,
        socketTimeout: 15000,
      })
      const message = emailMessage(email, link, from)
      const { accepted } = await transport.sendMail(message)
      if (accepted.length === 1 && String(accepted[0]).trim().toLowerCase() === message.to) return
    } catch {
      // Never pass SMTP diagnostics, recipient addresses or connection URLs to callers.
    }
    throw new Error('SMTP delivery failed')
  }
}
