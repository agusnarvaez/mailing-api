import request from 'supertest'
import { describe, expect, it } from 'vitest'

import app from '../src/app.js'
import { chunkItems, describeZone, readConfig, total } from '../public/review/lib.js'

describe('GET /review/*', () => {
  it('sirve review.js a cualquier origen, como módulo', async () => {
    const res = await request(app).get('/review/review.js').set('Origin', 'https://sitio-desconocido.example')
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toMatch(/javascript/)
    expect(res.headers['access-control-allow-origin']).toBe('*')
    expect(res.text).toContain("from './lib.js'")
  })

  it('lo que no existe da 404', async () => {
    expect((await request(app).get('/review/nada.js')).status).toBe(404)
  })
})

describe('readConfig', () => {
  it('exige data-site', () => {
    expect(() => readConfig({})).toThrow(/data-site/)
  })

  it('toma la API del origen del script y completa los valores por defecto', () => {
    const c = readConfig({ site: 'pulso' }, 'https://mailing-api-testing.bapps.com.ar/review/review.js')
    expect(c).toMatchObject({ site: 'pulso', api: 'https://mailing-api-testing.bapps.com.ar', side: 'left', what: 'el sitio' })
  })

  it('respeta los data-* que vienen', () => {
    const c = readConfig({ site: 'map', api: 'http://localhost:3000', color: '#C9A24B', side: 'right', what: 'los bocetos' })
    expect(c).toMatchObject({ api: 'http://localhost:3000', color: '#C9A24B', side: 'right', what: 'los bocetos' })
  })
})

describe('describeZone', () => {
  const el = (tagName, textContent, extra = {}) => ({ tagName, textContent, ...extra })

  it('describe la zona, la sección y lo que hay debajo', () => {
    const section = el('SECTION', '', { querySelector: () => ({ innerText: 'Puertas\nde diseño' }) })
    const pick = (x, y) => (x === 150 && y === 125 ? [el('H2', 'Puertas de diseño'), section] : [el('IMG', '', { alt: 'Puerta' })])
    const zone = describeZone({ x: 100, y: 100, w: 100, h: 50 }, { x: 0, y: 500 }, { w: 390, h: 800 }, pick)
    expect(zone).toEqual([
      { label: 'Zona marcada', value: 'x 100, y 600 · 100×50 px (desde arriba de la página)' },
      { label: 'Pantalla', value: '390×800 px (celular)' },
      { label: 'Sección', value: 'Puertas de diseño' },
      { label: 'Qué hay en la zona', value: 'h2: "Puertas de diseño" | Imagen: Puerta' },
    ])
  })

  it('sin texto ni sección lo dice', () => {
    const zone = describeZone({ x: 0, y: 0, w: 10, h: 10 }, { x: 0, y: 0 }, { w: 1280, h: 800 }, () => [el('DIV', '')])
    expect(zone.at(-1).value).toBe('(sin texto: fondo o imagen)')
    expect(zone.find((z) => z.label === 'Sección')).toBeUndefined()
  })
})

describe('chunkItems y total', () => {
  it('parte por cantidad y por tamaño', () => {
    const items = Array.from({ length: 25 }, (_, i) => ({ label: `[ME GUSTA] ${i}`, text: '' }))
    expect(chunkItems(items).map((c) => c.length)).toEqual([20, 5])
    expect(chunkItems(items, 20, 100).every((c) => c.length <= 3)).toBe(true)
  })

  it('cuenta me gusta y esto no', () => {
    expect(total([{ label: '[ME GUSTA] a' }, { label: '[ESTO NO] b' }, { label: '[ESTO NO] c' }])).toBe('1 me gusta, 2 esto no')
  })
})
