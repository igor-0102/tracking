/* Tracking · escapar texto antes de meterlo en innerHTML (C61). Antes vivía en backup.js y no cambiaba «'».
   Funciona en el navegador (window.esc y window.TextSafe.esc) y en Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.TextSafe = api; root.esc = api.esc; }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  // Acepta cualquier valor: null y undefined dan '', los números se pasan a texto.
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => MAP[c]);

  return { esc };
});
