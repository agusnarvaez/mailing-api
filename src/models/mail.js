export class Mail {
    constructor({ from, to, subject, message, html, cc = null, replyTo = null, image = null }) {
        this.from = from
        this.to = to
        this.subject = subject
        this.body = message
        this.html = html
        this.cc = cc || null
        this.replyTo = replyTo || null
        this.image = image || null // JPEG en base64; va embebido en el HTML como cid:recorte
    }

    static fromRequest(body) {
        return new Mail(body)
    }
}
