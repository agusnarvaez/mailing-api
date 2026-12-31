import request from 'supertest'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { MailDeliveryError } from '../src/errors/AppError.js'

const sendEmailMock = vi.hoisted(() => vi.fn())
const listSuppressedMock = vi.hoisted(() => vi.fn())

vi.mock('../src/services/mailService.js', () => ({
  sendEmail: sendEmailMock,
  listSuppressed: listSuppressedMock,
}))

import app from '../src/app.js'

const validPayload = {
  from: 'sender@example.com',
  to: 'receiver@example.com',
  subject: 'Hola',
  message: 'Mensaje de prueba',
  html: '<p>Mensaje de prueba</p>',
}

describe('Mailing API', () => {
  beforeEach(() => {
    sendEmailMock.mockReset()
  })

  it('GET /health devuelve status ok', async () => {
    const response = await request(app).get('/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok', commit: 'desconocido' })
  })

  it('GET /health devuelve el commit deployado (el deploy lo deja en GIT_SHA)', async () => {
    const { readCommit } = await import('../src/config/commit.js')
    const { mkdtempSync, writeFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const { tmpdir } = await import('node:os')
    const dir = mkdtempSync(join(tmpdir(), 'sha-'))
    writeFileSync(join(dir, 'GIT_SHA'), 'abc123\n')
    expect(readCommit(dir)).toBe('abc123')
    expect(readCommit(join(dir, 'no-existe'))).toBe('desconocido')
    writeFileSync(join(dir, 'GIT_SHA'), '\n')
    expect(readCommit(dir)).toBe('desconocido')
  })

  it('GET /ruta-inexistente devuelve 404', async () => {
    const response = await request(app).get('/ruta-inexistente')

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ error: 'Route not found' })
  })

  it('POST /mail/send acepta remitente con nombre y link de baja, y no deja meter encabezados', async () => {
    sendEmailMock.mockResolvedValue({ MessageId: 'm' })
    const ok = { ...validPayload, to: 'Juan.Perez@gmail.com', fromName: 'Paula Dallochio', unsubscribe: 'https://crm.casa.com.ar/api/crm/baja/1-a' }
    const response = await request(app).post('/mail/send').send({ ...ok, images: [{ cid: 'a>\r\nX: y', data: 'aGk=' }] })
    expect(response.status).toBe(201)
    expect(sendEmailMock.mock.calls[0][0].images).toEqual([])
    expect(response.body.to).toBe('juanperez@gmail.com')
    expect(sendEmailMock.mock.calls[0][0]).toMatchObject({ fromName: ok.fromName, unsubscribe: ok.unsubscribe })
    sendEmailMock.mockClear()
    for (const malo of [
      { fromName: 'Ana\r\nBcc: otro@x.com' },
      { unsubscribe: 'https://x.com/a>\r\nBcc: otro@x.com' },
      { unsubscribe: 'http://x.com/a' },
      { replyTo: 'a@x.com\r\nBcc: otro@x.com' },
      { replyTo: '"a\r\nBcc: otro@x.com\r\n"@x.com' },
      { cc: '"a b"@x.com' },
      { to: ['a@x.com', 'b@x.com'] },
    ])
      expect((await request(app).post('/mail/send').send({ ...ok, ...malo })).status).toBe(400)
    expect(sendEmailMock).not.toHaveBeenCalled()
  })

  it('GET /mail/suppressed devuelve los rebotes desde una fecha', async () => {
    listSuppressedMock.mockResolvedValue([{ email: 'a@x.com', reason: 'BOUNCE', at: '2026-12-30T00:00:00.000Z' }])
    const { env } = await import('../src/config/env.js')
    const anterior = env.mailApiKey
    const pedir = (ruta) => request(app).get(ruta).set('x-api-key', 'clave-falsa')
    env.mailApiKey = ''
    expect((await pedir('/mail/suppressed?since=2026-12-01')).status).toBe(401)
    env.mailApiKey = 'clave-falsa'
    onTestFinished(() => { env.mailApiKey = anterior })
    expect((await request(app).get('/mail/suppressed?since=2026-12-01')).status).toBe(401)
    expect(listSuppressedMock).not.toHaveBeenCalled()
    const response = await pedir('/mail/suppressed?since=2026-12-01T00:00:00Z')
    expect(response.status).toBe(200)
    expect(response.body.suppressed).toHaveLength(1)
    expect(listSuppressedMock).toHaveBeenCalledWith(new Date('2026-12-01T00:00:00Z'))
    expect((await pedir('/mail/suppressed')).status).toBe(400)
    listSuppressedMock.mockRejectedValue(new Error('AccessDenied'))
    expect((await pedir('/mail/suppressed?since=2026-12-01')).status).toBe(500)
  })

  it('POST /mail/send devuelve 400 cuando el payload es inválido', async () => {
    const response = await request(app)
      .post('/mail/send')
      .send({
        from: 'not-an-email',
        to: 'receiver@example.com',
        subject: '',
        message: '',
        html: '',
      })

    expect(response.status).toBe(400)
    expect(Array.isArray(response.body.errors)).toBe(true)
    expect(response.body.errors.length).toBeGreaterThan(0)
  })

  it('POST /mail/send devuelve 201 y messageId cuando el envío es correcto', async () => {
    sendEmailMock.mockResolvedValue({ MessageId: 'msg-123' })

    const response = await request(app).post('/mail/send').send(validPayload)

    expect(response.status).toBe(201)
    expect(response.body).toEqual({ message: 'Mail sent', messageId: 'msg-123', to: 'receiver@example.com' })
    expect(sendEmailMock).toHaveBeenCalledTimes(1)
  })

  it('POST /mail/send devuelve 502 cuando falla la entrega de SES', async () => {
    sendEmailMock.mockRejectedValue(new MailDeliveryError('SES unavailable'))

    const response = await request(app).post('/mail/send').send(validPayload)

    expect(response.status).toBe(502)
    expect(response.body).toMatchObject({
      error: 'SES unavailable',
      code: 'MAIL_DELIVERY_ERROR',
    })
  })

  it('OPTIONS /mail/send permite origin whitelisteado', async () => {
    const response = await request(app)
      .options('/mail/send')
      .set('Origin', 'https://www.bapps.com.ar')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type')

    expect(response.status).toBe(204)
    expect(response.headers['access-control-allow-origin']).toBe(
      'https://www.bapps.com.ar'
    )
  })

  it('OPTIONS /mail/send bloquea origin no permitido con 403', async () => {
    const response = await request(app)
      .options('/mail/send')
      .set('Origin', 'https://evil.example.com')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type')

    expect(response.status).toBe(403)
    expect(response.body).toMatchObject({
      code: 'CORS_ORIGIN_DENIED',
    })
  })
})
