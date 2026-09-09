import { Resend } from 'resend'
import { env } from '../config/env'
import { prisma } from '../lib/prisma'
import {
  generateTicketPdf,
  type TicketEmailRegistration,
} from './ticket-pdf.service'

export type TicketEmailKind = 'created' | 'approved'

export type TicketEmailResult =
  { status: 'sent'; id: string } | { status: 'skipped' | 'failed' }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
let missingConfigurationLogged = false
let invalidSenderLogged = false

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      })[character]!,
  )
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat('az-AZ', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Baku',
  }).format(value)
}

function statusLabel(status: TicketEmailRegistration['status']) {
  return {
    pending: 'Gözləyir',
    approved: 'Təsdiqlənib',
    declined: 'Rədd edilib',
    completed: 'Tamamlanıb',
  }[status]
}

function recipientFor(registration: TicketEmailRegistration) {
  // The address entered for this registration is the delivery address for its
  // ticket. Fall back to the account email for legacy registrations that did
  // not persist an address of their own.
  const candidates = [registration.email, registration.user.email]

  for (const candidate of candidates) {
    const email = candidate?.trim().toLowerCase()
    if (email && emailPattern.test(email)) return email
  }

  return null
}

function senderAddress(from: string) {
  const bracketed = from.match(/<([^<>]+)>\s*$/)?.[1]
  return (bracketed ?? from).trim().toLowerCase()
}

function emailBody(
  registration: TicketEmailRegistration,
  heading: string,
  intro: string,
) {
  const fields = [
    ['İstifadəçi', registration.user.name],
    ['Tədbir', registration.event.title],
    ['Bilet növü', registration.ticketTier?.name ?? 'Standart'],
    ['Bilet / seriya kodu', registration.ticketCode],
    ['Alınma / verilmə tarixi', formatDate(registration.createdAt)],
    ['Cari status', statusLabel(registration.status)],
  ]

  const rows = fields
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:10px 12px;color:#6672a5;border-bottom:1px solid #e3eef7">${escapeHtml(label)}</td>
          <td style="padding:10px 12px;color:#041780;font-weight:700;border-bottom:1px solid #e3eef7">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join('')

  return `<!doctype html>
  <html lang="az"><body style="margin:0;background:#f6fbff;font-family:Arial,sans-serif;color:#041780">
    <div style="max-width:640px;margin:0 auto;padding:28px 16px">
      <div style="background:#041780;border-radius:18px 18px 0 0;padding:26px 28px;color:#fff">
        <div style="color:#52d2e3;font-size:12px;font-weight:700;letter-spacing:.12em">TƏMAS • E-BİLET</div>
        <h1 style="margin:12px 0 0;font-size:25px;line-height:1.25">${escapeHtml(heading)}</h1>
      </div>
      <div style="background:#fff;border:1px solid #dcecf5;border-top:0;border-radius:0 0 18px 18px;padding:26px 28px">
        <p style="margin:0 0 20px;line-height:1.65;color:#33447f">Salam, ${escapeHtml(registration.user.name)}. ${escapeHtml(intro)}</p>
        <table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">${rows}</table>
        <p style="margin:22px 0 0;font-size:12px;line-height:1.6;color:#6672a5">Bu avtomatik tranzaksiya bildirişidir. Sualınız varsa bu e-poçta cavab verə bilərsiniz.</p>
      </div>
    </div>
  </body></html>`
}

function plainText(
  registration: TicketEmailRegistration,
  heading: string,
  intro: string,
) {
  return [
    heading,
    '',
    `Salam, ${registration.user.name}. ${intro}`,
    '',
    `İstifadəçi: ${registration.user.name}`,
    `Tədbir: ${registration.event.title}`,
    `Bilet növü: ${registration.ticketTier?.name ?? 'Standart'}`,
    `Bilet / seriya kodu: ${registration.ticketCode}`,
    `Alınma / verilmə tarixi: ${formatDate(registration.createdAt)}`,
    `Cari status: ${statusLabel(registration.status)}`,
  ].join('\n')
}

async function deliver(
  kind: TicketEmailKind,
  registration: TicketEmailRegistration,
): Promise<TicketEmailResult> {
  const recipient = recipientFor(registration)
  if (!recipient) {
    console.warn('Ticket email skipped', {
      registrationId: registration.id,
      emailKind: kind,
      reason: 'missing_or_invalid_registered_email',
    })
    return { status: 'skipped' }
  }

  if (!env.resend.apiKey || !env.resend.fromEmail) {
    if (!missingConfigurationLogged) {
      console.warn('Ticket email delivery is not configured', {
        reason: 'missing_resend_environment',
      })
      missingConfigurationLogged = true
    }
    return { status: 'skipped' }
  }

  const fromAddress = senderAddress(env.resend.fromEmail)
  if (!emailPattern.test(fromAddress) || fromAddress.endsWith('@gmail.com')) {
    if (!invalidSenderLogged) {
      console.warn('Ticket email delivery is not configured', {
        reason: fromAddress.endsWith('@gmail.com')
          ? 'gmail_cannot_be_a_resend_from_domain'
          : 'invalid_resend_from_email',
      })
      invalidSenderLogged = true
    }
    return { status: 'skipped' }
  }

  const approved = kind === 'approved'
  const heading = approved
    ? `Biletiniz təsdiqləndi — ${registration.event.title}`
    : `Biletiniz yaradıldı — ${registration.event.title}`
  const intro = approved
    ? 'Biletiniz təsdiqlənib. Giriş üçün yekun PDF bilet bu e-poçta əlavə olunub.'
    : 'Biletiniz uğurla yaradılıb. Cari məlumatları aşağıda görə bilərsiniz.'

  try {
    const attachment = approved
      ? await generateTicketPdf(registration)
      : undefined
    const resend = new Resend(env.resend.apiKey)
    const { data, error } = await resend.emails.send(
      {
        from: env.resend.fromEmail,
        to: recipient,
        replyTo: env.resend.replyToEmail,
        subject: approved
          ? `Bilet təsdiqləndi — ${registration.event.title}`
          : `Bilet yaradıldı — ${registration.event.title}`,
        html: emailBody(registration, heading, intro),
        text: plainText(registration, heading, intro),
        attachments: attachment
          ? [
              {
                filename: `temas-ticket-${registration.ticketCode}.pdf`,
                content: attachment.toString('base64'),
              },
            ]
          : undefined,
        tags: [
          { name: 'email_kind', value: `ticket_${kind}` },
          { name: 'registration_id', value: registration.id },
        ],
      },
      { idempotencyKey: `ticket-${kind}/${registration.id}` },
    )

    if (error || !data?.id) {
      console.error('Ticket email delivery failed', {
        registrationId: registration.id,
        emailKind: kind,
        providerCode: error?.name ?? 'missing_provider_id',
      })
      return { status: 'failed' }
    }

    try {
      await prisma.registration.updateMany({
        where: {
          id: registration.id,
          ...(approved
            ? { approvedEmailSentAt: null }
            : { createdEmailSentAt: null }),
        },
        data: approved
          ? { approvedEmailSentAt: new Date(), approvedEmailId: data.id }
          : { createdEmailSentAt: new Date(), createdEmailId: data.id },
      })
    } catch (error) {
      // The provider accepted the email, so this must not turn the ticket API
      // into a failure. The stable Resend idempotency key still guards retries.
      console.error('Ticket email delivery receipt could not be stored', {
        registrationId: registration.id,
        emailKind: kind,
        errorType: error instanceof Error ? error.name : 'UnknownError',
      })
    }

    return { status: 'sent', id: data.id }
  } catch (error) {
    console.error('Ticket email delivery failed', {
      registrationId: registration.id,
      emailKind: kind,
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    return { status: 'failed' }
  }
}

export function sendTicketCreatedEmail(registration: TicketEmailRegistration) {
  return deliver('created', registration)
}

export function sendTicketApprovedEmail(registration: TicketEmailRegistration) {
  return deliver('approved', registration)
}
