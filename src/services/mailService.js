import { SendEmailCommand, SendRawEmailCommand } from '@aws-sdk/client-ses'

import { MailDeliveryError } from '../errors/AppError.js'
import { getSesClient } from './awsConfig.js'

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

// Con imágenes (capturas de la herramienta de revisión) SendEmail no alcanza: se arma el MIME a mano y va por
// SendRawEmail, con cada imagen embebida (cid:...) para que se vea dentro del mail y no como adjunto suelto.
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64')
const wrap = (s) => s.replace(/.{1,76}/g, '$&\r\n')
const header = (s) => `=?UTF-8?B?${b64(s)}?=`

export const buildRawMessage = (mail, boundary = `map${Date.now().toString(36)}`) => {
  const rel = `rel-${boundary}`
  const alt = `alt-${boundary}`
  return [
    `From: ${mail.from}`,
    `To: ${mail.to}`,
    ...(mail.cc ? [`Cc: ${mail.cc}`] : []),
    ...(mail.replyTo ? [`Reply-To: ${mail.replyTo}`] : []),
    `Subject: ${header(mail.subject)}`,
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
    const command = mail.images?.length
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
