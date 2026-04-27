<?php

use Illuminate\Support\Facades\Route;

Route::view('/', 'spa');

Route::get('/{any}', fn () => view('spa'))
    ->where('any', '^(?!up$)(?!(?:api|sanctum)(?:/|$)).*$');
