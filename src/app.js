// Importo express
import express from 'express'
import { fileURLToPath } from 'node:url'

// Utilizo el módulo de morgan para registrar solicitudes HTTP en la consola
import morgan from 'morgan'

// Utilizo el módulo de cors para permitir solicitudes de otros dominios
import cors from 'cors'

// ##### Importo rutas de la API #####
import mailRoutes from './routes/mail.routes.js'
import statsRoutes from './routes/stats.routes.js'
import { env, normalizeRequestOrigin } from './config/env.js'
import { SITES } from './config/sites.js'
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js'
import { readCommit } from './config/commit.js'

// Inicializo la aplicación
const app = express()

// Además de CORS_ALLOWED_ORIGINS, cada sitio de src/config/sites.js (prod y testing) puede llamar a la API.
const allowedOrigins = new Set([
  ...env.corsOrigins,
  ...Object.values(SITES).flatMap((site) => [...site.origins, site.testing]),
])

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      callback(null, true)
      return
    }

    const normalizedOrigin = normalizeRequestOrigin(origin)

    if (allowedOrigins.has(normalizedOrigin)) {
      callback(null, true)
      return
    }

    callback(new Error(`Origin not allowed by CORS: ${origin}`))
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'x-csrf-token', 'x-api-key'],
}

// ### Inicializo middlewares ###

// Configuro el puerto
app.set('port', env.port)
// nginx (VPS) adelante: req.ip tiene que ser la IP del visitante para el rate limit
app.set('trust proxy', 1)

// Herramienta de revisión de diseño (public/review/): JS público que cualquier sitio carga como módulo, por eso va
// antes del CORS con lista de orígenes. Quién puede mandar el mail lo sigue decidiendo /mail/form.
app.use(
  '/review',
  express.static(fileURLToPath(new URL('../public/review', import.meta.url)), {
    maxAge: '5m', // un arreglo llega a todos los sitios en minutos
    setHeaders: (res) => res.set({ 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }),
  }),
)

// Para que el servidor entienda cors
app.use(cors(corsOptions))
app.options('*', cors(corsOptions))
app.use(morgan('dev')) // Mensaje formateado como dev
app.use(express.json({ limit: '1mb' })) // Para que el servidor entienda json

// Rutas de la API
const commit = readCommit()
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', commit })
})

app.use('/mail', mailRoutes)
app.use('/stats', statsRoutes)
app.use(notFoundHandler)
app.use(errorHandler)

export default app
