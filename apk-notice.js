/* Tracking · aviso en Inicio cuando hay una app de Android más nueva que la instalada: la que necesita la web
   (MIN_NATIVE) o la última publicada (v3.11.0, la busca apk-update-ui.js). «Instalar» la descarga e instala desde aquí. */
(function () {
  'use strict';

  let notice = null, version = '';

  async function render() {
    if (!window.ApkUpdate) return;
    version = await ApkUpdate.installed();
    notice = ApkVersion.notice(version, S.apkLatest, S.apkDismissed);
    Home.renderNotices();
  }
  /* El aviso de ahora, o null. required: sin esa app algo no funciona (sale el primero). La llama home.js. */
  function current() {
    if (!notice) return null;
    const why = notice.required
      ? 'Trae tus carreras enteras, con mapa, pulso y ritmo, y pega tus entrenos de Hevy con un toque.'
      : 'Mira lo que trae en Ajustes → Versión y novedades.';
    return { required: !!notice.required, html: `<div class="card apk-card"><b>Hay una app de Android nueva (${esc(notice.version)})</b>
      <p class="fine">Tienes la ${esc(version)}. ${why} Se descarga aquí mismo y Android te pide tocar «Actualizar». No se borra nada.</p>
      <div class="apk-actions"><button class="btn btn-primary" data-apk-install>Instalar</button><button class="btn btn-secondary" data-apk-later="${esc(notice.version)}">Ahora no</button></div></div>` };
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-apk-later]');
    if (!b) return;
    S.apkDismissed = b.dataset.apkLater; saveSettings();
    notice = null;
    Home.renderNotices();
  });
  setTimeout(render, 1200);
  window.ApkNotice = { render, current };
})();
