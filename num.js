/* Tracking · números compartidos por la lógica pura y la interfaz (C60). Antes cada archivo tenía su copia de round1.
   forAndroid prepara los que se mandan a la parte nativa.
   Funciona en el navegador (window.Num) y en Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Num = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // Redondeo a un decimal: 72.46 → 72.5.
  const round1 = n => Math.round(n * 10) / 10;

  // v3.16.0 · Capacitor (PluginCall.getDouble) da por no enviados los enteros que no caben en 32 bits, y todas las fechas en
  // milisegundos lo son. Con decimales sí llegan, y la parte nativa se queda con la parte entera.
  const forAndroid = opts => Object.fromEntries(Object.entries(opts || {}).map(([key, v]) => [key, Number.isInteger(v) && Math.abs(v) > 0x7fffffff ? v + 0.5 : v]));

  return { round1, forAndroid };
});
