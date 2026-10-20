<?php

// Konfigurasi CORS supaya frontend Next.js (default port 3000) boleh
// memanggil API ini dari browser. Sesuaikan 'allowed_origins' dengan domain
// frontend yang sebenarnya saat deploy ke produksi.

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => [
        env('FRONTEND_URL', 'http://localhost:3000'),
    ],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,
];
