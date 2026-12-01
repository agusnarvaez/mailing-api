export class Mail {
    constructor({ from, to, subject, message, html, cc = null, replyTo = null, images = [] }) {
        this.from = from
        this.to = to
        this.subject = subject
        this.body = message
        this.html = html
        this.cc = cc || null
        this.replyTo = replyTo || null
        // Capturas de la herramienta de revisión: [{ cid, data }] con data JPEG en base64; van embebidas (cid:...).
        this.images = images
    }

    static fromRequest(body) {
        return new Mail(body)
    }
}
