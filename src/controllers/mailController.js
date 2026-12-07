import {sendEmail} from "../services/mailService.js"
import {buildFormMails} from "../services/formMail.js"
import {CC_AGUS, SITES} from "../config/sites.js"
import {contarConsulta} from "../services/formStats.js"

import {Mail} from '../models/mail.js'

const controller = {
    send: async (req, res, next) => {
        try{
            const mail = Mail.fromRequest(req.body)
            const response = await sendEmail(mail)

            res.status(201).json({message: "Mail sent", messageId: response.MessageId})
        }
        catch(err){
            next(err)
        }
    },
    form: async (req, res, next) => {
        try{
            const site = SITES[req.body.site]
            const desdeTesting = req.get('origin') === site.testing
            // Capturas y comentarios agrupados son de la herramienta de revisión (solo en testing): desde prod se ignoran.
            const form = desdeTesting ? req.body : {...req.body, image: null, items: []}
            const [notification, confirmation] = buildFormMails(desdeTesting ? {...site, to: CC_AGUS, cc: null} : site, form)
            const response = await sendEmail(notification)
            // Solo cuentan las consultas reales: las pruebas desde testing van a Agustín.
            if (!desdeTesting) contarConsulta(req.body.site)
            // La confirmación al visitante es secundaria: si falla, el mensaje igual llegó.
            if (confirmation) await sendEmail(confirmation).catch(() => {})

            res.status(201).json({message: "Mail sent", messageId: response.MessageId})
        }
        catch(err){
            next(err)
        }
    }
}

export default controller
