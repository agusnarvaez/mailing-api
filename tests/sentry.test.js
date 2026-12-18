import { beforeEach, describe, expect, it, vi } from 'vitest'

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  onUncaughtExceptionIntegration: vi.fn(() => 'uncaught'),
  onUnhandledRejectionIntegration: vi.fn(() => 'unhandled'),
}))
vi.mock('@sentry/node', () => sentry)

import { initSentry, scrub } from '../src/sentry.js'
import { errorHandler } from '../src/middlewares/errorHandler.js'

const res = () => {
  const r = { headersSent: false }
  r.status = vi.fn(() => r)
  r.json = vi.fn(() => r)
  return r
}
const req = { originalUrl: '/mail/form', path: '/mail/form', method: 'POST', body: { email: 'juan@example.com' } }

describe('error tracking (GlitchTip, Fase 7)', () => {
  beforeEach(() => {
    Object.values(sentry).forEach((f) => f.mockClear())
  })

  it('sin SENTRY_DSN no inicializa nada', () => {
    expect(initSentry({})).toBe(false)
    expect(sentry.init).not.toHaveBeenCalled()
  })

  it('con SENTRY_DSN inicializa sin PII ni tracing, con el entorno y el commit', () => {
    expect(initSentry({ SENTRY_DSN: 'http://k@127.0.0.1:8090/1', SENTRY_ENVIRONMENT: 'testing' }, 'abc123')).toBe(true)
    const opts = sentry.init.mock.calls[0][0]
    expect(opts).toMatchObject({ dsn: 'http://k@127.0.0.1:8090/1', environment: 'testing', release: 'abc123', sendDefaultPii: false, tracesSampleRate: 0, defaultIntegrations: false })
    expect(opts.beforeSend).toBe(scrub)
  })

  it('el evento sale sin body, headers, cookies, query ni usuario (los formularios traen datos personales)', () => {
    const e = scrub({ request: { url: '/mail/form', data: { email: 'x@y.z' }, headers: { cookie: 'a' }, cookies: { a: 1 }, query_string: 'e=x' }, user: { ip_address: '1.2.3.4' } })
    expect(e).toEqual({ request: { url: '/mail/form' } })
    expect(scrub({ message: 'sin request' })).toEqual({ message: 'sin request' })
  })

  it('sin SENTRY_ENVIRONMENT el entorno es prod', () => {
    initSentry({ SENTRY_DSN: 'http://k@127.0.0.1:8090/1' })
    expect(sentry.init.mock.calls[0][0].environment).toBe('prod')
  })

  it('un 500 se reporta y un 4xx no', () => {
    errorHandler(new Error('se rompió SES'), req, res(), vi.fn())
    expect(sentry.captureException).toHaveBeenCalledTimes(1)
    const err = Object.assign(new Error('falta subject'), { statusCode: 400 })
    errorHandler(err, req, res(), vi.fn())
    expect(sentry.captureException).toHaveBeenCalledTimes(1)
  })

  it('el 500 lleva la petición, sin query, con los tags que lee la Bandeja', () => {
    errorHandler(new Error('x'), { ...req, originalUrl: '/mail/form?email=juan@example.com' }, res(), vi.fn())
    expect(sentry.captureException.mock.calls.at(-1)[1].tags).toEqual({ 'http.method': 'POST', url: '/mail/form', 'http.status_code': '500' })
  })
})
