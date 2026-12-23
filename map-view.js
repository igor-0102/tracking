/* Tracking · MapView: mapa de OpenStreetMap con Leaflet (copiado en vendor/leaflet, licencia BSD-2), decisión D1.
   Se carga solo cuando hace falta un mapa. Las teselas ya vistas se guardan en la caché del service worker.
   El servidor de mapas ve la zona que miras; tus recorridos nunca salen del móvil. */
'use strict';

window.MapView = (() => {
  const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  const NOTICE = 'El mapa se descarga de OpenStreetMap: su servidor ve la zona que miras. Tus recorridos no salen del móvil.';
  let loading = null;

  const online = () => navigator.onLine !== false;
  function load() {
    if (window.L) return Promise.resolve(window.L);
    if (!loading) loading = new Promise((resolve, reject) => {
      const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/leaflet/leaflet.css' });
      const js = Object.assign(document.createElement('script'), { src: 'vendor/leaflet/leaflet.js' });
      js.onload = () => resolve(window.L);
      js.onerror = () => { loading = null; reject(new Error('No se pudo cargar el mapa')); };
      document.head.append(css, js);
    });
    return loading;
  }

  const ll = p => [p.lat, p.lon];
  /* Crea un mapa en «el». opts: { center: {lat, lon}, zoom, onTap(p) }. Devuelve una vista con métodos sencillos. */
  async function create(el, { center = { lat: 40.4168, lon: -3.7038 }, zoom = 13, onTap = null } = {}) {
    const L = await load();
    const map = L.map(el, { zoomControl: true, attributionControl: true }).setView(ll(center), zoom);
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION, crossOrigin: true }).addTo(map);
    if (onTap) map.on('click', e => onTap({ lat: e.latlng.lat, lon: e.latlng.lng }));
    const layers = new Set();
    const add = layer => { layer.addTo(map); layers.add(layer); return layer; };
    return {
      map,
      line: (points, { color = '#5d7bff', weight = 5 } = {}) => add(L.polyline(points.map(ll), { color, weight, opacity: 0.9 })),
      // Punto (círculo); draggable usa un marcador con icono propio (sin imágenes externas).
      marker(p, { color = '#5d7bff', draggable = false, onDrag = null, label = '' } = {}) {
        if (!draggable) return add(L.circleMarker(ll(p), { radius: 7, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }));
        const icon = L.divIcon({ className: 'map-pin', html: `<span style="background:${color}">${label}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
        const m = add(L.marker(ll(p), { icon, draggable: true }));
        if (onDrag) m.on('dragend', () => { const q = m.getLatLng(); onDrag({ lat: q.lat, lon: q.lng }); });
        return m;
      },
      remove(layer) { if (layer) { map.removeLayer(layer); layers.delete(layer); } },
      clear() { layers.forEach(l => map.removeLayer(l)); layers.clear(); },
      fit(points) { if (points.length > 1) map.fitBounds(L.latLngBounds(points.map(ll)), { padding: [24, 24] }); else if (points.length) map.setView(ll(points[0]), 15); },
      center: () => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng }; },
      invalidate: () => map.invalidateSize(),
      // Leaflet deja en marcha el temporizador del zoom animado al quitar el mapa y falla 250 ms después: se le dice que ya acabó.
      destroy() { map._animatingZoom = false; map.remove(); },
    };
  }

  // Posición actual (una vez), para centrar el mapa. null si no hay permiso o no llega a tiempo.
  function here(timeout = 8000) {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }), () => resolve(null), { enableHighAccuracy: false, timeout, maximumAge: 300000 });
    });
  }

  return { online, load, create, here, NOTICE, ATTRIBUTION };
})();
