/* Tracking · aviso en Inicio cuando hay una app de Android más nueva que la instalada: la que necesita la web
   (MIN_NATIVE) o la última publicada (v3.11.0, la busca apk-update-ui.js). «Instalar» la descarga e instala desde aquí. */
(function () {
  'use strict';

  async function render() {
    const el = document.getElementById('home-apk');
    if (!el || !window.ApkUpdate) return;
    const v = await ApkUpdate.installed(), n = ApkVersion.notice(v, S.apkLatest, S.apkDismissed);
    if (!n) { el.innerHTML = ''; return; }
    const why = n.required
      ? 'Trae el botón ⟳ del widget de pasos y tus pasos hora a hora (además de Health Connect, la carpeta de fotos y el GPS con la pantalla apagada).'
      : 'Mira lo que trae en Ajustes → Acerca de → «Novedades».';
    el.innerHTML = `<div class="card apk-card"><b>Hay una app de Android nueva (${esc(n.version)})</b>
      <p class="fine">Tienes la ${esc(v)}. ${why} Se descarga aquí mismo y Android te pide tocar «Actualizar». No se borra nada.</p>
      <div class="apk-actions"><button class="btn btn-primary" data-apk-install>Instalar</button><button class="btn btn-secondary" data-apk-later="${esc(n.version)}">Ahora no</button></div></div>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-apk-later]');
    if (!b) return;
    S.apkDismissed = b.dataset.apkLater; saveSettings();
    document.getElementById('home-apk').innerHTML = '';
  });
  setTimeout(render, 1200);
  window.ApkNotice = { render };
})();
