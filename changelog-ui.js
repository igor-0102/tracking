/* Tracking · pantalla de novedades (Ajustes → Versión y novedades) y aviso único tras actualizar. */
(function () {
  'use strict';

  const fmtDate = iso => fmtD(F.dayMonYear, iso);
  const versionHTML = v => `<div class="card changelog-ver"><h3>Versión ${esc(v.version)} <small>${fmtDate(v.date)}</small></h3>
    <ul>${v.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`;

  function openAll() {
    const page = openPage();
    page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-close aria-label="Cerrar">${backIcon}</button>
      <div class="page-bar-title"><b>Novedades</b><small>Lo que trae cada versión</small></div><span></span></div>
      <div class="page-body">${Changelog.VERSIONS.map(versionHTML).join('')}</div>`;
    page.el.addEventListener('click', e => { if (e.target.closest('[data-close]')) popLayer(); });
  }

  function showUnseen(list) {
    genSheet.innerHTML = `<div class="grabber"></div><h2>Novedades</h2>${list.map(versionHTML).join('')}
      <button class="btn btn-primary btn-block" data-ok>Entendido</button>
      <button class="btn btn-ghost btn-block" data-all>Ver todas las versiones</button>`;
    genSheet.onclick = e => {
      if (e.target.closest('[data-ok]')) closeSheet();
      else if (e.target.closest('[data-all]')) { closeSheet(); setTimeout(openAll, 250); }
    };
    openSheet(genSheet, () => { genSheet.onclick = null; });
  }

  // Se llama una vez al arrancar, con los ajustes ya cargados.
  async function afterInit({ version, getSettings, saveSettings }) {
    const S = getSettings();
    if (S.seenVersion === version) return;
    // Quien ya usaba la app antes de esta función (sin `seenVersion`) ve lo nuevo de esta versión; quien empieza hoy, no.
    const seen = S.seenVersion || (S.firstUse && S.firstUse < todayISO() ? Changelog.VERSIONS[1]?.version : null);
    const list = Changelog.unseen(seen, version);
    if (list.length) {
      await new Promise(r => setTimeout(r, 900));
      if (openSheetEl) return;                       // hay otro panel abierto (p. ej. restaurar copia): se enseña otro día
      showUnseen(list);
    }
    S.seenVersion = version;
    await saveSettings();
  }

  $('#open-changelog')?.addEventListener('click', openAll);
  window.ChangelogUI = { afterInit, openAll };
})();
