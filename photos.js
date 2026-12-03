/* Tracking · cálculos puros de las fotos de progreso. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Photos = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const POSTURES = ['frente', 'perfil', 'espalda'];
  const dayIndex = iso => {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return NaN;
    const idx = Math.floor(Date.parse(`${iso}T00:00:00Z`) / 864e5);
    return new Date(idx * 864e5).toISOString().slice(0, 10) === iso ? idx : NaN;
  };
  function groupByDate(photos) {
    const groups = new Map();
    for (const photo of photos) {
      if (!Number.isFinite(dayIndex(photo.date)) || !POSTURES.includes(photo.posture)) continue;
      if (!groups.has(photo.date)) groups.set(photo.date, []);
      groups.get(photo.date).push(photo);
    }
    return [...groups].sort(([a], [b]) => b.localeCompare(a)).map(([date, items]) => ({
      date, photos: items.sort((a, b) => POSTURES.indexOf(a.posture) - POSTURES.indexOf(b.posture)),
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
  const photoId = (date, posture) => `${date}_${posture}`;
  const filename = (date, posture) => `${photoId(date, posture)}.jpg`;

  return { POSTURES, groupByDate, weightForDate, photoId, filename };
});
