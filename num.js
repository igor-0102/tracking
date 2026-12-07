/* Tracking · números compartidos por la lógica pura y la interfaz (C60). Antes cada archivo tenía su copia de round1.
   Funciona en el navegador (window.Num) y en Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Num = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // Redondeo a un decimal: 72.46 → 72.5.
  const round1 = n => Math.round(n * 10) / 10;

  return { round1 };
});
