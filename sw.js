const VERSION = 'v1';
const CACHE_NAME = `km-${VERSION}`;
const APP_SHELL = [
    './',
    './index.html',
    './assets/css/styles.css',
    './assets/js/app.js',
    './assets/js/config.js',
    './assets/js/ui.js',
    './assets/js/util.js',
    './assets/js/cache.js',
    './assets/js/geo.js',
    './assets/js/map.js',
    './assets/js/search.js',
    './assets/js/route.js',
    './assets/js/inspect.js',
    './assets/js/poi.js',
    './assets/js/panorama.js',
    './assets/js/ruler.js',
    './assets/js/weather.js'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL))
            .then(() => self.skipWaiting())
            .catch((err) => console.warn('SW install:', err))
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    const { request } = e;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    // Свои ресурсы — cache-first
    if (url.origin === location.origin) {
        e.respondWith(
            caches.match(request).then((cached) => {
                if (cached) return cached;
                return fetch(request).then((res) => {
                    if (res && res.ok) {
                        const clone = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
                    }
                    return res;
                }).catch(() => cached);
            })
        );
        return;
    }

    // Стиль карты — cache-first (стиль не меняется часто)
    if (url.hostname === 'tiles.openfreemap.org' && url.pathname.startsWith('/styles/')) {
        e.respondWith(
            caches.match(request).then((cached) => {
                if (cached) return cached;
                return fetch(request).then((res) => {
                    if (res && res.ok) {
                        const clone = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
                    }
                    return res;
                });
            })
        );
        return;
    }

    // Остальное — пропускаем как есть (сеть)
});
