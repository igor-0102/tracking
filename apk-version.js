/* Tracking · ¿hace falta instalar un APK nuevo? Compara la versión de la app Android instalada con la
   mínima que necesita la web (sube MIN_NATIVE cuando cambie algo nativo). Lógica pura con tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ApkVersion = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const MIN_NATIVE = '3.10.0';
  const URL = 'https://github.com/igor-0102/tracking/releases/latest/download/Tracking.apk';
  const parts = v => String(v || '').split(/[.+-]/).slice(0, 3).map(n => parseInt(n, 10) || 0);
  function compare(a, b) {
    const x = parts(a), y = parts(b);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1;
    return 0;
  }
  // installed: versión del APK (null si no se sabe). dismissed: versión mínima para la que el usuario ya cerró el aviso.
  const needsUpdate = (installed, dismissed, min = MIN_NATIVE) => !!installed && compare(installed, min) < 0 && dismissed !== min;

  return { MIN_NATIVE, URL, compare, needsUpdate };
});
