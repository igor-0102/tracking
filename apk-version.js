/* Tracking · ¿hace falta instalar un APK nuevo? Compara la versión de la app Android instalada con la
   mínima que necesita la web (sube MIN_NATIVE cuando cambie algo nativo). Lógica pura con tests.
   v3.11.0: lee la última publicación de GitHub (RELEASES_API) para instalar el APK nuevo desde la app. */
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

  const RELEASES_API = 'https://api.github.com/repos/igor-0102/tracking/releases/latest';
  const ALLOWED = 'https://github.com/igor-0102/tracking/releases/';
  const DAY = 24 * 3600e3;

  /* Respuesta de RELEASES_API → { version, url, size } del APK, o null si no es una publicación de APK válida.
     Las etiquetas son «apk-v3.10.0-35» (versión y número de compilación). */
  function parseRelease(json) {
    const m = /^apk-v(\d+\.\d+\.\d+)/.exec((json && json.tag_name) || '');
    const asset = ((json && json.assets) || []).find(a => a && /\.apk$/i.test(a.name || '') && String(a.browser_download_url || '').startsWith(ALLOWED));
    if (!m || !asset) return null;
    return { version: m[1], url: asset.browser_download_url, size: Number(asset.size) || 0 };
  }

  /* ¿Toca buscar sola? Como mucho una vez al día (lastAt en ms). */
  const dueCheck = (lastAt, now) => !lastAt || now - lastAt >= DAY || now < lastAt;

  /* Aviso de Inicio: qué versión ofrecer (la última publicada, o la mínima si aún no se sabe cuál es) o null.
     No sale si ya la tienes o si dijiste «Ahora no» a esa versión o a una más nueva. required: la web la necesita. */
  function notice(installed, latest, dismissed, min = MIN_NATIVE) {
    if (!installed) return null;
    const target = latest && compare(latest.version, min) > 0 ? latest.version : min;
    if (compare(installed, target) >= 0) return null;
    if (dismissed && compare(dismissed, target) >= 0) return null;
    return { version: target, required: compare(installed, min) < 0 };
  }

  // 12345678 → «11,8 MB»
  const mb = bytes => `${(Math.round((Number(bytes) || 0) / 1048576 * 10) / 10).toFixed(1).replace('.', ',')} MB`;

  return { MIN_NATIVE, URL, RELEASES_API, ALLOWED, compare, needsUpdate, parseRelease, dueCheck, notice, mb };
});
