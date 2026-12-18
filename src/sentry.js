import * as Sentry from '@sentry/node'

// Error tracking en GlitchTip (bapps-console Fase 7, docs/decisiones/005-error-tracking.md). Sin SENTRY_DSN no hace
// nada. Solo errores (sin tracing) y solo los 5xx que pasan por errorHandler.
// ponytail: sin la instrumentación automática de OpenTelemetry; sumarla si hace falta ver tiempos por request.

// Los formularios traen nombre, mail y teléfono: el evento sale solo con la URL y el stack.
export const scrub = (event) => {
  if (event.request) {
    delete event.request.data
    delete event.request.headers
    delete event.request.cookies
    delete event.request.query_string
  }
  delete event.user
  return event
}

export const initSentry = (env = process.env, release) => {
  if (!env.SENTRY_DSN) return false
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT || 'prod',
    release,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    defaultIntegrations: false,
    integrations: [Sentry.onUncaughtExceptionIntegration(), Sentry.onUnhandledRejectionIntegration()],
    beforeSend: scrub,
  })
  return true
}

// Los nombres que lee la Bandeja de bapps-console (glitchtip/errors.ts, peticion()). La URL va sin query: puede traer datos.
export const reportError = (error, req, status = 500) =>
  Sentry.captureException(error, {
    tags: {
      'http.method': String(req.method ?? ''),
      url: String(req.originalUrl ?? req.url ?? '').split(/[?#]/)[0].slice(0, 200),
      'http.status_code': String(status),
    },
  })
