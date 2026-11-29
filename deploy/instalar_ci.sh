#!/usr/bin/env bash
# Corre EN el VPS como `deploy` (lo llama deploy-vps.yml@v1, kind: script, con APP_ENV=<testing|prod> y GIT_SHA).
# Sin root. El alta (usuario, unit, sudoers, nginx, /etc/bapps-apis/<app>-<env>.env) la hace una vez
# bapps-console/infra/vps/setup-api.sh. El CI deja el git archive en /srv/apps/<app>-<env>/src.
set -euo pipefail
umask 002   # el servicio corre con su usuario: lo que se cree tiene que ser legible por el grupo
APP=mailing-api
case "${APP_ENV:-}" in
  prod)    PUERTO=3100 ;;
  testing) PUERTO=3101 ;;
  *) echo "FATAL: APP_ENV debe ser prod o testing (recibido: '${APP_ENV:-}')" >&2; exit 1 ;;
esac
SVC=$APP-$APP_ENV; BASE=/opt/$SVC
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
test -d "$BASE" || { echo "FATAL: falta $BASE (alta: sudo infra/vps/setup-api.sh $APP $APP_ENV $PUERTO <dominio>)" >&2; exit 1; }

echo "== código nuevo -> $BASE/app.new"
rm -rf "$BASE/app.new"
cp -a "$SRC" "$BASE/app.new"
printf '%s\n' "${GIT_SHA:-desconocido}" > "$BASE/app.new/GIT_SHA"
(cd "$BASE/app.new" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)

echo "== swap (app.prev queda para volver atrás)"
rm -rf "$BASE/app.prev"
[ -d "$BASE/app" ] && mv "$BASE/app" "$BASE/app.prev"
mv "$BASE/app.new" "$BASE/app"

echo "== reinicio"
sudo -n /usr/bin/systemctl restart "$SVC"
sleep 2
sudo -n /usr/bin/systemctl is-active --quiet "$SVC" || {
  sudo -n /usr/bin/systemctl --no-pager --full status "$SVC" | head -40; exit 1; }

echo "== salud"
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 "http://127.0.0.1:$PUERTO/health" | grep -q "${GIT_SHA:-desconocido}" \
  || { echo "FATAL: /health no devuelve el commit" >&2; exit 1; }
echo "$SVC deploy OK @ ${GIT_SHA:-desconocido}"
