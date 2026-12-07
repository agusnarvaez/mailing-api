import express from 'express'
import { timingSafeEqual } from 'node:crypto'

import { env } from '../config/env.js'
import { consultasDelMes } from '../services/formStats.js'

const router = express.Router()

const iguales = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

// Solo lectura, con token propio (no la MAIL_API_KEY): lo usa el worker de bapps-console el día 4.
router.get('/forms', (req, res) => {
  const token = (req.get('authorization') ?? '').replace(/^Bearer /, '')
  if (!env.statsToken || !iguales(token, env.statsToken)) {
    return res.status(401).json({ error: 'Token inválido', code: 'UNAUTHORIZED' })
  }
  const month = String(req.query.month ?? '')
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: 'month tiene que ser AAAA-MM', code: 'VALIDATION_ERROR' })
  }
  res.json({ month, sites: consultasDelMes(month) })
})

export default router
