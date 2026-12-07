/* Tracking · C80 · aviso de copia de seguridad en Inicio (sustituye al banner que salía arriba en todas las pestañas).
   Cálculo en backup-nudge.js. «Exportar ahora» llama a exportFile (backup.js); la ✕ lo esconde 14 días. */
'use strict';

window.BackupNudgeUI = (() => {
  function html() {
    const r = BackupNudge.check({ lastBackup: S.lastBackup, hideUntil: S.backupNudgeHide, weights: entries.length, workouts: G.workouts.length, today: todayISO() });
    if (!r) return '';
    const t = BackupNudge.text(r, typeof isNative === 'function' && isNative());
    return `<div class="card backup-nudge"><span class="bn-ico" aria-hidden="true">💾</span><span class="bn-text"><b>${t.head}</b><small>${t.sub}</small></span>
      <button class="icon-btn icon-btn-sm" data-bn-hide aria-label="Ocultar el aviso ${BackupNudge.HIDE_DAYS} días">✕</button>
      <button class="btn btn-small btn-primary bn-go" data-action="export">Exportar ahora</button></div>`;
  }

  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-bn-hide]')) return;
    S.backupNudgeHide = BackupNudge.hideUntil(todayISO());
    e.target.closest('.backup-nudge')?.remove();
    await saveSettings();
  });

  return { html };
})();
