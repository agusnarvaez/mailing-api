import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sendEmailMock = vi.hoisted(() => vi.fn())
vi.mock('../src/services/mailService.js', () => ({ sendEmail: sendEmailMock }))

import app from '../src/app.js'
import { env } from '../src/config/env.js'
import { contarConsulta, mesDe } from '../src/services/formStats.js'

const token = 'token-falso-de-stats'
let dir
let ip = 0
const enviar = (origin) =>
  request(app)
    .post('/mail/form')
    .set('X-Forwarded-For', `10.9.0.${++ip}`)
    .set('Origin', origin)
    .send({ site: 'mendezprop', subject: 'Consulta', name: 'Juan', email: 'juan@example.com', message: 'Hola' })
const stats = (month, auth = `Bearer ${token}`) =>
  request(app).get(`/stats/forms?month=${month}`).set('Authorization', auth)

describe('conteo de consultas y GET /stats/forms', () => {
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'form-stats-'))
    process.env.FORM_STATS_DIR = dir
    env.statsToken = token
    sendEmailMock.mockReset()
    sendEmailMock.mockResolvedValue({ MessageId: 'msg-1' })
  })
  afterEach(() => {
    delete process.env.FORM_STATS_DIR
    env.statsToken = ''
    rmSync(dir, { recursive: true, force: true })
  })

  it('cuenta las consultas de prod por sitio y mes; las de testing no', async () => {
    await enviar('https://mendezprop.com.ar')
    await enviar('https://mendezprop.com.ar')
    await enviar('https://mendez-prop-testing.bapps.com.ar')

    const res = await stats(mesDe())
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ month: mesDe(), sites: { mendezprop: 2 } })
    expect(res.body.hosts.mendezprop).toContain('mendezprop.com.ar')
    expect(res.body.hosts.bodach).toBeDefined()
  })

  it('si el mail falla, no cuenta', async () => {
    sendEmailMock.mockRejectedValue(new Error('SES caído'))
    await enviar('https://mendezprop.com.ar')

    expect((await stats(mesDe())).body.sites).toEqual({})
  })

  it('el mes es el de Argentina: el 31 a las 22 h no pasa al mes siguiente', () => {
    expect(mesDe(new Date('2027-01-01T00:30:00Z'))).toBe('2026-12')
    contarConsulta('bodach', new Date('2027-01-01T00:30:00Z'))
    contarConsulta('bodach', new Date('2027-01-01T04:00:00Z'))
    return Promise.all([stats('2026-12'), stats('2027-01')]).then(([dic, ene]) => {
      expect(dic.body.sites).toEqual({ bodach: 1 })
      expect(ene.body.sites).toEqual({ bodach: 1 })
    })
  })

  it('sin token, con token equivocado o sin STATS_TOKEN configurado: 401', async () => {
    expect((await request(app).get('/stats/forms?month=2026-12')).status).toBe(401)
    expect((await stats('2026-12', 'Bearer otro')).status).toBe(401)
    env.statsToken = ''
    expect((await stats('2026-12', 'Bearer ')).status).toBe(401)
  })

  it('month mal formado: 400', async () => {
    expect((await stats('2026-13')).status).toBe(400)
    expect((await stats('diciembre')).status).toBe(400)
    expect((await request(app).get('/stats/forms').set('Authorization', `Bearer ${token}`)).status).toBe(400)
  })

  it('si no puede guardar el conteo, el envío igual sale bien', async () => {
    const archivo = join(dir, 'no-es-carpeta')
    writeFileSync(archivo, '')
    process.env.FORM_STATS_DIR = archivo
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect((await enviar('https://mendezprop.com.ar')).status).toBe(201)
    expect(error).toHaveBeenCalledWith('form-stats: no se pudo guardar', expect.any(String))
    error.mockRestore()
  })
})
