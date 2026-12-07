import { initSentry } from "./src/sentry.js"
import { readCommit } from "./src/config/commit.js"
import app from "./src/app.js"

initSentry(process.env, readCommit())

// En el VPS el unit de systemd pasa HOST=127.0.0.1 (nginx adelante); en local escucha en todas.
const host = process.env.HOST || "0.0.0.0"
const port = app.get("port")

app.listen(port, host, () => {
  console.log(`Mailing API listening on http://localhost:${port}`)
})

export { app }
