# CLAUDE.md

## Project Snapshot

`mailing-api` is a small Express service for sending transactional emails through AWS SES. The public surface is intentionally narrow: one health endpoint and one mail-sending endpoint.

## Stack

- Node.js 20+
- Express
- AWS SES SDK
- Vitest + Supertest
- VPS (nginx + systemd) deployment

## Important Paths

- `src/app.js` Express app bootstrap and middleware wiring
- `src/routes/` HTTP route definitions
- `src/controllers/` request handlers
- `src/services/` SES integration and mail sending logic
- `src/config/env.js` environment parsing and compatibility handling
- `tests/` API and service-level automated tests
- `public/review/` herramienta de revisión de diseño, servida en `/review/review.js` (CORS abierto, cache 5 min). Única
  fuente: map, sistemas-aida y pulso la cargan con
  `<script type="module" src="https://mailing-api.bapps.com.ar/review/review.js" data-site="<clave de sites.js>">`
  (colores y textos por `data-*`, ver `readConfig` en `lib.js`). Sólo va en testing de cada sitio. La lógica pura está
  en `lib.js` con tests en `tests/review.test.js`; `review.js` es DOM y se prueba a mano en un sitio.

## Commands

```bash
npm install
npm run dev
npm run test
npm run test:coverage
```

## Working Rules

- Preserve the `/mail/send` and `/health` contracts unless there is an explicit API versioning decision.
- Keep validation close to the request boundary.
- Do not hardcode credentials, origins, or environment-specific settings.
- If environment variable names change, update both the README and the compatibility lookup in `src/config/env.js`.
- Prefer additive changes over broad rewrites; this repo is small and benefits from clarity.

## Suggested Next Improvements

1. Add request examples to Swagger and link them from the README.
2. Add a smoke deployment check after VPS releases.
3. Split CI into test and badge-generation jobs if artifact handling becomes more complex.

<!-- dotclaude -->
## Harness: dotclaude

Este repo se trabaja con la config de Claude Code / Codex de [agusnarvaez/dotclaude](https://github.com/agusnarvaez/dotclaude)
(privado): reglas compartidas, headroom (compresión de contexto) y graphify (grafo de código).

- PC nueva: `gh repo clone agusnarvaez/dotclaude ~/.claude-sync && bash ~/.claude-sync/bin/bootstrap.sh`
- Verificar: `headroom doctor`. Las reglas globales viven en `~/.claude/rules/` (Codex: `~/.codex/AGENTS.md`).
