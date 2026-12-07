/* Tracking · C74 · tarjeta «Semana de descarga» arriba en Entreno → Rutinas. Cálculo en deload.js; los ejercicios
   estancados son los que ya avisan en su ficha (ExerciseInsights.status, que respeta el interruptor de avisos). */
'use strict';

window.DeloadUI = (() => {
  const SIX_WEEKS = 42 * 86400000;

  function stalledCount() {
    if (!window.ExerciseInsights) return 0;
    const recent = new Set();
    const from = Date.now() - SIX_WEEKS;
    for (const w of G.workouts) { if (w.start < from) break; w.exercises.forEach(e => recent.add(e.exId)); }
    return [...recent].filter(id => ExerciseInsights.status(id)).length;
  }

  function html() {
    const weeks = GymCalc.streakWeeks(G.workouts.map(w => GymCalc.weekOfDay(isoToIdx(localISO(w.start)))), GymCalc.weekOfDay(isoToIdx(todayISO())));
    const enabled = !window.GymMotivation || GymMotivation.enabled();
    if (weeks < Deload.MIN_WEEKS || !enabled) return '';
    const stalled = stalledCount();
    if (!Deload.show({ weeks, stalled, hideUntil: S.deloadHideUntil, today: todayISO(), enabled })) return '';
    return `<div class="card deload-card"><div class="card-head"><h2>🧘 ¿Una semana más suave?</h2></div>
      <p class="sub">${Deload.text(weeks, stalled)}</p>
      <button class="btn btn-small" data-deload-hide>Ahora no</button></div>`;
  }

  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-deload-hide]')) return;
    S.deloadHideUntil = Deload.hideUntil(todayISO());
    e.target.closest('.deload-card')?.remove();
    await saveSettings();
    toast(`Vale, no te lo digo en ${Deload.HIDE_DAYS} días`);
  });

  return { html };
})();
