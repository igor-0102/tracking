/* Tracking · cálculos puros de las fotos de progreso. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Photos = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const POSTURES = ['frente', 'perfil', 'espalda'];
  const ORDER = [...POSTURES, 'sin'];      // 'sin': foto de la carpeta del móvil aún sin postura (C18d)
  const dayIndex = iso => {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return NaN;
    const idx = Math.floor(Date.parse(`${iso}T00:00:00Z`) / 864e5);
    return new Date(idx * 864e5).toISOString().slice(0, 10) === iso ? idx : NaN;
  };
  function groupByDate(photos) {
    const groups = new Map();
    for (const photo of photos) {
      if (!Number.isFinite(dayIndex(photo.date)) || !ORDER.includes(photo.posture)) continue;
      if (!groups.has(photo.date)) groups.set(photo.date, []);
      groups.get(photo.date).push(photo);
    }
    return [...groups].sort(([a], [b]) => b.localeCompare(a)).map(([date, items]) => ({
      date, photos: items.sort((a, b) => ORDER.indexOf(a.posture) - ORDER.indexOf(b.posture)),
    }));
  }
  function weightForDate(weights, date) {
    const target = dayIndex(date);
    if (!Number.isFinite(target)) return null;
    const valid = weights.filter(item => Number.isFinite(dayIndex(item.date)) && Number.isFinite(item.kg));
    valid.sort((a, b) => Math.abs(dayIndex(a.date) - target) - Math.abs(dayIndex(b.date) - target)
      || a.date.localeCompare(b.date));
    return valid.length ? { ...valid[0], exact: valid[0].date === date } : null;
  }
  // Foto que representa cada día en el calendario: la de «Frente» si la hay; con el número de fotos del día.
  function coverByDate(photos) {
    const map = new Map();
    for (const group of groupByDate(photos)) map.set(group.date, { photo: group.photos[0], count: group.photos.length });
    return map;
  }
  // Recuento de fotos y días con foto en un año (o en un mes si se pasa «AAAA-MM»).
  function countIn(photos, prefix) {
    const list = groupByDate(photos).filter(g => g.date.startsWith(String(prefix)));
    return { days: list.length, photos: list.reduce((sum, g) => sum + g.photos.length, 0) };
  }
  // Fechas con foto de una postura, de la más antigua a la más reciente.
  const datesFor = (photos, posture) => groupByDate(photos).filter(g => g.photos.some(p => p.posture === posture)).map(g => g.date).reverse();
  // Comparación por defecto: la primera y la última foto de la postura (la que más fechas tenga si no se indica).
  function defaultComparison(photos, posture) {
    const pick = posture || POSTURES.reduce((best, p) => (datesFor(photos, p).length > datesFor(photos, best).length ? p : best), POSTURES[0]);
    const dates = datesFor(photos, pick);
    return dates.length ? { posture: pick, from: dates[0], to: dates[dates.length - 1], dates } : null;
  }
  // Diferencia entre dos fechas: peso (el más cercano a cada fecha) y medidas (las últimas hasta cada fecha).
  function differences(weights, measures, from, to) {
    const wa = weightForDate(weights, from), wb = weightForDate(weights, to);
    const upTo = date => {
      const v = {};
      measures.filter(m => m.date <= date).sort((a, b) => a.date.localeCompare(b.date)).forEach(m => Object.assign(v, m.v));
      return v;
    };
    const ma = upTo(from), mb = upTo(to);
    const keys = Object.keys(mb).filter(k => ma[k] > 0 && mb[k] > 0);
    return {
      kg: wa && wb ? Math.round((wb.kg - wa.kg) * 10) / 10 : null,
      measures: keys.map(k => ({ key: k, cm: Math.round((mb[k] - ma[k]) * 10) / 10 })),
    };
  }
  const photoId = (date, posture) => `${date}_${posture}`;
  const filename = (date, posture) => `${photoId(date, posture)}.jpg`;

  /* Fotos de la carpeta del móvil (C18d) que no están ya en la app: mismo nombre de archivo, o misma fecha y tamaño.
     folder: [{ uri, name, date, size }]; meta: { uri: { posture, hidden } } elegido por el usuario. */
  function folderPhotos(appPhotos, folder, meta = {}) {
    const names = new Set(appPhotos.map(p => filename(p.date, p.posture)));
    const sizes = new Set(appPhotos.filter(p => p.blob && p.blob.size).map(p => `${p.date}|${p.blob.size}`));
    return (folder || []).filter(f => f && Number.isFinite(dayIndex(f.date)) && !(meta[f.uri] && meta[f.uri].hidden))
      .filter(f => !names.has(f.name) && !sizes.has(`${f.date}|${f.size}`))
      .map(f => ({ id: `folder:${f.uri}`, folder: true, uri: f.uri, name: f.name, size: f.size, date: f.date,
        posture: (meta[f.uri] && POSTURES.includes(meta[f.uri].posture)) ? meta[f.uri].posture : 'sin' }));
  }

  return { POSTURES, folderPhotos, groupByDate, weightForDate, photoId, filename, coverByDate, countIn, datesFor, defaultComparison, differences };
});
