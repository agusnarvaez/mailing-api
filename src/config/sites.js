// Cada sitio manda sólo datos a /mail/form: el remitente, a quién le llega y cómo se ve el mail se definen acá.
// Así nadie puede usar la API para mandar HTML propio ni elegir remitente o destinatario.
// Desde `testing` el aviso le llega sólo a Agustín, para que las pruebas no le lleguen al cliente.
export const CC_AGUS = 'agus.narvaez@outlook.com'

export const SITES = {
  mendezprop: {
    from: 'no_reply@mendezprop.com.ar',
    to: 'mendezprop.inmobiliaria@gmail.com',
    cc: CC_AGUS,
    url: 'https://mendezprop.com.ar',
    testing: 'https://mendez-prop-testing.bapps.com.ar',
    origins: ['https://mendezprop.com.ar', 'https://www.mendezprop.com.ar'],
    greeting: 'Hola!',
    confirm: true,
    colors: { bg: '#475838', fg: '#9D9480' },
    logos: [
      'https://mendezprop.com.ar/assets/logos/mendez-prop-logo.svg',
      'https://mendezprop.com.ar/assets/logos/mendez-prop-logo-text.svg',
    ],
  },
  pauladallochio: {
    from: 'no_reply@pauladallochio.com.ar',
    to: 'info@pauladallochio.com.ar',
    cc: CC_AGUS,
    url: 'https://www.pauladallochio.com.ar',
    testing: 'https://pau-dallochio-testing.bapps.com.ar',
    origins: ['https://pauladallochio.com.ar', 'https://www.pauladallochio.com.ar'],
    greeting: 'Hola Paula!',
    confirm: true,
    colors: { bg: '#FFFFF0', fg: '#9D9480' },
    logos: ['https://pauladallochio.com.ar/assets/logos/logo-header.png'],
  },
  veritokillian: {
    from: 'no_reply@veritokillian.ar',
    to: 'inmobiliaria@veritokillian.ar',
    cc: CC_AGUS,
    url: 'https://www.veritokillian.ar',
    testing: 'https://vero-killian-testing.bapps.com.ar',
    origins: ['https://veritokillian.ar', 'https://www.veritokillian.ar'],
    greeting: 'Hola Vero!',
    confirm: true,
    colors: { bg: '#475838', fg: '#9D9480' },
    logos: ['https://veritokillian.ar/assets/logos/logo-footer.webp'],
  },
  bapps: {
    from: 'no_reply@bapps.com.ar',
    to: CC_AGUS,
    url: 'https://bapps.com.ar',
    testing: 'https://bapps-front-testing.bapps.com.ar',
    origins: [
      'https://bapps.com.ar',
      'https://www.bapps.com.ar',
      'https://bapps-803f0.web.app',
      'https://bapps-803f0.firebaseapp.com',
    ],
    greeting: 'Hola!',
    confirm: false,
    colors: { bg: '#FFFFFF', fg: '#333333' },
    logos: [],
  },
  azimap: {
    // Los mails de noreply@azimap.bapps.com.ar caían en spam de Outlook: sale desde bapps.com.ar (llega a la bandeja).
    from: 'no_reply@bapps.com.ar',
    to: CC_AGUS,
    url: 'https://azimap.bapps.com.ar',
    testing: 'https://azimap-testing.bapps.com.ar',
    origins: ['https://azimap.bapps.com.ar'],
    greeting: 'Hola!',
    confirm: false,
    colors: { bg: '#FFFFFF', fg: '#333333' },
    logos: [],
  },
  oliveto: {
    // oliveto.ar no está verificado en SES: sale desde bapps.com.ar (verificado) y se responde por replyTo.
    from: 'no_reply@bapps.com.ar',
    to: 'victoria@oliveto.ar',
    cc: CC_AGUS,
    url: 'https://oliveto.ar',
    testing: 'https://oliveto-testing.bapps.com.ar',
    origins: ['https://oliveto.ar', 'https://www.oliveto.ar'],
    greeting: 'Hola Vicky!',
    confirm: false,
    colors: { bg: '#FFFFFF', fg: '#2B3A5E' },
    logos: [],
  },
  map: {
    // map.com.ar no está verificado en SES: sale desde bapps.com.ar (verificado) y se responde por replyTo.
    // Cuando MAP tenga sus casillas propias (que reenvían a este hotmail), se puede cambiar `to` por una de ellas.
    from: 'no_reply@bapps.com.ar',
    to: 'marcelopasquarelli@hotmail.com',
    cc: CC_AGUS,
    url: 'https://map.com.ar',
    testing: 'https://map-testing.bapps.com.ar',
    origins: ['https://map.com.ar', 'https://www.map.com.ar'],
    greeting: 'Hola Marcelo!',
    confirm: false,
    colors: { bg: '#0A0A0A', fg: '#C9A24B' },
    logos: ['https://map.com.ar/logo-map.png'],
  },
  sistemasaida: {
    // sistemasaida.com no está verificado en SES: sale desde bapps.com.ar (verificado) y se responde por replyTo.
    // Todavía no hay web pública: hoy solo la usa la revisión de los bocetos (testing, le llega a Agustín).
    from: 'no_reply@bapps.com.ar',
    to: 'contacto@sistemasaida.com',
    cc: CC_AGUS,
    url: 'https://sistemasaida.com',
    testing: 'https://sistemasaida-testing.bapps.com.ar',
    origins: ['https://sistemasaida.com', 'https://www.sistemasaida.com'],
    greeting: 'Hola Marian!',
    confirm: false,
    colors: { bg: '#063B46', fg: '#FFFFFF' },
    logos: [],
  },
  pulso: {
    // Sin web pública ni casilla del cliente todavía: sólo la usa la revisión de las maquetas (testing). Le llega a
    // Agustín. Cuando haya dominio, cambiar url/origins y, si el formulario de contacto va al cliente, `to`.
    from: 'no_reply@bapps.com.ar',
    to: CC_AGUS,
    url: 'https://pulso-testing.bapps.com.ar',
    testing: 'https://pulso-testing.bapps.com.ar',
    origins: [],
    greeting: 'Hola!',
    confirm: false,
    colors: { bg: '#1A1A1A', fg: '#FFF9F0' },
    logos: [],
  },
  bodach: {
    // bodach.com.ar sin verificación confirmada en SES: sale desde bapps.com.ar y se responde por replyTo.
    from: 'no_reply@bapps.com.ar',
    to: 'ventas@bodach.com.ar',
    cc: CC_AGUS,
    url: 'https://www.bodach.com.ar',
    testing: 'https://bodach.bapps.com.ar',
    origins: ['https://bodach.com.ar', 'https://www.bodach.com.ar'],
    greeting: 'Hola!',
    confirm: false,
    colors: { bg: '#FFFFFF', fg: '#333333' },
    logos: [],
  },
}
