/* Tracking · fechas 'AAAA-MM-DD' compartidas por la lógica pura (pasos, resumen semanal…). Antes cada archivo tenía
   su copia de pad, iso, addDays y monday. Funciona en el navegador (window.IsoDate) y en Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.IsoDate = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  // Fecha local → 'AAAA-MM-DD'.
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // Las 12:00 evitan saltos raros con el cambio de hora.
  const at = date => new Date(`${date}T12:00:00`);
  const addDays = (date, n) => { const d = at(date); d.setDate(d.getDate() + n); return iso(d); };
  const dow = date => (at(date).getDay() + 6) % 7;       // 0 = lunes … 6 = domingo
  const monday = date => addDays(date, -dow(date));

  return { pad, iso, at, addDays, dow, monday };
});
