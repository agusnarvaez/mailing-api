import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// El deploy (deploy/instalar_ci.sh) deja el commit en GIT_SHA, en la raíz de la app: /health lo devuelve y así el CI
// verifica que lo que responde es lo que acaba de subir.
export const readCommit = (dir = process.cwd()) => {
  try {
    return readFileSync(join(dir, 'GIT_SHA'), 'utf8').trim() || 'desconocido'
  } catch {
    return 'desconocido'
  }
}
