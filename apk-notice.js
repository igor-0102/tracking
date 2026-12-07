/* Tracking · aviso en Inicio cuando el APK instalado es más antiguo de lo que necesita la web. */
(function () {
  'use strict';

  async function installed() {
    if (typeof hasPlugin !== 'function' || !hasPlugin('App')) return null;
    try { return (await nativeCall('App', 'getInfo')).version || null; }
    catch (error) { console.warn('No se pudo leer la versión del APK:', error); return null; }
  }
  async function render() {
    const el = document.getElementById('home-apk');
    if (!el) return;
    const v = await installed();
    if (!ApkVersion.needsUpdate(v, S.apkDismissed)) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="card apk-card"><b>Hay una app de Android nueva</b>
      <p class="fine">Tienes la ${esc(v)}. La ${ApkVersion.MIN_NATIVE} trae el botón ⟳ del widget de pasos y tus pasos hora a hora (además de Health Connect, la carpeta de fotos y el GPS con la pantalla apagada). Instálala encima: no se borra nada.</p>
      <div class="apk-actions"><a class="btn btn-primary" href="${ApkVersion.URL}" target="_blank" rel="noopener">Descargar APK</a><button class="btn btn-secondary" data-apk-later>Ahora no</button></div></div>`;
  }
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-apk-later]')) return;
    S.apkDismissed = ApkVersion.MIN_NATIVE; saveSettings();
    document.getElementById('home-apk').innerHTML = '';
  });
  setTimeout(render, 1200);
  window.ApkNotice = { render };
})();
