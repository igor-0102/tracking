/* Tracking · v3.17.0 · Entreno → Historial: el calendario y tus entrenos por meses, en una línea cada uno.
   Tus músculos (muscle-map-ui.js), las estadísticas (últimas 12 semanas) y tu año (year-review-ui.js) tienen su página.
   El buscador: gym-history-search.js. */
'use strict';

let histLimit = 30;                                        // entrenos a la vista: lo suben «Ver más» y el buscador
function weekStartMs(ms) {
  const d = new Date(ms); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

window.GymHistory = (() => {
  const METRICS = [['count', 'Entrenos'], ['vol', 'Volumen'], ['dur', 'Tiempo']];

  /* ---------- Estadísticas ---------- */
  function weeks() {
    const now = weekStartMs(Date.now()), list = [];
    for (let i = 11; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i * 7); list.push({ t: d.getTime(), count: 0, vol: 0, dur: 0 }); }
    for (const w of G.workouts) {
      const start = weekStartMs(w.start), week = list.find(x => x.t === start);
      if (week) { week.count++; week.vol += wVolume(w); week.dur += (w.end - w.start) / 60000; }
      if (start < list[0].t) break;
    }
    return list;
  }
  function valueText(metric, v) {
    if (metric === 'count') return String(v);
    if (metric === 'vol') return GymUnits.compactWeight(v);
    return v >= 60 ? `${Math.floor(v / 60)}h${pad2(Math.round(v % 60))}` : `${Math.round(v)}m`;
  }
  function chartHTML() {
    const list = weeks(), metric = METRICS.some(m => m[0] === S.gymStat) ? S.gymStat : 'count', now = list[list.length - 1];
    const max = Math.max(1, ...list.map(x => x[metric]));
    return `<div class="card"><div class="card-head"><h2>Últimas 12 semanas</h2></div>
      <div class="seg seg-small seg-block" id="stat-seg">${METRICS.map(([k, l]) => `<button data-st="${k}" class="${k === metric ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="bars">${list.map(x => `<div class="bar-col"><small>${x[metric] ? valueText(metric, x[metric]) : ''}</small><div class="bar" style="height:${(x[metric] / max * 100).toFixed(1)}%"></div><span>${new Date(x.t).getDate()}/${new Date(x.t).getMonth() + 1}</span></div>`).join('')}</div>
      <p class="fine center">Esta semana: <b>${now.count}</b> ${now.count === 1 ? 'entreno' : 'entrenos'} · ${GymUnits.formatVolume(now.vol)} ${GymUnits.unitFor('weight')}</p></div>`;
  }
  function openStats() {
    const pg = Nav.page({ title: 'Estadísticas de entreno', body: () => chartHTML() + MusclesUI.statsCard() });
    pg.el.addEventListener('click', e => {
      const b = e.target.closest('[data-st]');
      if (b) { S.gymStat = b.dataset.st; saveSettings(); pg.draw(); }
    });
  }

  /* ---------- Lista ---------- */
  // Lo que más dice de cada uno: los km si los tiene; si no, las series.
  function whatText(w) {
    const km = w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.km || 0), 0), 0), sets = wSetCount(w);
    if (km) return `${GymUnits.formatDistance(Math.round(km * 100) / 100)} ${GymUnits.unitFor('distance')}`;
    return sets ? nOf(sets, 'serie') : '';
  }
  const rowHTML = w => `<button class="hist-row nav-row" data-wid="${esc(w.id)}"><span class="hist-date">${esc(w.title)}<small>${
    [fmtWDate(w.start), fmtDur(w.end - w.start), whatText(w)].filter(Boolean).join(' · ')}</small></span>${chevIcon}</button>`;
  function listHTML() {
    const months = new Map(), left = G.workouts.length - histLimit;
    for (const w of G.workouts.slice(0, histLimit)) {
      const month = localISO(w.start).slice(0, 7);
      if (!months.has(month)) months.set(month, []);
      months.get(month).push(w);
    }
    return [...months].map(([month, list]) => `<section class="wk-month"><div class="month-head"><span>${cap(fmtD(F.monYear, `${month}-01`))}</span></div>
      <div class="card list-wrap">${list.map(rowHTML).join('')}</div></section>`).join('')
      + (left > 0 ? `<button class="btn btn-ghost btn-block" data-more>Ver más (${left})</button>` : '');
  }
  function html() {
    if (!G.workouts.length) return `<p class="fine center">Aún no hay entrenos. ¡Empieza el primero!</p>
      <div class="card list-wrap">${Nav.row('data-goto="ajustes:apps"', '¿Vienes de otra app?', 'Trae tu historial de Hevy, Strong o FitNotes')}</div>`;
    return `${calendarHTML()}<div class="card list-wrap">${Nav.row('data-muscles="week"', 'Tus músculos', 'Qué has trabajado y tu nivel de fuerza')}${Nav.row('data-gym-stats', 'Estadísticas', 'Tus últimas 12 semanas')}${Nav.row(`data-yr="${YearReviewUI.year()}"`, `Tu ${YearReviewUI.year()}`, 'El resumen del año')}</div>${listHTML()}`;
  }

  document.getElementById('gym-historial').addEventListener('click', e => {
    if (e.target.closest('[data-more]')) { histLimit += 50; renderGymHistory(); return; }
    const row = e.target.closest('[data-wid]');
    if (row) openWorkoutDetail(row.dataset.wid);
  });
  document.addEventListener('click', e => { if (e.target.closest('[data-gym-stats]')) openStats(); });
  return Object.freeze({ html, openStats });
})();

/* La llama gymRenderAll (gym.js) y paint.js la aplaza si no se ve. */
function renderGymHistory() { document.getElementById('gym-hist-list').innerHTML = GymHistory.html(); }
