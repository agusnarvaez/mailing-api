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

export const reportError = (error, req) =>
  Sentry.captureException(error, { tags: { method: req.method, path: req.path } })
