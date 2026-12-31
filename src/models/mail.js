export class Mail {
    constructor({ from, to, subject, message, html, cc = null, replyTo = null, images = [], fromName = null, unsubscribe = null }) {
        this.from = from
        this.to = to
        this.subject = subject
        this.body = message
        this.html = html
        this.cc = cc || null
        this.replyTo = replyTo || null
        this.fromName = fromName || null
        this.unsubscribe = unsubscribe || null
        // Capturas de la herramienta de revisión: [{ cid, data }] con data JPEG en base64; van embebidas (cid:...).
        this.images = images
    }

    static fromRequest(body) {
        // Las imágenes van crudas al MIME: sólo las arma la API (formMail.js), nunca llegan de afuera.
        return new Mail({ ...body, images: [] })
    }
}
