import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const sendEmailMock = vi.hoisted(() => vi.fn())

vi.mock('../src/services/mailService.js', () => ({
  sendEmail: sendEmailMock,
}))

import app from '../src/app.js'
import { env } from '../src/config/env.js'
import { MailDeliveryError } from '../src/errors/AppError.js'

const contacto = {
  site: 'mendezprop',
  name: 'Juan <img src=x onerror=alert(1)>',
  email: 'juan@example.com',
  phone: '"><b>1234</b>',
  subject: '<a href="https://phishing.example">Click</a>',
  message: 'Hola\n<script>alert(2)</script>',
  fields: [{ label: 'Barrio', value: '<i>Moreno</i>' }],
  link: '/catalogo/12',
}

// Cada test usa su propia IP para no chocar con el rate limit.
let ip = 0
const post = (body, headers = {}) =>
  request(app).post('/mail/form').set('X-Forwarded-For', `10.0.0.${++ip}`).set(headers).send(body)

describe('POST /mail/form', () => {
  beforeEach(() => {
    sendEmailMock.mockReset()
    sendEmailMock.mockResolvedValue({ MessageId: 'msg-1' })
  })

  it('manda aviso al sitio y confirmación al visitante, con remitente y destinatario fijos', async () => {
    const res = await post(contacto, { Origin: 'https://mendezprop.com.ar' })

    expect(res.status).toBe(201)
    const [[aviso], [confirmacion]] = sendEmailMock.mock.calls
    expect(aviso).toMatchObject({
      from: 'no_reply@mendezprop.com.ar',
      to: 'mendezprop.inmobiliaria@gmail.com',
      replyTo: 'juan@example.com',
    })
    expect(confirmacion).toMatchObject({ from: 'no_reply@mendezprop.com.ar', to: 'juan@example.com' })
  })

  it('escapa todo lo que manda el visitante', async () => {
    await post(contacto)

    const [[aviso], [confirmacion]] = sendEmailMock.mock.calls
    for (const mail of [aviso, confirmacion]) {
      expect(mail.html).not.toContain('<img src=x')
      expect(mail.html).not.toContain('<a href="https://phishing.example">')
      expect(mail.html).not.toContain('<script>')
      expect(mail.html).not.toContain('<b>1234</b>')
    }
    expect(aviso.html).toContain('Juan &lt;img src=x onerror=alert(1)&gt;')
    expect(aviso.html).toContain('Hola<br>&lt;script&gt;')
    expect(aviso.html).toContain('&lt;i&gt;Moreno&lt;/i&gt;')
    expect(aviso.html).toContain('href="https://mendezprop.com.ar/catalogo/12"')
  })

  it('ignora remitente, destinatario y html que mande el cliente', async () => {
    await post({ ...contacto, from: 'ceo@banco.com', to: 'victima@example.com', html: '<h1>phishing</h1>' })

    const [[aviso]] = sendEmailMock.mock.calls
    expect(aviso.from).toBe('no_reply@mendezprop.com.ar')
    expect(aviso.to).toBe('mendezprop.inmobiliaria@gmail.com')
    expect(aviso.html).not.toContain('<h1>phishing</h1>')
  })

  it('sin confirmación para sitios que no la usan ni cuando no hay email', async () => {
    await post({ site: 'azimap', subject: 'Sugerencia: modo oscuro', message: 'Detalle' })

    expect(sendEmailMock).toHaveBeenCalledTimes(1)
    expect(sendEmailMock.mock.calls[0][0].to).toBe('agus.narvaez@outlook.com')
  })

  it('oliveto: sale desde bapps.com.ar, le llega a Vicky y se responde al visitante', async () => {
    const res = await post(
      { site: 'oliveto', subject: 'Consulta desde oliveto.ar', name: 'Ana', email: 'ana@example.com', phone: '1155', message: 'Hola' },
      { Origin: 'https://oliveto.ar' },
    )

    expect(res.status).toBe(201)
    expect(sendEmailMock).toHaveBeenCalledTimes(1)
    expect(sendEmailMock.mock.calls[0][0]).toMatchObject({
      from: 'no_reply@bapps.com.ar',
      to: 'victoria@oliveto.ar',
      replyTo: 'ana@example.com',
    })
  })

  it('bodach: sale desde bapps.com.ar, le llega a ventas@ y se responde al visitante', async () => {
    const res = await post(
      { site: 'bodach', subject: 'Consulta', name: 'Ana', email: 'ana@example.com', phone: '1155', message: 'Hola' },
      { Origin: 'https://www.bodach.com.ar' },
    )

    expect(res.status).toBe(201)
    expect(sendEmailMock).toHaveBeenCalledTimes(1)
    expect(sendEmailMock.mock.calls[0][0]).toMatchObject({
      from: 'no_reply@bapps.com.ar',
      to: 'ventas@bodach.com.ar',
      replyTo: 'ana@example.com',
    })
  })

  it('map: sale desde bapps.com.ar, le llega a Marcelo y se responde al visitante', async () => {
    const res = await post(
      {
        site: 'map',
        subject: 'Consulta web: Pedido de presupuesto',
        name: 'Ana',
        email: 'ana@example.com',
        message: 'Quiero cotizar ventanas',
        fields: [{ label: 'Tipo de consulta', value: 'Pedido de presupuesto' }],
      },
      { Origin: 'https://map.com.ar' },
    )

    expect(res.status).toBe(201)
    expect(sendEmailMock).toHaveBeenCalledTimes(1)
    expect(sendEmailMock.mock.calls[0][0]).toMatchObject({
      from: 'no_reply@bapps.com.ar',
      to: 'marcelopasquarelli@hotmail.com',
      replyTo: 'ana@example.com',
    })
    expect(sendEmailMock.mock.calls[0][0].html).toContain('Pedido de presupuesto')
  })

  it('map: la captura de la revisión llega solo desde testing; desde prod se ignora', async () => {
    const image = 'data:image/jpeg;base64,' + Buffer.from('jpeg-falso').toString('base64')
    const base = { site: 'map', subject: 'Revisión del sitio: /', name: 'Lud', message: 'Muy grande', image }

    expect((await post(base, { Origin: 'https://map-testing.bapps.com.ar' })).status).toBe(201)
    const desdeTesting = sendEmailMock.mock.calls[0][0]
    expect(desdeTesting.images).toEqual([{ cid: 'recorte', data: Buffer.from('jpeg-falso').toString('base64') }])
    expect(desdeTesting.html).toContain('cid:recorte')
    expect(desdeTesting.to).toBe('agus.narvaez@outlook.com')

    expect((await post(base, { Origin: 'https://map.com.ar' })).status).toBe(201)
    const desdeProd = sendEmailMock.mock.calls[1][0]
    expect(desdeProd.images).toEqual([])
    expect(desdeProd.html).not.toContain('cid:recorte')
  })

  it('map: revisión agrupada, un bloque por comentario con su captura; desde prod se ignora', async () => {
    const jpeg = Buffer.from('jpeg-falso').toString('base64')
    const items = [
      { label: '/productos/puertas', text: 'Falta puertas de ingreso', image: 'data:image/jpeg;base64,' + jpeg },
      { label: '/proyectos', text: 'Cambiar foto <b>', image: '' },
    ]
    const base = { site: 'map', subject: 'Revisión del sitio (2 comentarios)', name: 'Lud', items }

    expect((await post(base, { Origin: 'https://map-testing.bapps.com.ar' })).status).toBe(201)
    const mail = sendEmailMock.mock.calls[0][0]
    expect(mail.images).toEqual([{ cid: 'item-1', data: jpeg }])
    expect(mail.html).toContain('1. /productos/puertas')
    expect(mail.html).toContain('cid:item-1')
    expect(mail.html).toContain('Cambiar foto &lt;b&gt;')
    expect(mail.html).not.toContain('cid:item-2')
    expect(mail.body).toContain('2. /proyectos')

    expect((await post(base, { Origin: 'https://map.com.ar' })).status).toBe(201)
    expect(sendEmailMock.mock.calls[1][0].images).toEqual([])
    expect(sendEmailMock.mock.calls[1][0].html).not.toContain('/productos/puertas')
  })

  it('rechaza comentarios agrupados sin texto', async () => {
    const res = await post(
      { site: 'map', subject: 'x', items: [{ label: '/', text: '' }] },
      { Origin: 'https://map-testing.bapps.com.ar' },
    )
    expect(res.status).toBe(400)
  })

  it('rechaza una imagen que no es JPEG en base64', async () => {
    const res = await post(
      { site: 'map', subject: 'x', image: 'data:image/svg+xml;base64,PHN2Zz4=' },
      { Origin: 'https://map-testing.bapps.com.ar' },
    )
    expect(res.status).toBe(400)
    expect(sendEmailMock).not.toHaveBeenCalled()
  })

  it('sistemasaida: la revisión de los bocetos le llega solo a Agustín', async () => {
    const res = await post(
      {
        site: 'sistemasaida',
        subject: 'Revisión de los bocetos: 1 me gusta, 0 esto no',
        name: 'Ana',
        items: [{ label: '[ME GUSTA] Servicios', text: 'Sin comentario' }],
      },
      { Origin: 'https://sistemasaida-testing.bapps.com.ar' },
    )

    expect(res.status).toBe(201)
    expect(sendEmailMock).toHaveBeenCalledTimes(1)
    expect(sendEmailMock.mock.calls[0][0]).toMatchObject({ from: 'no_reply@bapps.com.ar', to: 'agus.narvaez@outlook.com' })
    expect(sendEmailMock.mock.calls[0][0].html).toContain('[ME GUSTA] Servicios')
  })

  it('pulso: la revisión de las maquetas llega desde testing y sólo a Agustín', async () => {
    const res = await post(
      {
        site: 'pulso',
        subject: 'Revisión de las maquetas: 0 me gusta, 1 esto no',
        name: 'Cami',
        items: [{ label: '[ESTO NO] PULSO® — maqueta 01 · latido', text: 'Más contraste' }],
      },
      { Origin: 'https://pulso-testing.bapps.com.ar' },
    )

    expect(res.status).toBe(201)
    expect(sendEmailMock.mock.calls[0][0]).toMatchObject({ from: 'no_reply@bapps.com.ar', to: 'agus.narvaez@outlook.com' })
  })

  it('el asunto no lleva saltos de línea', async () => {
    await post({ ...contacto, name: 'Juan\r\nBcc: otro@example.com' })

    expect(sendEmailMock.mock.calls[0][0].subject).not.toMatch(/[\r\n]/)
  })

  it('rechaza sitio desconocido, links fuera del sitio y datos de más', async () => {
    for (const body of [
      { ...contacto, site: 'otro' },
      { ...contacto, link: '//phishing.example' },
      { ...contacto, link: 'https://phishing.example' },
      { ...contacto, message: 'x'.repeat(5001) },
      { ...contacto, fields: Array.from({ length: 21 }, () => ({ label: 'a', value: 'b' })) },
    ]) {
      expect((await post(body)).status).toBe(400)
    }
    expect(sendEmailMock).not.toHaveBeenCalled()
  })

  it('desde testing el aviso le llega sólo a Agustín', async () => {
    const res = await post(contacto, { Origin: 'https://mendez-prop-testing.bapps.com.ar' })

    expect(res.status).toBe(201)
    expect(sendEmailMock.mock.calls[0][0]).toMatchObject({ to: 'agus.narvaez@outlook.com', cc: null })
  })

  it('CORS deja pasar el testing de cada sitio', async () => {
    const res = await request(app)
      .options('/mail/form')
      .set('Origin', 'https://azimap-testing.bapps.com.ar')
      .set('Access-Control-Request-Method', 'POST')

    expect(res.headers['access-control-allow-origin']).toBe('https://azimap-testing.bapps.com.ar')
  })

  it('rechaza el formulario de un sitio mandado desde otro dominio', async () => {
    const res = await post(contacto, { Origin: 'https://veritokillian.ar' })

    expect(res.status).toBe(403)
    expect(sendEmailMock).not.toHaveBeenCalled()
  })

  it('corta después de 5 envíos por IP y vuelve a dejar pasados 10 minutos', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const enviar = () =>
        request(app).post('/mail/form').set('X-Forwarded-For', '10.9.9.9').send(contacto)
      for (let i = 0; i < 5; i++) expect((await enviar()).status).toBe(201)
      expect((await enviar()).status).toBe(429)

      vi.setSystemTime(Date.now() + 10 * 60_000)
      expect((await enviar()).status).toBe(201)
    } finally {
      vi.useRealTimers()
    }
  })

  it('descarta un link que se va del sitio aunque parezca una ruta', async () => {
    const res = await post({ ...contacto, link: '/\\phishing.example' })

    expect(res.status).toBe(201)
    expect(sendEmailMock.mock.calls[0][0].html).not.toContain('Ver publicación')
  })

  it('sin nombre ni mensaje el mail igual se arma', async () => {
    await post({ site: 'mendezprop', subject: 'Consulta', email: 'ana@example.com' })

    const [[aviso], [confirmacion]] = sendEmailMock.mock.calls
    expect(aviso.subject).toBe('Consulta')
    expect(confirmacion.html).toContain('Hola! - Gracias')
  })

  it('devuelve 502 si SES no puede mandar el aviso', async () => {
    sendEmailMock.mockRejectedValue(new MailDeliveryError('SES unavailable'))

    expect((await post(contacto)).status).toBe(502)
  })

  it('si falla sólo la confirmación al visitante, el envío cuenta como hecho', async () => {
    sendEmailMock.mockResolvedValueOnce({ MessageId: 'msg-1' }).mockRejectedValueOnce(new Error('rebote'))

    expect((await post(contacto)).status).toBe(201)
    expect(sendEmailMock).toHaveBeenCalledTimes(2)
  })
})

describe('POST /mail/send con MAIL_API_KEY', () => {
  const payload = { from: 'a@example.com', to: 'b@example.com', subject: 'Hola', message: 'Hola', html: '<p>Hola</p>' }

  beforeEach(() => {
    sendEmailMock.mockReset()
    sendEmailMock.mockResolvedValue({ MessageId: 'msg-2' })
    env.mailApiKey = 'clave-de-prueba'
    return () => {
      env.mailApiKey = ''
    }
  })

  it('sin key o con key incorrecta devuelve 401', async () => {
    expect((await request(app).post('/mail/send').send(payload)).status).toBe(401)
    expect((await request(app).post('/mail/send').set('x-api-key', 'otra').send(payload)).status).toBe(401)
    expect(sendEmailMock).not.toHaveBeenCalled()
  })

  it('con la key manda', async () => {
    const res = await request(app).post('/mail/send').set('x-api-key', 'clave-de-prueba').send(payload)

    expect(res.status).toBe(201)
  })
})
