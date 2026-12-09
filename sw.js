// =========================================================
// E-Attendance v.3 Service Worker (Network-First App Shell)
// =========================================================
const CACHE_NAME = 'e-attendance-v3-shell-4';
const APP_SHELL_ASSETS = [
    './',
    './index.html',
    './dashboard.html',
    './styles.css',
    './app.js',
    './manifest.json',
    './logo.png',
    './icons/icon-192.png',
    './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) =>
            Promise.allSettled(APP_SHELL_ASSETS.map((url) => cache.add(url)))
        ).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key.startsWith('e-attendance-') && key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    // Only handle same-origin app shell assets; let Firebase, CDNs & webhooks bypass SW directly
    if (url.origin !== self.location.origin) return;

    event.respondWith(
        fetch(request)
            .then((networkResponse) => {
                if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
                    const copy = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                }
                return networkResponse;
            })
            .catch(() =>
                caches.match(request).then((cached) => {
                    if (cached) return cached;
                    if (request.mode === 'navigate') {
                        return caches.match('./index.html');
                    }
                    return Response.error();
                })
            )
    );
});
