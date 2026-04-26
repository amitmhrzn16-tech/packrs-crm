#!/usr/bin/env bash
# Run on the application server after the working tree matches the commit you want live.
# Typical: git pull && bash scripts/deploy.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

export COMPOSER_ALLOW_SUPERUSER="${COMPOSER_ALLOW_SUPERUSER:-1}"

composer install --no-dev --optimize-autoloader --no-interaction --no-progress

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

php artisan queue:restart 2>/dev/null || true
