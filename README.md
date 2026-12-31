# mailing-api

[![Build](https://github.com/agusnarvaez/mailing-api/actions/workflows/ci.yml/badge.svg)](https://github.com/agusnarvaez/mailing-api/actions/workflows/ci.yml)
[![Coverage](./badges/coverage.svg)](#quality-and-testing)
[![Deployment Status](./badges/deployment-status.svg)](#deployment)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)

Transactional mailing API built with Express and AWS SES, with HTTP tests, coverage reporting, and a lightweight deployment flow.

API transaccional de mailing construida con Express y AWS SES, con tests HTTP, reporte de cobertura y un flujo liviano de despliegue.

## Overview

### ES

`mailing-api` expone un endpoint para enviar correos y un endpoint de salud, con validaciones, manejo centralizado de errores y configuracion de CORS basada en variables de entorno.

### EN

`mailing-api` exposes a mail-sending endpoint plus a health endpoint, with request validation, centralized error handling, and CORS configuration driven by environment variables.

## Stack

- Node.js 20+
- Express
- AWS SES
- Vitest + Supertest
- VPS (nginx + systemd)

## Setup

1. Install dependencies.

```bash
npm install
```

2. Create a local `.env` file from the provided example.

```bash
cp .env.example .env
```

On Windows PowerShell you can also run:

```powershell
Copy-Item .env.example .env
```

3. Start the API.

```bash
npm run dev
```

The default URL is `http://localhost:3000`.

## Environment Variables

```bash
PORT=3000
CORS_ALLOWED_ORIGINS=https://pauladallochio.com.ar,https://www.pauladallochio.com.ar
AWS_ACCESS_KEY_ID=YOUR_AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY=YOUR_AWS_SECRET_ACCESS_KEY
AWS_REGION=YOUR_AWS_REGION
# Si está, /mail/send exige el header x-api-key con este valor (Bitwarden: "mailing-api MAIL_API_KEY")
MAIL_API_KEY=
# Token de GET /stats/forms (Bitwarden: "mailing-api - STATS_TOKEN"). Vacío: el endpoint responde 401
STATS_TOKEN=
# Carpeta del conteo de consultas. En el VPS la da systemd (StateDirectory, $STATE_DIRECTORY)
FORM_STATS_DIR=
```

Legacy keys are still supported for backward compatibility:

- `AWS_ACCESS_KEY`
- `AWS_ACCESS_KEY_SECRET`
- `AWS_ACCESS_KEY_REGION`

## API Surface

- `POST /mail/form`: formularios de los sitios. Mandan sólo datos; el remitente, el destinatario y el HTML los define
  la API según `site` (`src/config/sites.js`). Todo lo que llega se escapa. Límite: 5 envíos cada 10 minutos por IP.
- `POST /mail/send`: envío libre (HTML, remitente y destinatario a elección). Sólo para servers, con `x-api-key`.
- `GET /mail/suppressed?since=<fecha ISO>`: direcciones que rebotaron (`BOUNCE`) o marcaron spam (`COMPLAINT`) desde esa
  fecha, según la lista de la cuenta de SES. Con `x-api-key` (sin `MAIL_API_KEY` configurada responde 401). El usuario de AWS necesita `ses:ListSuppressedDestinations`.
- `GET /stats/forms?month=AAAA-MM`: consultas de prod por sitio en ese mes (Argentina), con
  `Authorization: Bearer <STATS_TOKEN>`. Lo lee el worker de bapps-console para el reporte mensual. Las de testing no
  cuentan; el conteo arrancó el 2026-12-07 (antes no se guardaba nada). Devuelve también `hosts`: los dominios de prod
  de cada sitio, para asociarlo a su proyecto.
- `GET /health`

`/mail/form`:

```json
{
  "site": "mendezprop",
  "subject": "Consulta General",
  "name": "Juan Perez",
  "email": "juan@example.com",
  "phone": "1234567890",
  "message": "Hola, quería consultar...",
  "fields": [{ "label": "Propiedad", "value": "Casa en Moreno - USD 100.000" }],
  "link": "/catalogo/123"
}
```

Sólo `site` y `subject` son obligatorios. Con `email`, y si el sitio tiene `confirm: true`, también le llega una
confirmación al visitante. `link` tiene que ser una ruta del propio sitio. Sitio nuevo: agregarlo en `src/config/sites.js`.

`/mail/send` (header `x-api-key`):

```json
{
  "from": "origen@dominio.com",
  "to": "destino@dominio.com",
  "subject": "Asunto",
  "message": "Version texto del mail",
  "html": "<p>Version HTML del mail</p>",
  "cc": "copia@dominio.com",
  "fromName": "Nombre que se ve como remitente",
  "unsubscribe": "https://dominio.com/baja/123"
}
```

`cc`, `replyTo`, `fromName` y `unsubscribe` son opcionales. `unsubscribe` agrega el botón de baja de un clic que Gmail y
Yahoo piden para envíos masivos: esa dirección tiene que aceptar un `POST` sin sesión. La respuesta trae en `to` la
dirección normalizada, la misma que devuelve `/mail/suppressed`.

## Scripts

```bash
npm run start
npm run dev
npm run test
npm run test:watch
npm run test:coverage
npm run test:ci
```

## Quality and Testing

- HTTP integration and unit-style tests run with Vitest and Supertest.
- Coverage reporting is part of CI and updates the local badge asset.
- The repo now includes `.env.example` to make local setup reproducible without exposing secrets.
- The dependency manifest was trimmed to the packages the runtime and scripts actually use.

## Deployment

- Desde la Fase 7 de bapps-console (2026-11-29) corre en el VPS: `https://mailing-api.bapps.com.ar` (prod) y
  `https://mailing-api-testing.bapps.com.ar` (testing), con el estándar de APIs (`bapps.yml`, `deploy/instalar_ci.sh`).
- Push a `main` → `deploy-testing`; prod solo desde el release PR de release-please (`deploy-prod` sobre el tag).
- Los secretos viven en `/etc/bapps-apis/mailing-api-<env>.env` del VPS (root 600). Alta: `bapps-console/infra/vps/setup-api.sh`.

## Operational Notes

- Verify senders or domains in AWS SES before using the service in production.
- Keep CORS origins synchronized with the domains that consume the API.
- Avoid changing environment variable names unless you also update the compatibility layer in `src/config/env.js`.

## Author

- Agustin Narvaez
- [GitHub](https://github.com/agusnarvaez)
- [LinkedIn](https://www.linkedin.com/in/narvaezagustin/)

## License

MIT. See [LICENSE](./LICENSE).
