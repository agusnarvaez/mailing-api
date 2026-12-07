// Lógica pura de la herramienta de revisión (sin DOM real): la usan review.js y los tests de tests/review.test.js.

// Configuración desde los data-* del <script>. Sólo `site` es obligatorio; el resto tiene valores por defecto.
export function readConfig(data = {}, scriptUrl = '') {
  if (!data.site) throw new Error('review.js: falta data-site en el <script>')
  return {
    site: data.site,
    api: data.api || (scriptUrl ? new URL(scriptUrl).origin : ''),
    color: data.color || '#1A1A1A', // botones, bordes y "me gusta"
    on: data.on || '#FFFFFF', // texto sobre `color`
    ink: data.ink || '#1A1A1A', // texto de los paneles
    bg: data.bg || '#FFFFFF', // fondo de la captura
    font: data.font || 'system-ui, sans-serif',
    side: data.side === 'right' ? 'right' : 'left',
    what: data.what || 'el sitio', // "Revisión de el sitio" → "Revisión de los bocetos", etc.
  }
}

const TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'P', 'A', 'BUTTON', 'IMG', 'LI', 'LABEL', 'SPAN', 'DT', 'DD', 'FIGCAPTION'])

// Describe lo que hay debajo de la zona marcada (los renglones del mail).
export function describeZone(rect, scroll, view, pick) {
  const cx = rect.x + rect.w / 2
  const cy = rect.y + rect.h / 2
  // Muestras en el centro y las esquinas de la zona.
  const points = [
    [cx, cy],
    [rect.x + 4, rect.y + 4],
    [rect.x + rect.w - 4, rect.y + 4],
    [rect.x + 4, rect.y + rect.h - 4],
    [rect.x + rect.w - 4, rect.y + rect.h - 4],
  ]
  const texts = []
  for (const [x, y] of points) {
    const el = pick(x, y).find((e) => TAGS.has(e.tagName))
    const t = el ? label(el) : ''
    if (t && !texts.includes(t)) texts.push(t)
  }
  const section = pick(cx, cy).find((e) => ['SECTION', 'HEADER', 'FOOTER'].includes(e.tagName))
  // innerText respeta los <br> del título ("Puertas<br>de diseño" → "Puertas de diseño"); textContent los pega.
  const h = section?.querySelector('h1, h2')
  const heading = (h?.innerText ?? h?.textContent)?.trim().replace(/\s+/g, ' ').slice(0, 80)
  return [
    {
      label: 'Zona marcada',
      value: `x ${Math.round(rect.x + scroll.x)}, y ${Math.round(rect.y + scroll.y)} · ${Math.round(rect.w)}×${Math.round(rect.h)} px (desde arriba de la página)`,
    },
    { label: 'Pantalla', value: `${view.w}×${view.h} px${view.w < 768 ? ' (celular)' : ''}` },
    ...(heading ? [{ label: 'Sección', value: heading }] : []),
    { label: 'Qué hay en la zona', value: texts.slice(0, 4).join(' | ') || '(sin texto: fondo o imagen)' },
  ]
}

function label(el) {
  if (el.tagName === 'IMG') return `Imagen: ${el.alt || '(sin alt)'}`
  const t = (el.textContent ?? '').trim().replace(/\s+/g, ' ')
  return t ? `${el.tagName.toLowerCase()}: "${t.slice(0, 90)}${t.length > 90 ? '…' : ''}"` : ''
}

// Parte la revisión en envíos que entren en /mail/form: hasta 20 marcas y ~800 KB por pedido (el body admite 1 MB).
export function chunkItems(items, maxItems = 20, maxBytes = 800_000) {
  const chunks = []
  let current = []
  let size = 0
  for (const it of items) {
    const s = JSON.stringify(it).length
    if (current.length && (current.length >= maxItems || size + s > maxBytes)) {
      chunks.push(current)
      current = []
      size = 0
    }
    current.push(it)
    size += s
  }
  if (current.length) chunks.push(current)
  return chunks
}

export const total = (items) => {
  const no = items.filter((i) => i.label.startsWith('[ESTO NO]')).length
  return `${items.length - no} me gusta, ${no} esto no`
}
