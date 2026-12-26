#!/usr/bin/env bash
# Run on the application server after the working tree matches the commit you want live.
# Typical: git pull && bash scripts/deploy.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

export COMPOSER_ALLOW_SUPERUSER="${COMPOSER_ALLOW_SUPERUSER:-1}"

# The last commit that went live. When this one can't be installed, that code comes back,
# so the site never runs new code on old packages.
MARK="storage/app/.deployed"
LAST="$(cat "$MARK" 2>/dev/null || echo f04a74a)"
back() {
  echo "ERROR: this version could not be installed. Putting $LAST back; the site stays as it was." >&2
  git reset --hard "$LAST" >&2
}
trap back ERR

# The server holds more than one site, and its plain "php" may be older than this one needs.
PHP_BIN="${PHP_BIN:-}"
if [ -z "$PHP_BIN" ]; then
  for p in php php8.3 php8.4 php8.5 php83 php84 /usr/bin/php8.[3-9] /usr/local/bin/php8.[3-9] /opt/cpanel/ea-php8[3-9]/root/usr/bin/php \
    /usr/local/lsws/lsphp8[3-9]/bin/php /www/server/php/8[3-9]/bin/php /opt/alt/php8[3-9]/usr/bin/php /opt/remi/php8[3-9]/root/usr/bin/php /opt/plesk/php/8.[3-9]/bin/php; do
    b="$(command -v "$p" 2>/dev/null || true)"
    if [ -n "$b" ] && "$b" -r 'exit(PHP_VERSION_ID >= 80300 ? 0 : 1);' 2>/dev/null; then PHP_BIN="$b"; break; fi
  done
fi
if [ -z "$PHP_BIN" ]; then
  echo "No PHP 8.3 or newer on this server. Found: $(ls -d /usr/bin/php* /usr/local/bin/php* /usr/local/lsws/lsphp* /opt/*/php* /www/server/php/* 2>/dev/null | tr '\n' ' ')" >&2
  false
fi
echo ">> PHP: $PHP_BIN ($("$PHP_BIN" -r 'echo PHP_VERSION;'))"

"$PHP_BIN" "$(command -v composer)" install --no-dev --optimize-autoloader --no-interaction --no-progress

if command -v npm >/dev/null 2>&1; then
  npm ci
  npm run build
fi

trap - ERR
echo ">> Database migrations (php artisan migrate --force)"
"$PHP_BIN" artisan migrate --force --no-interaction

"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache
"$PHP_BIN" artisan view:cache
"$PHP_BIN" artisan event:cache 2>/dev/null || true

"$PHP_BIN" artisan queue:restart 2>/dev/null || true
git rev-parse HEAD > "$MARK" || true

# Does the site answer, and does anything run the schedule? Neither stops the deploy.
URL="$("$PHP_BIN" -r 'require "vendor/autoload.php"; $a = require "bootstrap/app.php"; $a->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo config("app.url");' 2>/dev/null || true)"
echo ">> $URL answers $(curl -s -o /dev/null -m 15 -w '%{http_code}' "$URL/up" || true)"
echo ">> Schedule lines for this site: $( (crontab -l 2>/dev/null; cat /etc/cron.d/* 2>/dev/null) | grep 'schedule:run' | grep -c "$ROOT" || true)"
