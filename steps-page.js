/* Tracking · página de pasos (v3.6.0): se abre tocando el velocímetro de Inicio.
   Velocímetro de hoy, barras de los últimos 7 o 30 días con la línea del objetivo, resumen y cambiar el objetivo. */
'use strict';

window.StepsPage = (() => {
  const nf = n => Steps.fmt(n);
  const goal = () => Steps.goalOf(S.stepsGoal);
  const GOALS = [5000, 6000, 7500, 8000, 10000, 12000, 15000, 20000];
  let range = 7;

  function barsSVG(days, g) {
    const W = 320, H = 130, top = 10, base = H - 18, max = Math.max(g, ...days.map(d => d.count)) * 1.08, bw = W / days.length;
    const y = v => base - (v / max) * (base - top);
    const bars = days.map((d, i) => {
      const h = Math.max(d.count ? 2 : 0, base - y(d.count));
      return `<rect x="${(i * bw + bw * 0.18).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(4, bw / 4).toFixed(1)}" class="st-bar${d.count >= g ? ' done' : ''}"><title>${fmtD(F.dayMon, d.date)}: ${nf(d.count)} pasos</title></rect>`;
    }).join('');
    const labels = range === 7 ? days.map((d, i) => `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 3}" class="st-axis">${['D', 'L', 'M', 'X', 'J', 'V', 'S'][new Date(`${d.date}T12:00:00`).getDay()]}</text>`).join('')
      : `<text x="2" y="${H - 3}" class="st-axis" text-anchor="start">${fmtD(F.dayMon, days[0].date)}</text><text x="${W - 2}" y="${H - 3}" class="st-axis" text-anchor="end">Hoy</text>`;
    return `<svg class="st-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pasos de los últimos ${days.length} días">${bars}
      <line x1="0" x2="${W}" y1="${y(g).toFixed(1)}" y2="${y(g).toFixed(1)}" class="st-goal"/>${labels}</svg>`;
  }

  function bodyHTML() {
    const log = S.stepsLog || {}, today = todayISO(), g = goal(), st = Steps.stats(log, today, g);
    const now = HealthUI.steps().today ?? log[today] ?? 0;
    const box = (label, val, sub = '') => `<div class="card stat"><div class="label">${label}</div><div class="val">${val}</div><div class="sub">${sub}</div></div>`;
    return `<div class="card steps-card">${Home.gaugeSVG(Steps.gauge(now, g))}</div>
      <div class="card"><div class="card-head"><h2>Pasos por día</h2><div class="seg seg-small" data-st-range>
        <button data-r="7" class="${range === 7 ? 'on' : ''}">7 días</button><button data-r="30" class="${range === 30 ? 'on' : ''}">30 días</button></div></div>
        ${barsSVG(Steps.lastDays(log, today, range), g)}<p class="fine">La línea es tu objetivo. En verde, los días que lo cumpliste.</p></div>
      <div class="stats">${box('Media 7 días', nf(st.avg7), 'sin contar hoy')}${box('Media 30 días', nf(st.avg30))}${box('Racha', `${st.streak} ${st.streak === 1 ? 'día' : 'días'}`, 'cumpliendo el objetivo')}</div>
      <div class="stats">${box('Objetivo cumplido', `${st.goalDays30} de 30`, 'últimos 30 días')}${box('Mejor día', st.best ? nf(st.best.count) : '—', st.best ? fmtD(F.dayMonYear, st.best.date) : '')}</div>
      <button class="row-btn" data-st-goal><span>Objetivo diario</span><small>${nf(g)} pasos</small></button>
      <p class="fine">${st.days ? `Tienes ${nf(st.days)} días de pasos guardados.` : 'Aún no hay días guardados.'} Los pasos llegan de Health Connect (Ajustes → Health Connect → «Traer todo el historial» para los años anteriores).</p>`;
  }

  async function pickGoal() {
    const g = goal();
    const v = await actionSheet('Objetivo de pasos al día', GOALS.map(n => ({ label: `${nf(n)} pasos`, value: n, on: n === g })));
    if (v == null) return false;
    S.stepsGoal = v;
    await saveSettings();
    Home.renderSteps();
    toast(`Objetivo: ${nf(v)} pasos al día`);
    return true;
  }

  function open() {
    const page = openPage();
    const paint = () => {
      page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-st-close aria-label="Volver">${backIcon}</button>
        <div class="page-bar-title"><b>Pasos</b><small>Objetivo: ${nf(goal())} al día</small></div><span></span></div><div class="page-body">${bodyHTML()}</div>`;
    };
    paint();
    page.el.addEventListener('click', async e => {
      if (e.target.closest('[data-st-close]')) return popLayer();
      const r = e.target.closest('[data-st-range] [data-r]');
      if (r) { range = Number(r.dataset.r); return paint(); }
      if (e.target.closest('[data-st-goal]') && (await pickGoal())) paint();
    });
  }
  // También desde Ajustes → Health Connect.
  document.addEventListener('click', e => { if (e.target.closest('[data-steps-goal]')) pickGoal(); });

  return { open, pickGoal };
})();
