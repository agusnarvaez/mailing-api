import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Consultas recibidas por sitio y mes, para el reporte mensual del panel (bapps-console, GET /stats/forms).
// ponytail: un JSON en disco con escritura síncrona; alcanza para un proceso y decenas de envíos por día.
// Si algún día hay varias instancias, pasar a una base.
const dir = () => process.env.FORM_STATS_DIR || process.env.STATE_DIRECTORY || ''
const archivo = () => join(dir(), 'form-stats.json')

const leer = () => {
  try {
    return JSON.parse(readFileSync(archivo(), 'utf8'))
  } catch {
    return {}
  }
}

// Mes calendario en Argentina: una consulta del 31 a las 22 h es de ese mes, no del siguiente.
export const mesDe = (fecha = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit' })
    .format(fecha)
    .slice(0, 7)

export const contarConsulta = (site, fecha = new Date()) => {
  if (!dir()) return // sin carpeta de estado (local, tests viejos) no se cuenta
  try {
    const stats = leer()
    const mes = mesDe(fecha)
    stats[mes] ??= {}
    stats[mes][site] = (stats[mes][site] ?? 0) + 1
    mkdirSync(dir(), { recursive: true })
    writeFileSync(`${archivo()}.tmp`, JSON.stringify(stats))
    renameSync(`${archivo()}.tmp`, archivo())
  } catch (err) {
    // Contar es secundario: el mail ya salió.
    console.error('form-stats: no se pudo guardar', err.message)
  }
}

export const consultasDelMes = (mes) => leer()[mes] ?? {}
