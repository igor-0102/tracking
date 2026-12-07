/* Tracking · C81 · tamaños del espacio usado («14 MB (fotos 11 MB)»). Lógica pura con tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StorageSize = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // 1536 → «1,5 KB»; 14 600 000 → «14 MB». Una cifra decimal por debajo de 10.
  function fmt(bytes) {
    const b = Math.max(0, Number(bytes) || 0);
    if (b < 1024) return `${Math.round(b)} B`;
    const units = ['KB', 'MB', 'GB'];
    let v = b / 1024, i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    const n = v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
    return `${String(n).replace('.', ',')} ${units[i]}`;
  }

  /* Línea de «Espacio usado». usage: bytes usados (navigator.storage.estimate) · photos: bytes de fotos o null. */
  function line(usage, photos) {
    if (!(Number(usage) >= 0)) return '';
    return `Espacio usado: ${fmt(usage)}${photos > 0 ? ` (fotos ${fmt(Math.min(photos, usage))})` : ''}`;
  }

  // Suma el tamaño de las fotos guardadas ({ blob, thumb }), sin contar lo que no sea un Blob.
  const photosBytes = list => (list || []).reduce((a, p) => a + ['blob', 'thumb'].reduce((s, k) => s + ((p && p[k] && p[k].size) || 0), 0), 0);

  return { fmt, line, photosBytes };
});
