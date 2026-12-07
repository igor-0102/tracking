/* Tracking · C70 · línea «Esta semana: 5 de 6 días cumplidos · +650 kcal extra · ≈ −0,4 kg previstos» bajo
   la tira de 7 días de «Dieta cumplida». Cálculos en diet-week.js. */
'use strict';

window.DietWeekUI = (() => {
  function html() {
    const pc = profileCalc(), wk = Nutri.weeklyChangeKg(dietKcalNow(), pc.get);
    const r = DietWeek.summary(Dt.log, todayISO(), wk);
    if (!r.marked) return '';
    const parts = [`<b>${r.ok} de ${r.marked}</b> ${r.marked === 1 ? 'día cumplido' : 'días cumplidos'}`];
    if (r.extra) parts.push(`${r.extra > 0 ? '+' : '−'}${fK(Math.abs(r.extra))} kcal extra`);
    if (r.kg != null) parts.push(Math.abs(r.kg) < 0.05 ? 'peso estable previsto' : `≈ ${fmtSigned(r.kg, 1)} kg previstos`);
    return `<p class="fine diet-week">Esta semana: ${parts.join(' · ')}</p>`;
  }
  return { html };
})();
