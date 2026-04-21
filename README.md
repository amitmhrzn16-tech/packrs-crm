# Packrs CRM — Courier Ticket Management System

Laravel 11 API + React 18 SPA for a courier logistics operations team.

## Stack

- **Backend:** Laravel 11, Sanctum auth, MySQL/Postgres, Slack + WhatsApp integrations.
- **Frontend:** React 18 + Vite, Tailwind CSS (slate/indigo palette), Framer Motion, Lucide-React, TanStack Query.

## Layout

```
backend/    # Laravel API (drop into a fresh `laravel new` project)
frontend/   # React + Vite SPA
```

## Backend setup

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve
```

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

## Frontend setup

```bash
cd frontend
npm install
npm run dev
```

Set `VITE_API_URL=http://localhost:8000/api` in `frontend/.env`.

## Resolution semantics

A ticket is **resolved** when the customer complaint is closed — not when the package is delivered. Every resolution requires a **root cause** (rider error / traffic / wrong address / damaged package / customer unavailable / other) so the analytics engine can surface systemic issues, not just throughput.
