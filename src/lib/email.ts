import { Resend } from 'resend'
import { getSiteUrl } from '@/lib/site-url'

/**
 * Transactional email via Resend (server-only — never import from a client
 * component; it reads RESEND_API_KEY).
 *
 * Without RESEND_API_KEY (local dev, or before the domain is verified) emails
 * are not sent: the message is logged and `{ ok: false, skipped: true }` is
 * returned, so callers can carry on. Email is always best-effort; the action
 * that triggered it should not fail because an email did not go out.
 */

const DEFAULT_FROM = "Teacher's PET <no-reply@innobuntu.co.za>"

export type EmailResult =
  | { ok: true; id: string }
  | { ok: false; skipped: true }
  | { ok: false; skipped?: false; error: string }

let client: Resend | null = null
function getClient(): Resend | null {
  if (!process.env.RESEND_API_KEY) return null
  client ??= new Resend(process.env.RESEND_API_KEY)
  return client
}

export async function sendEmail(params: {
  to: string | string[]
  subject: string
  html: string
  text: string
}): Promise<EmailResult> {
  const resend = getClient()
  if (!resend) {
    console.warn(`[email] RESEND_API_KEY not set — skipped "${params.subject}" to ${params.to}`)
    return { ok: false, skipped: true }
  }

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || DEFAULT_FROM,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
    })
    if (error || !data) {
      console.error('[email] send failed', error)
      return { ok: false, error: error?.message ?? 'Unknown email error' }
    }
    return { ok: true, id: data.id }
  } catch (e) {
    console.error('[email] send threw', e)
    return { ok: false, error: e instanceof Error ? e.message : 'Unknown email error' }
  }
}

/** Escape user-supplied text (names, school names, reasons) for HTML emails. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Branded wrapper shared by every email. `body` is trusted HTML — escape any
 * user-supplied values with escapeHtml() before building it.
 */
export function emailLayout(params: {
  heading: string
  body: string
  cta?: { label: string; url: string }
  footnote?: string
}): string {
  const site = getSiteUrl()
  const cta = params.cta
    ? `<p style="margin:28px 0 8px">
         <a href="${params.cta.url}" style="display:inline-block;background:#EA580C;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:8px">${escapeHtml(params.cta.label)}</a>
       </p>
       <p style="margin:0;font-size:12px;color:#9CA3AF">Or paste this link into your browser:<br><span style="color:#6B7280;word-break:break-all">${params.cta.url}</span></p>`
    : ''

  return `<!doctype html>
<html>
  <body style="margin:0;background:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
          <tr><td style="background:#0F1F3D;border-radius:12px 12px 0 0;padding:20px 28px">
            <img src="${site}/logo.png" alt="Teacher's PET" height="44" style="display:block;height:44px;width:auto">
          </td></tr>
          <tr><td style="background:#ffffff;border-radius:0 0 12px 12px;padding:28px">
            <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3">${escapeHtml(params.heading)}</h1>
            <div style="font-size:14px;line-height:1.6;color:#374151">${params.body}</div>
            ${cta}
            ${params.footnote ? `<p style="margin:24px 0 0;font-size:12px;color:#9CA3AF">${params.footnote}</p>` : ''}
          </td></tr>
          <tr><td style="padding:16px 8px;font-size:11px;color:#9CA3AF;text-align:center">
            Teacher&#39;s PET by Innobuntu Group · <a href="${site}/privacy" style="color:#9CA3AF">Privacy Policy</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
}
