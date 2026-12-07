// Herramienta de revisión de diseño: el cliente marca zonas de la página, vota "me gusta / esto no", comenta y manda
// todo por mail (POST /mail/form) con una captura de cada zona. Única fuente: la usan todos los proyectos así:
//
//   <script type="module" src="https://mailing-api.bapps.com.ar/review/review.js" data-site="map"></script>
//
// data-*: site (obligatorio, una clave de src/config/sites.js), color, on, ink, bg, font, side (left|right), what, api.
// Ver readConfig en lib.js. Sólo va en testing: nunca en prod.
import { readConfig, describeZone, chunkItems, total } from './lib.js'

const tag = [...document.scripts].find((s) => s.src === import.meta.url)
const cfg = readConfig(tag?.dataset, import.meta.url)

const ic = (p, rot = '') =>
  `<svg aria-hidden="true"${rot} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`
const THUMB = '<path d="M7 11v9H3v-9z"></path><path d="M7 11l4-8a3 3 0 0 1 3 3v3h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"></path>'
const I = {
  up: ic(THUMB),
  down: ic(THUMB, ' style="transform:rotate(180deg)"'),
  pen: ic('<path d="M4 20l1-5L16 4l4 4L9 19z"></path>'),
  plus: ic('<path d="M12 5v14M5 12h14"></path>'),
  send: ic('<path d="M3 11l18-8-8 18-2-8z"></path>'),
  x: ic('<path d="M6 6l12 12M18 6L6 18"></path>'),
  ok: ic('<path d="M4 12l6 6L20 6"></path>'),
  undo: ic('<path d="M9 7L4 12l5 5"></path><path d="M4 12h11a5 5 0 0 1 0 10"></path>'),
  bin: ic('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"></path>'),
  copy: ic('<rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M4 16V4h12"></path>'),
}

const CSS = `
#rv{--c:${cfg.color};--on:${cfg.on};--ink:${cfg.ink};font:16px/1.4 ${cfg.font};color:var(--ink)}
#rv [hidden]{display:none!important}
#rv button{min-height:44px;display:inline-flex;align-items:center;gap:8px;border-radius:6px;font:inherit;font-weight:600;cursor:pointer}
#rv button:disabled{opacity:.45;cursor:not-allowed}
#rv button:focus-visible,#rv .rv-votes label:has(:focus-visible){outline:3px solid var(--c);outline-offset:3px}
#rv .rv-fab{position:fixed;${cfg.side}:16px;bottom:16px;z-index:9998;background:var(--c);color:var(--on);padding:12px 16px;border:0;box-shadow:0 4px 16px rgb(0 0 0/.5)}
#rv .rv-bar,#rv .rv-panel{position:fixed;z-index:10000;width:min(340px,calc(100vw - 32px));background:#fff;padding:14px 16px;box-shadow:0 8px 32px rgb(0 0 0/.5);display:grid;gap:10px;border-radius:6px;max-height:calc(100vh - 32px);overflow:auto}
#rv .rv-bar,#rv .rv-panel-corner{${cfg.side}:16px;bottom:16px;border-top:4px solid var(--c)}
#rv p{margin:0}
#rv .rv-title{font-weight:600}
#rv label{display:grid;gap:4px;font-weight:600}
#rv input,#rv textarea{font:inherit;font-weight:400;border:1px solid #6B6B6B;border-radius:6px;padding:6px 8px;color:var(--ink);background:#fff;min-height:48px}
#rv .rv-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
#rv .rv-actions button,#rv .rv-copy{padding:8px 12px;border:1px solid var(--ink);background:#fff;color:var(--ink)}
#rv .rv-actions .rv-primary{background:var(--c);border-color:var(--c);color:var(--on)}
#rv .rv-actions .rv-link{border-color:transparent;text-decoration:underline}
#rv .rv-status{font-size:16px;display:flex;align-items:center;gap:8px}
#rv .rv-status:empty{display:none}
#rv .rv-spin{width:14px;height:14px;border:2px solid #ccc;border-top-color:var(--ink);border-radius:50%;animation:rv-spin .8s linear infinite;flex:none}
@keyframes rv-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){#rv .rv-spin{animation-duration:3s}}
#rv .rv-layer{position:fixed;inset:0;z-index:9999;cursor:crosshair;background:rgb(0 0 0/.25);touch-action:none}
#rv .rv-hint{position:fixed;top:12px;left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;padding:8px 12px;pointer-events:none}
#rv .rv-box{position:fixed;border:2px dashed #ff3b6b;background:rgb(255 59 107/.12);pointer-events:none}
#rv .rv-exit{position:fixed;${cfg.side}:16px;bottom:16px;padding:0 16px;border:0;background:var(--ink);color:#fff}
#rv .rv-votes{border:0;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
#rv .rv-votes legend{font-weight:600;padding:0 0 8px}
#rv .rv-votes label{display:flex;align-items:center;gap:8px;min-height:52px;padding:0 12px;border:2px solid #6B6B6B;border-radius:6px;cursor:pointer}
#rv .rv-votes input{position:absolute;opacity:0;min-height:0}
#rv .rv-votes label:has([value=si]:checked){background:var(--c);border-color:var(--c);color:var(--on)}
#rv .rv-votes label:has([value=no]:checked){background:#A32A1E;border-color:#A32A1E;color:#fff}
#rv .rv-dialog{margin:auto;width:min(360px,calc(100vw - 32px));border:0;border-top:4px solid var(--c);border-radius:6px;padding:20px;background:#fff;color:var(--ink);box-shadow:0 12px 48px rgb(0 0 0/.6)}
#rv .rv-dialog::backdrop{background:rgb(0 0 0/.55)}
#rv .rv-dialog form{display:grid;gap:10px}
#rv .rv-dialog-icon{font-size:28px;line-height:1;color:var(--c)}
`

const HTML = `<div id="rv" hidden>
<style>${CSS}</style>
<button id="rv-start" type="button" class="rv-fab">${I.pen}Iniciar revisión</button>
<div id="rv-bar" class="rv-bar" hidden>
  <p><strong id="rv-n">0</strong> <span id="rv-n-label">marcas</span> en esta revisión</p>
  <div class="rv-actions">
    <button type="button" id="rv-mark" class="rv-primary">${I.plus}Marcar zona</button>
    <button type="button" id="rv-send">${I.send}Enviar revisión</button>
    <button type="button" id="rv-undo" class="rv-link">${I.undo}Borrar la última</button>
    <button type="button" id="rv-discard" class="rv-link">${I.bin}Descartar</button>
  </div>
  <p id="rv-bar-status" class="rv-status" role="status"></p>
</div>
<div id="rv-layer" class="rv-layer" hidden>
  <p class="rv-hint">Arrastrá o tocá para marcar una zona</p>
  <div id="rv-box" class="rv-box" hidden></div>
  <button type="button" id="rv-exit" class="rv-exit">${I.x}Salir</button>
</div>
<form id="rv-form" class="rv-panel" hidden>
  <fieldset class="rv-votes"><legend>¿Qué te parece esta zona?</legend>
    <label><input type="radio" name="vote" value="si" required />${I.up}Esto me gusta</label>
    <label><input type="radio" name="vote" value="no" required />${I.down}Esto no</label>
  </fieldset>
  <label><span id="rv-text-label">Comentario (opcional)</span><textarea name="text" rows="3" maxlength="1500"></textarea></label>
  <div class="rv-actions">
    <button type="button" data-cancel>${I.x}Cancelar</button>
    <button type="submit" class="rv-primary">${I.ok}Guardar</button>
  </div>
  <p class="rv-status" role="status"></p>
</form>
<dialog id="rv-dialog" class="rv-dialog">
  <form method="dialog">
    <p id="rv-dialog-icon" class="rv-dialog-icon" aria-hidden="true"></p>
    <p id="rv-dialog-title" class="rv-title"></p>
    <p id="rv-dialog-text"></p>
    <div class="rv-actions">
      <button value="cancel" id="rv-dialog-cancel">${I.x}<span>Cancelar</span></button>
      <button value="ok" id="rv-dialog-ok" class="rv-primary">${I.ok}<span>Aceptar</span></button>
    </div>
  </form>
</dialog>
<form id="rv-send-form" class="rv-panel rv-panel-corner" hidden>
  <p class="rv-title">Enviar <span id="rv-send-n"></span></p>
  <label>Tu nombre <input name="name" required maxlength="60" autocomplete="name" /></label>
  <div class="rv-actions">
    <button type="button" data-cancel>${I.x}Cancelar</button>
    <button type="submit" class="rv-primary">${I.send}Enviar</button>
  </div>
  <p class="rv-status" role="status"></p>
  <button type="button" id="rv-copy" class="rv-copy" hidden>${I.copy}Copiar la revisión</button>
</form>
</div>`

document.body.insertAdjacentHTML('beforeend', HTML)

const $ = (id) => document.getElementById(id)
const root = $('rv')
const start = $('rv-start')
const bar = $('rv-bar')
const layer = $('rv-layer')
const box = $('rv-box')
const form = $('rv-form')
const sendForm = $('rv-send-form')
const barStatus = $('rv-bar-status')
const nameInput = sendForm.elements.namedItem('name')
const textInput = form.elements.namedItem('text')
root.hidden = false

// ---------- estado (en el navegador, para sobrevivir a la navegación entre páginas) ----------
const KEY = `${cfg.site}-rv-session`
const NAME = `${cfg.site}-rv-name`
let session = { active: false, items: [] }
let memoryOnly = false
try {
  session = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? session
  nameInput.value = localStorage.getItem(NAME) ?? ''
} catch {}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(session))
    memoryOnly = false
  } catch {
    memoryOnly = true // sin espacio: la revisión vive sólo en esta pestaña hasta enviarla
  }
}

// ---------- "ocupado": bloquea los botones y muestra el loader (evita envíos repetidos) ----------
let busy = false
const say = (el, msg, spinning = false) => {
  el.innerHTML = ''
  if (spinning) el.append(Object.assign(document.createElement('span'), { className: 'rv-spin' }))
  if (msg) el.append(msg)
}
const setBusy = (on) => {
  busy = on
  root.querySelectorAll('button').forEach((b) => (b.disabled = on))
}
const marks = (n) => `${n} ${n === 1 ? 'marca' : 'marcas'}`

const render = () => {
  const n = session.items.length
  start.hidden = session.active
  bar.hidden = !session.active || !form.hidden || !sendForm.hidden || !layer.hidden
  $('rv-n').textContent = String(n)
  $('rv-n-label').textContent = n === 1 ? 'marca' : 'marcas'
  $('rv-send').disabled = $('rv-undo').disabled = busy || n === 0
  if (memoryOnly && !busy) say(barStatus, 'Ojo: no se pudo guardar en el navegador. Enviá antes de cambiar de página.')
}

// ---------- marcar zona ----------
let from = null
let rect = { x: 0, y: 0, w: 0, h: 0 }

const vote = () => form.elements.namedItem('vote').value
// "Esto no" pide decir qué cambiar; "Me gusta" puede ir sin comentario.
const needText = () => {
  textInput.required = vote() === 'no'
  $('rv-text-label').textContent = vote() === 'no' ? '¿Qué cambiarías?' : 'Comentario (opcional)'
}
form.addEventListener('change', needText)

const closeMarking = () => {
  layer.style.pointerEvents = ''
  layer.hidden = true
  box.hidden = true
  form.hidden = true
  form.reset()
  needText()
  say(form.querySelector('.rv-status'), '')
  from = null
  render()
}
$('rv-exit').addEventListener('click', closeMarking)
$('rv-exit').addEventListener('pointerdown', (e) => e.stopPropagation())
$('rv-undo').addEventListener('click', () => {
  session.items.pop()
  save()
  say(barStatus, 'Se borró la última marca.')
  render()
})
$('rv-copy').addEventListener('click', async () => {
  const t = [`Revisión de ${cfg.what}: ${total(session.items)}`, ...session.items.map((i) => i.label + '\n' + i.text)].join('\n\n')
  const st = sendForm.querySelector('.rv-status')
  try {
    await navigator.clipboard.writeText(t)
    say(st, 'Copiada. Pegala en WhatsApp (va sin las fotos).')
  } catch {
    say(st, 'No se pudo copiar.')
  }
})

start.addEventListener('click', () => {
  session = { active: true, items: [] }
  save()
  render()
})
$('rv-mark').addEventListener('click', () => {
  say(barStatus, '')
  layer.hidden = false
  render()
})
$('rv-discard').addEventListener('click', async () => {
  const n = session.items.length
  if (n && !(await modal({ icon: '!', title: '¿Descartar la revisión?', text: `Se borran ${marks(n)} sin enviar.`, ok: 'Descartar', cancel: 'Seguir revisando' })))
    return
  session = { active: false, items: [] }
  save()
  say(barStatus, '')
  render()
})
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || busy) return
  if (!sendForm.hidden) sendForm.hidden = true
  closeMarking()
})
form.querySelector('[data-cancel]').addEventListener('click', closeMarking)

layer.addEventListener('pointerdown', (e) => {
  from = { x: e.clientX, y: e.clientY }
  rect = { x: from.x, y: from.y, w: 0, h: 0 }
  layer.setPointerCapture(e.pointerId)
  box.hidden = false
  Object.assign(box.style, { left: `${from.x}px`, top: `${from.y}px`, width: '0px', height: '0px' })
})
layer.addEventListener('pointermove', (e) => {
  if (!from) return
  rect = { x: Math.min(from.x, e.clientX), y: Math.min(from.y, e.clientY), w: Math.abs(e.clientX - from.x), h: Math.abs(e.clientY - from.y) }
  Object.assign(box.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` })
})
layer.addEventListener('pointerup', (e) => {
  if (!from) return
  // Un toque sin arrastrar marca un punto: zona chica alrededor.
  if (rect.w < 8 || rect.h < 8) rect = { x: e.clientX - 20, y: e.clientY - 20, w: 40, h: 40 }
  from = null
  layer.style.pointerEvents = 'none' // deja leer los elementos de abajo y escribir en el form
  form.hidden = false
  const top = rect.y + rect.h + 12
  form.style.left = `${Math.max(16, Math.min(rect.x, innerWidth - form.offsetWidth - 16))}px`
  form.style.top = `${top + form.offsetHeight > innerHeight ? Math.max(16, rect.y - form.offsetHeight - 12) : top}px`
  form.querySelector('input[name=vote]').focus()
})

// ---------- captura de la zona ----------
// La librería se baja recién al marcar. Sólo se dibujan las fotos que caen en la zona (las demás van como pixel
// vacío, sin mover el layout). Si algo falla, la marca se guarda sin foto.
const assetPath = (u) => {
  try {
    return new URL(u, location.href).pathname
  } catch {
    return u
  }
}
async function capture(r) {
  try {
    const { domToCanvas } = await import('./modern-screenshot.js')
    const M = 24
    const zx = Math.max(0, r.x - M)
    const zy = Math.max(0, r.y - M)
    const zw = Math.min(innerWidth - zx, r.w + 2 * M)
    const zh = Math.min(innerHeight - zy, r.h + 2 * M)
    const doc = document.documentElement
    const inZone = new Set(
      [...document.images]
        .filter((img) => {
          const b = img.getBoundingClientRect()
          return b.right > zx && b.left < zx + zw && b.bottom > zy && b.top < zy + zh
        })
        .map((img) => assetPath(img.currentSrc || img.src)),
    )
    const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
    const page = await domToCanvas(doc, {
      scale: 1,
      backgroundColor: cfg.bg,
      width: doc.scrollWidth,
      height: doc.scrollHeight,
      filter: (n) => n !== root,
      // La misma foto llega con distintos tamaños (srcset): se compara por la ruta del asset, sin la query.
      fetchFn: async (url) => (/^https?:/.test(url) && !inZone.has(assetPath(url)) && !/\.woff2/.test(url) ? BLANK : false),
      timeout: 3000,
    })
    // Más chica que una captura suelta: entran varias por mail (el body de la API admite 1 MB).
    const k = Math.min(1, 900 / zw)
    const out = document.createElement('canvas')
    out.width = Math.round(zw * k)
    out.height = Math.round(zh * k)
    out.getContext('2d').drawImage(page, zx + scrollX, zy + scrollY, zw, zh, 0, 0, out.width, out.height)
    for (const q of [0.72, 0.55, 0.4]) {
      const url = out.toDataURL('image/jpeg', q)
      if (url.length < 250_000) return url
    }
    return null
  } catch {
    return null
  }
}

// ---------- guardar una marca ----------
form.addEventListener('submit', async (e) => {
  e.preventDefault()
  if (busy) return
  const status = form.querySelector('.rv-status')
  const zone = describeZone(rect, { x: scrollX, y: scrollY }, { w: innerWidth, h: innerHeight }, (x, y) =>
    document.elementsFromPoint(x, y).filter((el) => !root.contains(el)),
  )
  setBusy(true)
  say(status, 'Guardando la captura de la zona…', true)
  const image = await capture(rect)
  const section = zone.find((z) => z.label === 'Sección')?.value
  session.items.push({
    label: `${vote() === 'no' ? '[ESTO NO]' : '[ME GUSTA]'} ${document.title}${section ? ` · ${section}` : ''}`.slice(0, 150),
    text: [textInput.value.trim() || 'Sin comentario', `Página: ${location.pathname}`, '', ...zone.map((z) => `${z.label}: ${z.value}`)]
      .join('\n')
      .slice(0, 2000),
    ...(image && { image }),
  })
  save()
  setBusy(false)
  closeMarking()
  say(barStatus, `Marca ${session.items.length} guardada${image ? '' : ' (sin foto)'}.`)
  render()
})

// ---------- enviar la revisión ----------
$('rv-send').addEventListener('click', () => {
  $('rv-send-n').textContent = marks(session.items.length)
  sendForm.hidden = false
  say(sendForm.querySelector('.rv-status'), '')
  render()
  nameInput.focus()
})
sendForm.querySelector('[data-cancel]').addEventListener('click', () => {
  sendForm.hidden = true
  render()
})
sendForm.addEventListener('submit', async (e) => {
  e.preventDefault()
  if (busy || !session.items.length) return
  const status = sendForm.querySelector('.rv-status')
  const name = nameInput.value.trim()
  try {
    localStorage.setItem(NAME, name)
  } catch {}
  const chunks = chunkItems(session.items)
  setBusy(true)
  try {
    for (const [i, chunk] of chunks.entries()) {
      say(status, chunks.length > 1 ? `Enviando parte ${i + 1} de ${chunks.length}…` : 'Enviando la revisión…', true)
      const part = chunks.length > 1 ? ` (parte ${i + 1}/${chunks.length})` : ''
      const res = await fetch(`${cfg.api}/mail/form`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          site: cfg.site,
          subject: `Revisión de ${cfg.what}: ${total(chunk)}${part}`,
          name,
          fields: [
            { label: 'Pantalla', value: `${innerWidth}×${innerHeight} px${innerWidth < 768 ? ' (celular)' : ''}` },
            { label: 'Navegador', value: navigator.userAgent.slice(0, 200) },
          ],
          items: chunk,
        }),
        signal: AbortSignal.timeout(30000),
      })
      if (!res.ok) throw new Error(String(res.status))
      // Lo enviado sale de la revisión: si falla una parte, reintentar no repite lo que ya llegó.
      session.items = session.items.slice(chunk.length)
      save()
    }
    session = { active: false, items: [] }
    save()
    setBusy(false)
    sendForm.hidden = true
    render()
    say(barStatus, '')
    await modal({ icon: '✓', title: '¡Revisión enviada!', text: 'Gracias. Tus marcas ya llegaron por mail.', ok: 'Listo' })
  } catch {
    setBusy(false)
    say(status, 'No se pudo enviar. Tus marcas siguen guardadas: probá de nuevo o copialas.')
    $('rv-copy').hidden = false
    render()
  }
})

// Modal propio (<dialog>): con `cancel` es una confirmación y devuelve true si se acepta; sin él, un aviso.
function modal(o) {
  const d = $('rv-dialog')
  $('rv-dialog-icon').textContent = o.icon
  $('rv-dialog-title').textContent = o.title
  $('rv-dialog-text').textContent = o.text
  $('rv-dialog-ok').querySelector('span').textContent = o.ok
  const cancel = $('rv-dialog-cancel')
  cancel.hidden = !o.cancel
  cancel.querySelector('span').textContent = o.cancel ?? ''
  d.returnValue = ''
  d.showModal()
  $('rv-dialog-ok').focus()
  return new Promise((resolve) => d.addEventListener('close', () => resolve(d.returnValue === 'ok'), { once: true }))
}

render()
