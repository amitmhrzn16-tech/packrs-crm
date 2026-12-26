<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#071631">
    <title>{{ config('app.name', 'Packrs Support') }}</title>
    <script>try { if (localStorage.getItem('support.theme') === 'dark') document.documentElement.classList.add('dark') } catch (e) {}</script>
    @viteReactRefresh
    @vite(['resources/js/main.jsx'])
</head>
<body>
    <div id="root"></div>
</body>
</html>
