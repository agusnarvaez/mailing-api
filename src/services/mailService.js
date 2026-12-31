import { SendEmailCommand, SendRawEmailCommand } from '@aws-sdk/client-ses'
import { ListSuppressedDestinationsCommand } from '@aws-sdk/client-sesv2'

import { MailDeliveryError } from '../errors/AppError.js'
import { getSesClient, getSesV2Client } from './awsConfig.js'

const buildDestination = (mail) => {
  const destination = {
    ToAddresses: [mail.to],
  }

  if (mail.cc) {
    destination.CcAddresses = [mail.cc]
  }

  return destination
}

const buildEmailParams = (mail) => ({
  Source: mail.from,
  Destination: buildDestination(mail),
  ...(mail.replyTo && { ReplyToAddresses: [mail.replyTo] }),
  Message: {
    Subject: {
      Charset: 'UTF-8',
      Data: mail.subject,
    },
    Body: {
      Html: {
        Charset: 'UTF-8',
        Data: mail.html,
      },
      Text: {
        Charset: 'UTF-8',
        Data: mail.body,
      },
    },
  },
})

// Con imágenes (capturas de la herramienta de revisión), nombre de remitente o link de baja SendEmail no alcanza: se arma el MIME a mano y va por
// SendRawEmail, con cada imagen embebida (cid:...) para que se vea dentro del mail y no como adjunto suelto.
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64')
const wrap = (s) => s.replace(/.{1,76}/g, '$&\r\n')
// Cada palabra codificada admite 75 caracteres (RFC 2047): lo largo va en varias, sin partir una letra.
const header = (s) => {
  const parts = ['']
  for (const c of s) {
    if (Buffer.byteLength(parts.at(-1) + c) > 45) parts.push('')
    parts[parts.length - 1] += c
  }
  return parts.map((p) => `=?UTF-8?B?${b64(p)}?=`).join('\r\n ')
}

export const buildRawMessage = (mail, boundary = `map${Date.now().toString(36)}`) => {
  const rel = `rel-${boundary}`
  const alt = `alt-${boundary}`
  return [
    `From: ${mail.fromName ? `${header(mail.fromName)} <${mail.from}>` : mail.from}`,
    `To: ${mail.to}`,
    ...(mail.cc ? [`Cc: ${mail.cc}`] : []),
    ...(mail.replyTo ? [`Reply-To: ${mail.replyTo}`] : []),
    `Subject: ${header(mail.subject)}`,
    // Envíos masivos: Gmail y Yahoo piden el botón de baja de un clic (RFC 8058).
    ...(mail.unsubscribe
      ? [`List-Unsubscribe: <${mail.unsubscribe}>`, 'List-Unsubscribe-Post: List-Unsubscribe=One-Click']
      : []),
    'MIME-Version: 1.0',
    `Content-Type: multipart/related; boundary="${rel}"`,
    '',
    `--${rel}`,
    `Content-Type: multipart/alternative; boundary="${alt}"`,
    '',
    `--${alt}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(b64(mail.body)),
    `--${alt}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrap(b64(mail.html)),
    `--${alt}--`,
    ...mail.images.flatMap(({ cid, data }) => [
      `--${rel}`,
      `Content-Type: image/jpeg; name="${cid}.jpg"`,
      'Content-Transfer-Encoding: base64',
      `Content-ID: <${cid}>`,
      `Content-Disposition: inline; filename="${cid}.jpg"`,
      '',
      wrap(data),
    ]),
    `--${rel}--`,
    '',
  ].join('\r\n')
}

export const sendEmail = async (mail) => {
  try {
    const command = mail.images?.length || mail.fromName || mail.unsubscribe
      ? new SendRawEmailCommand({ RawMessage: { Data: Buffer.from(buildRawMessage(mail)) } })
      : new SendEmailCommand(buildEmailParams(mail))
    return await getSesClient().send(command)
  } catch (error) {
    console.error('SES sendEmail failed', {
      name: error.name,
      message: error.message,
    })

    throw new MailDeliveryError(undefined, { cause: error })
  }
}

// Direcciones que rebotaron o marcaron spam desde `since`: SES las anota solo y no les vuelve a entregar.
export const listSuppressed = async (since) => {
  const out = []
  let NextToken
  do {
    const page = await getSesV2Client().send(
      new ListSuppressedDestinationsCommand({ StartDate: since, PageSize: 1000, ...(NextToken && { NextToken }) }),
    )
    for (const s of page.SuppressedDestinationSummaries ?? [])
      out.push({ email: s.EmailAddress, reason: s.Reason, at: s.LastUpdateTime })
    NextToken = page.NextToken
  } while (NextToken)
  return out
}
