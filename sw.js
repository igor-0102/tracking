/* Tracking · service worker: guarda la app para usarla sin conexión.
   Al publicar cambios, sube VERSION para que los móviles se actualicen. */
const VERSION = 'tracking-3.4.0';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './run-shoes-ui.js',
  './shoes.js',
  './run-insights.js',
  './run-compare.js',
  './run-predict.js',
  './run-intervals-ui.js',
  './intervals.js',
  './routine-templates-ui.js',
  './routine-templates.js',
  './exercise-insights.js',
  './plateau.js',
  './exercise-records.js',
  './warmup-ui.js',
  './warmup.js',
  './gym-motivation.js',
  './tracks-store.js',
  './app-update.js',
  './changelog.js',
  './changelog-ui.js',
  './app.js',
  './settings-blocks.js',
  './info-hints-data.js',
  './info-hints.js',
  './weight-xlsx.js',
  './weight-extras.js',
  './ranges.js',
  './chart-ranges.js',
  './gym.js',
  './gym-rest-state.js',
  './gym-active-backup.js',
  './gym-portability.js',
  './gym-history-search.js',
  './gym-dashboard-analysis.js',
  './gym-summary-comparison.js',
  './routine-history.js',
  './gym-routine-page.js',
  './body-map.js',
  './muscle-pop.js',
  './exercise-guide.js',
  './exercise-tabs.js',
  './exercise-catalog.js',
  './exercise-regions.js',
  './exercise-picker-search.js',
  './exercise-picker-filters.js',
  './gym-exercise-enhancements.js',
  './gym-exercise-picker.js',
  './gym-muscle-search.js',
  './run-ui.js',
  './run-activity.js',
  './run-record.js',
  './gymcalc.js',
  './gym-plus.js',
  './gym-calendar-calc.js',
  './gym-calendar.js',
  './gym-units.js',
  './geo.js',
  './gpx.js',
  './run-stats.js',
  './body.js',
  './photos-store.js',
  './photos.js',
  './photos-ui.js',
  './photos-calendar.js',
  './photos-compare.js',
  './photos-zip.js',
  './photos-backup.js',
  './native.js',
  './nutri.js',
  './foods.js',
  './prepared-foods.js',
  './foods-db.js',
  './foods-usda.js',
  './diet.js',
  './diet-adjustment.js',
  './diet-adjustment-ui.js',
  './activity-ui.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('tracking-') && k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (req.mode === 'navigate') {
      return (await cache.match('./index.html')) || fetch(req);
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || fetch(req);
  })());
});
