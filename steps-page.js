/* Tracking · página de pasos (v3.6.0): se abre tocando el velocímetro de Inicio.
   Velocímetro de hoy, barras de los últimos 7 o 30 días con la línea del objetivo, resumen y cambiar el objetivo.
   v3.7.0: km y kcal aproximados (C40), calendario (C39, steps-calendar-ui.js), Excel (C44, steps-xlsx.js) y
   pasos por horas de un día (steps-day-ui.js; tocar una barra elige el día).
   v3.17.0: la semana contra la pasada, las medias, la racha y los pasos con el peso están en «Ver más datos» (openMore). */
'use strict';

window.StepsPage = (() => {
  const nf = n => Steps.fmt(n);
  const goal = () => Steps.goalOf(S.stepsGoal);
  const GOALS = [5000, 6000, 7500, 8000, 10000, 12000, 15000, 20000];
  let range = 7, day = null, repaint = null, more = null;  // more: la página «Más datos», si está abierta

  function barsSVG(days, g) {
    const W = 320, H = 130, top = 10, base = H - 18, max = Math.max(g, ...days.map(d => d.count)) * 1.08, bw = W / days.length;
    const y = v => base - (v / max) * (base - top);
    const bars = days.map((d, i) => {
      const h = Math.max(d.count ? 2 : 0, base - y(d.count));
      return `<rect x="${(i * bw + bw * 0.18).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(4, bw / 4).toFixed(1)}" class="st-bar${d.count >= g ? ' done' : ''}${d.date === day ? ' picked' : ''}" data-st-pick="${d.date}"><title>${fmtD(F.dayMon, d.date)}: ${nf(d.count)} pasos</title></rect>`;
    }).join('');
    const labels = range === 7 ? days.map((d, i) => `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 3}" class="st-axis">${['D', 'L', 'M', 'X', 'J', 'V', 'S'][new Date(`${d.date}T12:00:00`).getDay()]}</text>`).join('')
      : `<text x="2" y="${H - 3}" class="st-axis st-start">${fmtD(F.dayMon, days[0].date)}</text><text x="${W - 2}" y="${H - 3}" class="st-axis st-end">Hoy</text>`;
    return `<svg class="st-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pasos de los últimos ${days.length} días. ${days.map(d => `${fmtD(F.dayMon, d.date)}: ${nf(d.count)}${d.count >= g ? ', cumplido' : ''}`).join('; ')}">${bars}
      <line x1="0" x2="${W}" y1="${y(g).toFixed(1)}" y2="${y(g).toFixed(1)}" class="st-goal"/>${labels}</svg>`;
  }

  // Tarjeta «Pasos por día» sola: al cambiar Semana/Mes o tocar una barra se repinta solo ella (la página no salta arriba).
  function barsCardHTML() {
    const g = goal();
    return `<div class="card"><div class="card-head"><h2>Pasos por día</h2><div class="seg seg-small" data-st-range>
        <button data-r="7" class="${range === 7 ? 'on' : ''}">Semana</button><button data-r="30" class="${range === 30 ? 'on' : ''}">Mes</button></div></div>
        ${barsSVG(Steps.lastDays(S.stepsLog || {}, todayISO(), range), g)}<p class="fine">En verde, los días que cumpliste. Toca uno para verlo por horas.</p></div>`;
  }

  // Tarjetas de medias, racha y mejor día (C62: de cuántos días es la media; C63: mejor racha; C64: mejor día tocable).
  function statsHTML(st, log, g, box) {
    const days = n => `${n} ${n === 1 ? 'día' : 'días'}`, top = StepsBadges.bestStreak(log, g);
    const best = st.best ? `<button class="card stat stat-btn" data-st-best="${esc(st.best.date)}" aria-label="Ver el mejor día por horas"><div class="label">Mejor día ›</div><div class="val">${nf(st.best.count)}</div><div class="sub">${fmtD(F.dayMonYear, st.best.date)}</div></button>`
      : box('Mejor día', '—');
    return `${box('Media 7 días', nf(st.avg7), Steps.avgNote(st.avg7Days, 7))}${box('Media 30 días', nf(st.avg30), `${Steps.avgNote(st.avg30Days, 30)} · objetivo cumplido ${st.goalDays30} de 30`)}
      ${box('Racha', days(st.streak), `cumpliendo el objetivo${top > st.streak ? `<br>Tu mejor racha: ${days(top)}` : ''}`)}${best}`;
  }

  function bodyHTML() {
    const g = goal(), now = HealthUI.steps().today ?? (S.stepsLog || {})[todayISO()] ?? 0;
    return `<div class="card steps-card">${Home.gaugeSVG(Steps.gauge(now, g))}${now ? `<small class="gauge-walk">≈ ${Steps.fmtKm(Steps.walk(now, Home.body()).km)} km andados</small>` : ''}</div>
      <div class="st-tools"><button class="btn" data-st-cal>📅 Calendario</button><button class="btn" data-st-badges>🏅 Logros</button><button class="btn" data-st-xlsx aria-label="Exportar a Excel">⬇ Excel</button></div>
      <div id="st-goal-hint"></div><div id="st-day"></div><div id="st-bars">${barsCardHTML()}</div>
      <div class="card list-wrap">${Nav.row('data-st-goal', 'Objetivo diario', `${nf(g)} pasos`)}
        ${Nav.more('data-st-more', 'Tu semana, medias, racha, y pasos con tu peso')}</div>`;
  }
  function moreHTML() {
    const log = S.stepsLog || {}, g = goal(), st = Steps.stats(log, todayISO(), g), stride = String(Steps.walk(1, Home.body()).stride).replace('.', ',');
    const box = (label, val, sub = '') => `<div class="card stat"><div class="label">${label}</div><div class="val">${val}</div><div class="sub">${sub}</div></div>`;
    return `${StepsInsightsUI.weekHTML()}<div class="stats stats-2">${statsHTML(st, log, g, box)}</div>${StepsInsightsUI.weightHTML()}
      <p class="fine center">${st.days ? `Tienes ${nf(st.days)} días guardados. ` : ''}Los km y las kcal son aproximados (zancada de ${stride} m).</p>
      ${HealthUI.steps().available ? '<p class="fine center">¿Faltan años? <button class="link-btn" data-goto="ajustes:health">Tráelos de Health Connect</button></p>' : ''}`;
  }

  async function pickGoal() {
    const g = goal();
    const v = await actionSheet('Objetivo de pasos al día', GOALS.map(n => ({ label: `${nf(n)} pasos`, value: n, on: n === g })));
    if (v == null) return false;
    S.stepsGoal = v;
    await saveSettings();
    Home.renderSteps();
    window.HealthUI?.pushWidget();
    toast(`Objetivo: ${nf(v)} pasos al día`);
    return true;
  }

  // C44 · Excel con un día por fila y gráfico de barras (mismo camino que el Excel de pesos).
  async function exportExcel() {
    if (!Object.keys(S.stepsLog || {}).length) return toast('No hay pasos que exportar');
    const blob = StepsXlsx.create(S.stepsLog, goal()), name = `tracking-pasos-${todayISO()}.xlsx`;
    await exportBlob(blob, name, { title: 'Pasos de Tracking', dialogTitle: 'Guardar o enviar Excel', shared: 'Excel exportado', downloaded: 'Excel descargado', failed: 'No se pudo exportar el Excel' });
  }

  // Repinta solo «Pasos por día» y, si cambia el día elegido, la tarjeta «Por horas».
  function paintPart(root, withDay) {
    const bars = root.querySelector('#st-bars');
    if (bars) bars.innerHTML = barsCardHTML();
    if (withDay) StepsDayUI.render(root.querySelector('#st-day'), day || todayISO());
  }

  function open() {
    if (repaint) return repaint();   // ya abierta (p. ej. al tocar el widget otra vez): no apilar otra igual
    const page = openPage();
    const paint = () => {
      const top = page.el.querySelector('.page-body')?.scrollTop || 0;   // repintar sin volver arriba
      page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-st-close aria-label="Volver">${backIcon}</button>
        <div class="page-bar-title"><b>Pasos</b><small>Objetivo: ${nf(goal())} al día</small></div><span></span></div><div class="page-body">${bodyHTML()}</div>`;
      const body = page.el.querySelector('.page-body');
      if (body && top) body.scrollTop = top;
    };
    const paint2 = () => {
      paint();
      StepsDayUI.render(page.el.querySelector('#st-day'), day || todayISO());
      window.StepsInsightsUI?.render(page.el, paint2);
    };
    day = null;
    repaint = () => { paint2(); return true; };
    page.onClose = () => { repaint = null; };
    paint2();
    page.el.addEventListener('click', async e => {
      if (e.target.closest('[data-st-close]')) return popLayer();
      if (e.target.closest('[data-st-cal]')) return StepsCalendarUI.open();
      if (e.target.closest('[data-st-xlsx]')) return exportExcel();
      if (e.target.closest('[data-st-badges]')) return StepsBadgesUI.open();
      if (e.target.closest('[data-st-more]')) return openMore();
      const pick = e.target.closest('[data-st-pick], [data-st-day]');
      if (pick) { day = pick.dataset.stPick || todayISO(); return paintPart(page.el, true); }
      const r = e.target.closest('[data-st-range] [data-r]');
      if (r) { range = Number(r.dataset.r); return paintPart(page.el, false); }
      if (e.target.closest('[data-st-goal]') && (await pickGoal())) paint2();
    });
  }

  function openMore() {
    more = Nav.page({ title: 'Más datos de tus pasos', body: moreHTML });
    more.onClose = () => { more = null; };
    more.el.addEventListener('click', e => { const b = e.target.closest('[data-st-best]'); if (b) { popLayer(); openDay(b.dataset.stBest); } });
  }

  /* C52 · Elegir un día desde el calendario: la página de pasos (abierta debajo) enseña ese día por horas. */
  function openDay(date) {
    if (!repaint) open();
    day = date;
    repaint();
    document.querySelector('.page #st-day')?.scrollIntoView({ block: 'start' });
  }

  /* v3.9.0 · Repinta la página si está abierta (al llegar los pasos de hoy). */
  const refresh = () => { if (repaint) repaint(); if (more) more.draw(); };

  return { open, openDay, openMore, pickGoal, refresh, exportExcel };
})();
