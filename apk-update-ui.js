/* Tracking · v3.11.0 · actualizar la app de Android sin entrar en GitHub.
   Busca la última publicación (al tocar «Buscar actualizaciones» y, sola, como mucho una vez al día), la descarga con
   una barra de progreso (plugin nativo ApkUpdater) y abre la pantalla de instalar de Android, donde se toca «Actualizar».
   Solo pregunta a GitHub qué versión hay: no envía ningún dato. La lógica (versiones, una vez al día) está en apk-version.js.
   Guarda en S: apkLatest { version, url, size } y apkCheckAt (ms). */
'use strict';

window.ApkUpdate = (() => {
  let installing = false;
  const selfInstall = () => typeof hasPlugin === 'function' && hasPlugin('ApkUpdater');

  /* Versión del APK instalado (null en la web o si no se sabe). */
  async function installed() {
    if (typeof hasPlugin !== 'function' || !hasPlugin('App')) return null;
    try { return (await nativeCall('App', 'getInfo')).version || null; }
    catch (error) { console.warn('No se pudo leer la versión del APK:', error); return null; }
  }

  /* Pregunta a GitHub por la última publicación y la guarda. null si no se pudo. */
  async function fetchLatest() {
    const res = await fetch(ApkVersion.RELEASES_API, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`GitHub respondió ${res.status}`);
    const latest = ApkVersion.parseRelease(await res.json());
    S.apkCheckAt = Date.now();
    if (latest) S.apkLatest = latest;
    await saveSettings();
    return latest;
  }

  /* Sola, al abrir la app: como mucho una vez al día y solo en la app de Android. */
  async function auto() {
    if (!navigator.onLine || !ApkVersion.dueCheck(S.apkCheckAt, Date.now()) || !(await installed())) return;
    try { await fetchLatest(); } catch (error) { console.warn('Buscar app nueva:', error); }
    window.ApkNotice?.render();
  }

  /* ---------- Ajustes → Buscar actualizaciones ---------- */
  function boxHTML(v, latest, error) {
    if (error) return '<p class="fine center">No se pudo comprobar la app de Android. Prueba más tarde.</p>';
    if (!latest || ApkVersion.compare(latest.version, v) <= 0) return `<p class="fine center">App de Android: tienes la última (${esc(v)}).</p>`;
    return `<p class="fine center">Hay una app de Android nueva: <b>${esc(latest.version)}</b> (tienes la ${esc(v)}).</p>
      <button class="btn btn-primary btn-block" data-apk-install>Instalar app ${esc(latest.version)} · ${ApkVersion.mb(latest.size)}</button>`;
  }
  async function manual() {
    const box = document.getElementById('apk-update-box'), v = await installed();
    if (!box || !v) return;
    box.innerHTML = '<p class="fine center">Buscando la app de Android…</p>';
    let latest = null, error = null;
    try { latest = await fetchLatest(); } catch (e) { error = e; console.warn('Buscar app nueva:', e); }
    box.innerHTML = boxHTML(v, latest, error);
    window.ApkNotice?.render();
  }

  /* ---------- Instalar ---------- */
  async function permission() {
    const r = await nativeCall('ApkUpdater', 'canInstall');
    if (r && r.allowed) return true;
    const ok = await ask({ title: 'Permiso para actualizar', message: 'Android necesita que permitas a Tracking instalar actualizaciones. Se abrirá el ajuste: activa «Permitir de esta fuente» y vuelve.', ok: 'Abrir ajuste', cancel: 'Ahora no' });
    if (!ok) return false;
    const after = await nativeCall('ApkUpdater', 'openInstallSettings');
    if (!(after && after.allowed)) toast('Sin ese permiso no se puede actualizar desde la app');
    return !!(after && after.allowed);
  }
  // Texto del botón mientras descarga: «Descargando… 45 %».
  async function listen(btns) {
    const set = text => btns.forEach(b => { b.textContent = text; });
    set('Descargando…');
    const h = await Promise.resolve(window.Capacitor.addListener('ApkUpdater', 'progress', p => {
      if (p && p.total > 0) set(`Descargando… ${Math.round((p.loaded / p.total) * 100)} %`);
    }));
    return { set, stop: () => h?.remove?.() };
  }
  async function install() {
    if (installing) return;
    const latest = S.apkLatest || { version: ApkVersion.MIN_NATIVE, url: ApkVersion.URL, size: 0 };
    if (!selfInstall()) {   // APK antiguo, sin el instalador: esta vez a mano
      window.open(latest.url, '_blank');
      return toast('Esta vez se descarga con el navegador; desde la app 3.11.0 se instala desde aquí');
    }
    if (G.active && !(await ask({ title: 'Entreno en curso', message: 'Al instalar, la app se cierra un momento. El entreno se guarda para que puedas continuarlo.', ok: 'Instalar', cancel: 'Ahora no' }))) return;
    if (G.active) await saveActive(true);
    if (!(await permission())) return;
    installing = true;
    const btns = [...document.querySelectorAll('[data-apk-install]')];
    btns.forEach(b => { b.disabled = true; });
    const ui = await listen(btns);
    try {
      await nativeCall('ApkUpdater', 'install', { url: latest.url });
      ui.set('Toca «Actualizar» en la pantalla de Android');
    } catch (error) {
      console.warn('Instalar app nueva:', error);
      toast('No se pudo descargar la actualización. Prueba más tarde.');
      ui.set(`Instalar app ${latest.version}`);
    }
    ui.stop();
    btns.forEach(b => { b.disabled = false; });
    installing = false;
  }

  document.addEventListener('click', e => {
    if (e.target.closest('[data-apk-install]')) install();
    else if (e.target.closest('#check-updates')) manual();
  });
  setTimeout(auto, 3000);

  return { installed, fetchLatest, auto, manual, install, boxHTML };
})();
