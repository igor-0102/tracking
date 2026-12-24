/* Tracking · C53 · Inicio: tarjeta plegable con el resumen de la semana anterior (solo los lunes).
   Cálculos en week-summary.js. Se abre al tocarla y se cierra con ✕ hasta el lunes siguiente (S.weekSummaryClosed). */
'use strict';

window.WeekSummaryUI = (() => {
  const nf = n => Steps.fmt(n);
  const kg = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtKg(Math.abs(v))} kg`;

  function data() {
    const weights = entries.map((e, i) => ({ date: e.date, trend: D.trend[i] }));
    const workouts = G.workouts.map(w => ({ date: localISO(w.start), exercises: w.exercises }));
    return WeekSummary.build({ log: S.stepsLog, goal: Steps.goalOf(S.stepsGoal), today: todayISO(), workouts, weights });
  }

  function html() {
    if (!WeekSummary.show(todayISO(), S.weekSummaryClosed)) return '';
    const r = data(), st = r.steps;
    if (!st.days && !r.workouts && r.weight == null) return '';
    const row = (label, val) => `<li><span>${label}</span><b>${val}</b></li>`;
    const best = r.best ? row('Mejor marca', `${esc(exName(r.best.exId))} · ${fmtKg(r.best.kg)} kg × ${r.best.reps}`) : '';
    return `<details class="card week-sum"><summary><span><b>Tu semana pasada</b><small>${esc(fmtD(F.dayMon, r.from))} – ${esc(fmtD(F.dayMon, r.to))} · toca para verla</small></span>
      <button class="icon-btn icon-btn-sm" data-ws-close aria-label="Cerrar el resumen hasta el lunes que viene">✕</button></summary>
      <ul class="ws-list">${st.days ? row('Pasos', `${nf(st.total)} · media ${nf(st.avg)}`) + row('Días con objetivo', `${st.goalDays} de 7`) : ''}
      ${row('Entrenos', r.workouts)}${r.weight != null ? row('Peso (media 7 días)', kg(r.weight)) : ''}${best}</ul></details>`;
  }

  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-ws-close]')) return;
    e.preventDefault();
    S.weekSummaryClosed = todayISO();
    Home.renderNotices();
    await saveSettings();
  });

  return { html, data };
})();
