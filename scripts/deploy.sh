#!/usr/bin/env bash
# Run on the application server after the working tree matches the commit you want live.
# Typical: git pull && bash scripts/deploy.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

export COMPOSER_ALLOW_SUPERUSER="${COMPOSER_ALLOW_SUPERUSER:-1}"

composer install --no-dev --optimize-autoloader --no-interaction --no-progress

echo ">> Wipe stale Laravel caches before rebuild"
php artisan optimize:clear

echo ">> Database migrations (php artisan migrate --force)"
php artisan migrate --force --no-interaction

if command -v npm >/dev/null 2>&1; then
  npm ci
  npm run build
fi

php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache 2>/dev/null || true

# Refresh php-fpm so opcache picks up the new bytecode. Skipped silently if
# unavailable (e.g. dev server, root-less environments).
if command -v systemctl >/dev/null 2>&1; then
  for svc in php8.3-fpm php-fpm; do
    if systemctl is-active --quiet "$svc"; then
      sudo -n systemctl reload "$svc" 2>/dev/null || systemctl reload "$svc" 2>/dev/null || true
      break
    fi
  done
fi

php artisan queue:restart 2>/dev/null || true
