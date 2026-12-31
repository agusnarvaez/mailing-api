import { body, validationResult } from 'express-validator'
import { SITES } from '../config/sites.js'

// ~650 KB de JPEG: entra holgado en el client_max_body_size 1m del nginx del VPS.
export const IMAGE_MAX = 900_000
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/

export const validateSend = [
    // isEmail acepta "entre comillas" espacios y saltos de línea, y listas: ahí se colarían encabezados o destinatarios.
    body(['from', 'to', 'cc', 'replyTo'])
        .optional({ nullable: true, checkFalsy: true })
        .custom((v) => typeof v === 'string' && !/[\s"<>,]/.test(v)).withMessage('La dirección tiene caracteres que no van'),
    body('from')
        .exists({ checkFalsy: true }).withMessage('El campo from es obligatorio')
        .bail()
        .isEmail().withMessage('El campo from debe ser un email válido')
        .normalizeEmail(),
    body('to')
        .exists({ checkFalsy: true }).withMessage('El campo to es obligatorio')
        .bail()
        .isEmail().withMessage('El campo to debe ser un email válido')
        .normalizeEmail(),
    body('subject')
        .exists({ checkFalsy: true }).withMessage('El campo subject es obligatorio')
        .bail()
        .isString().withMessage('El campo subject debe ser un texto')
        .trim(),
    body('message')
        .exists({ checkFalsy: true }).withMessage('El campo message es obligatorio')
        .bail()
        .isString().withMessage('El campo message debe ser un texto')
        .trim(),
    body('html')
        .exists({ checkFalsy: true }).withMessage('El campo html es obligatorio')
        .bail()
        .isString().withMessage('El campo html debe ser un texto'),
    body('cc')
        .optional({ nullable: true, checkFalsy: true })
        .isEmail().withMessage('El campo cc debe ser un email válido')
        .normalizeEmail(),
    body('replyTo')
        .optional({ nullable: true, checkFalsy: true })
        .isEmail().withMessage('El campo replyTo debe ser un email válido'),
    // Van en los encabezados del mail: sin saltos de línea ni caracteres de control.
    body('fromName')
        .optional({ nullable: true, checkFalsy: true })
        .isString().withMessage('El campo fromName debe ser un texto')
        .bail()
        .trim()
        // eslint-disable-next-line no-control-regex
        .matches(/^[^\u0000-\u001f\u007f]{1,80}$/).withMessage('El campo fromName admite hasta 80 caracteres, en un renglón'),
    body('unsubscribe')
        .optional({ nullable: true, checkFalsy: true })
        .isString()
        .matches(/^https:\/\/[A-Za-z0-9.-]+\/[A-Za-z0-9/_.~-]{1,300}$/).withMessage('El campo unsubscribe debe ser un link https'),
    (req, res, next) => validateResult(req, res, next),
]


const validateResult = (req, res, next) => {
    const errors = validationResult(req)

    if (errors.isEmpty()) {
        next()
        return
    }

    res.status(400).json({ errors: errors.array() })
}


const texto = (campo, max) =>
    body(campo)
        .optional({ nullable: true, checkFalsy: true })
        .isString().withMessage(`El campo ${campo} debe ser un texto`)
        .bail()
        .trim()
        .isLength({ max }).withMessage(`El campo ${campo} admite hasta ${max} caracteres`)

export const validateForm = [
    body('site')
        .isString().withMessage('El campo site es obligatorio')
        .bail()
        .custom((site) => Object.hasOwn(SITES, site)).withMessage('Sitio desconocido'),
    body('subject')
        .exists({ checkFalsy: true }).withMessage('El campo subject es obligatorio')
        .bail()
        .isString().withMessage('El campo subject debe ser un texto')
        .trim()
        .isLength({ max: 150 }).withMessage('El campo subject admite hasta 150 caracteres'),
    texto('name', 100),
    texto('phone', 40),
    texto('message', 5000),
    body('email')
        .optional({ nullable: true, checkFalsy: true })
        .isEmail().withMessage('El campo email debe ser un email válido'),
    body('fields')
        .optional({ nullable: true })
        .isArray({ max: 20 }).withMessage('El campo fields debe ser una lista de hasta 20 datos'),
    body('fields.*.label').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Cada dato necesita un label de hasta 60 caracteres'),
    body('fields.*.value').optional({ nullable: true }).isString().trim().isLength({ max: 1000 }).withMessage('Cada dato admite hasta 1000 caracteres'),
    body('link')
        .optional({ nullable: true, checkFalsy: true })
        .isString()
        .matches(/^\/(?!\/)[^\s]{0,199}$/).withMessage('El link tiene que ser una ruta del sitio, ej. /catalogo/123'),
    // Captura de la herramienta de revisión (solo se usa si viene del testing del sitio, ver mailController).
    body('image')
        .optional({ nullable: true, checkFalsy: true })
        .isString()
        .isLength({ max: IMAGE_MAX }).withMessage('La imagen es demasiado grande')
        .matches(JPEG).withMessage('La imagen tiene que ser un JPEG en base64'),
    // Revisión agrupada: varios comentarios, cada uno con su captura. El total entra en el límite de 1 MB del body.
    body('items')
        .optional({ nullable: true })
        .isArray({ max: 20 }).withMessage('La revisión admite hasta 20 comentarios por envío'),
    body('items.*.label').isString().trim().isLength({ min: 1, max: 150 }).withMessage('Cada comentario necesita un título de hasta 150 caracteres'),
    body('items.*.text').isString().trim().isLength({ min: 1, max: 2000 }).withMessage('Cada comentario necesita un texto de hasta 2000 caracteres'),
    body('items.*.image')
        .optional({ nullable: true, checkFalsy: true })
        .isString()
        .isLength({ max: IMAGE_MAX }).withMessage('La imagen es demasiado grande')
        .matches(JPEG).withMessage('La imagen tiene que ser un JPEG en base64'),
    (req, res, next) => validateResult(req, res, next),
]
