import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MailDeliveryError } from '../src/errors/AppError.js'

const sendEmailCommandMock = vi.hoisted(() =>
  vi.fn().mockImplementation(function SendEmailCommandMock(input) {
    this._command = 'SendEmailCommand'
    this.input = input
  })
)

const sendRawEmailCommandMock = vi.hoisted(() =>
  vi.fn().mockImplementation(function SendRawEmailCommandMock(input) {
    this._command = 'SendRawEmailCommand'
    this.input = input
  })
)

const getSesClientMock = vi.hoisted(() => vi.fn())

vi.mock('@aws-sdk/client-ses', () => ({
  SendEmailCommand: sendEmailCommandMock,
  SendRawEmailCommand: sendRawEmailCommandMock,
}))

vi.mock('../src/services/awsConfig.js', () => ({
  getSesClient: getSesClientMock,
}))

import { buildRawMessage, sendEmail } from '../src/services/mailService.js'

describe('mailService', () => {
  beforeEach(() => {
    sendEmailCommandMock.mockClear()
    getSesClientMock.mockReset()
  })

  it('envía mail sin cc', async () => {
    const sendMock = vi.fn().mockResolvedValue({ MessageId: 'message-no-cc' })
    getSesClientMock.mockReturnValue({ send: sendMock })

    const response = await sendEmail({
      from: 'sender@example.com',
      to: 'receiver@example.com',
      subject: 'Asunto',
      body: 'Texto',
      html: '<p>Texto</p>',
      cc: null,
    })

    expect(response).toEqual({ MessageId: 'message-no-cc' })
    expect(sendEmailCommandMock).toHaveBeenCalledTimes(1)

    const payload = sendEmailCommandMock.mock.calls[0][0]
    expect(payload.Destination).toEqual({
      ToAddresses: ['receiver@example.com'],
    })
    expect(payload.Message.Subject.Data).toBe('Asunto')
    expect(sendMock).toHaveBeenCalledTimes(1)
  })

  it('incluye CcAddresses cuando hay cc', async () => {
    const sendMock = vi.fn().mockResolvedValue({ MessageId: 'message-with-cc' })
    getSesClientMock.mockReturnValue({ send: sendMock })

    await sendEmail({
      from: 'sender@example.com',
      to: 'receiver@example.com',
      subject: 'Asunto',
      body: 'Texto',
      html: '<p>Texto</p>',
      cc: 'copy@example.com',
      replyTo: 'visitante@example.com',
    })

    const payload = sendEmailCommandMock.mock.calls[0][0]
    expect(payload.Destination).toEqual({
      ToAddresses: ['receiver@example.com'],
      CcAddresses: ['copy@example.com'],
    })
    expect(payload.ReplyToAddresses).toEqual(['visitante@example.com'])
  })

  it('transforma errores de SES en MailDeliveryError', async () => {
    const sesError = new Error('SES down')
    const sendMock = vi.fn().mockRejectedValue(sesError)
    getSesClientMock.mockReturnValue({ send: sendMock })

    await expect(
      sendEmail({
        from: 'sender@example.com',
        to: 'receiver@example.com',
        subject: 'Asunto',
        body: 'Texto',
        html: '<p>Texto</p>',
      })
    ).rejects.toBeInstanceOf(MailDeliveryError)
  })

  it('con imagen manda MIME crudo con la captura embebida (cid:recorte)', async () => {
    const send = vi.fn().mockResolvedValue({ MessageId: 'raw-1' })
    getSesClientMock.mockReturnValue({ send })
    const jpeg = Buffer.from('jpeg-falso').toString('base64')
    const mail = {
      from: 'no_reply@bapps.com.ar',
      to: 'agus@example.com',
      replyTo: 'ana@example.com',
      subject: 'Revisión: ñandú',
      body: 'texto',
      html: '<img src="cid:recorte">',
      images: [{ cid: 'recorte', data: jpeg }],
    }

    await expect(sendEmail(mail)).resolves.toEqual({ MessageId: 'raw-1' })
    expect(sendEmailCommandMock).not.toHaveBeenCalled()
    const raw = buildRawMessage(mail, 'x')
    expect(raw).toContain('Content-Type: multipart/related; boundary="rel-x"')
    expect(raw).toContain('Content-ID: <recorte>')
    expect(raw).toContain(jpeg)
    expect(raw).toContain('Reply-To: ana@example.com')
    expect(raw).toContain(`Subject: =?UTF-8?B?${Buffer.from('Revisión: ñandú').toString('base64')}?=`)
    // Ningún renglón del MIME pasa el límite de 998 caracteres del RFC 5322.
    expect(raw.split(String.fromCharCode(13, 10)).every((l) => l.length <= 998)).toBe(true)
  })

  it('el MIME lleva Cc cuando hay copia y omite Reply-To si no hay', () => {
    const raw = buildRawMessage(
      { from: 'a@x.com', to: 'b@x.com', cc: 'c@x.com', subject: 's', body: 't', html: 'h', images: [{ cid: 'item-1', data: 'aGk=' }, { cid: 'item-2', data: 'aGk=' }] },
      'y',
    )
    expect(raw).toContain('Cc: c@x.com')
    expect(raw).not.toContain('Reply-To:')
    expect(raw).toContain('Content-ID: <item-1>')
    expect(raw).toContain('Content-ID: <item-2>')
  })
})
