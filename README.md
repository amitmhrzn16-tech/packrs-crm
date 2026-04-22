# Packrs CRM — Courier Ticket Management System

Laravel API + React 18 SPA in a **single project root** (one `composer install`, one `npm install`, one folder to run).

## Stack

- **Backend:** Laravel 13, Sanctum auth, SQLite/MySQL/Postgres, Slack + WhatsApp integrations.
- **Frontend:** React 18 + Vite (via `laravel-vite-plugin`), Tailwind CSS (slate/indigo palette), Framer Motion, Lucide-React, TanStack Query.

## Layout

```
app/                 # Laravel
resources/js/        # React SPA (Vite entry: main.jsx)
routes/api.php       # JSON API (/api/...)
public/              # Web root (MAMP/Apache document root → public/)
```

## Setup

PHP **8.3+** is supported. If `composer install` complains about the lock file and PHP versions, run `composer update` once on your machine to refresh `composer.lock`, then commit the result if you work in a team.

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
php artisan migrate
npm run dev
```

`npm run dev` starts **PHP `artisan serve`** and **Vite** together. Open the URL shown for the PHP server (typically `http://127.0.0.1:8000`). The SPA and `/api` share that origin, so you do not need a separate `VITE_API_URL` unless you split hosts again.

### MAMP / Apache

Point the virtual host document root to the `public/` directory inside this repo.

### WhatsApp / Slack (optional)

Add to `config/services.php`:

```php
'whatsapp' => [
    'endpoint' => env('WHATSAPP_API_ENDPOINT'),
    'token'    => env('WHATSAPP_API_TOKEN'),
    'from'     => env('WHATSAPP_FROM_NUMBER'),
],
'slack' => [
    'webhook_url' => env('SLACK_WEBHOOK_URL'),
    'channel'     => env('SLACK_CHANNEL', '#support-tickets'),
],
```

## Production build

```bash
npm run build
php artisan serve
```

## Resolution semantics

A ticket is **resolved** when the customer complaint is closed — not when the package is delivered. Every resolution requires a **root cause** (rider error / traffic / wrong address / damaged package / customer unavailable / other) so the analytics engine can surface systemic issues, not just throughput.
