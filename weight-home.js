/* Tracking · Peso → Resumen (sale de app.js en la v3.17.0): último peso, gráfico y objetivo, y nada más.
   El resto (ritmo, cambios, mínimo, IMC, tu semana, promedios e hitos) está en «Ver más datos», una página aparte.
   Cálculos en weight-trend.js; tu semana e hitos en weight-cards-ui.js. */
'use strict';

function renderHome() {
  const has = entries.length > 0;
  $('#welcome').hidden = has;
  $('#home-content').hidden = !has;
  if (!has) return;
  $('#summary').innerHTML = WeightHome.lastHTML();
  WeightHome.drawChart();
  $('#pace').innerHTML = `${WeightHome.goalHTML()}<div class="card list-wrap">${Nav.more('data-weight-more', 'Ritmo, cambios, mínimo, IMC, promedios e hitos')}</div>`;
}

window.WeightHome = (() => {
  const AVG_ROWS = 8;
  let page = null, allAverages = false;

  /* ---------- Resumen ---------- */
  function lastHTML() {
    const n = entries.length, last = entries[n - 1];
    return `<div class="card hero"><div class="hero-main">
        <div class="label">Último peso · ${last.date === todayISO() ? 'hoy' : fmtD(F.wdDayMon, last.date)}</div>
        <div class="big">${fmtKg(last.kg)}<span class="unit">kg</span></div></div>
      <div class="hero-side"><span class="label">Media 7 días</span><b>${fmt1(D.trend[n - 1])} kg</b></div></div>`;
  }
  function drawChart() {
    const pts = chartPoints();
    chart.setData(pts, S.goal);
    renderRanges();      // botones de periodo configurables (chart-ranges.js)
    // El objetivo y el mínimo ya llevan su nombre dentro del gráfico.
    $('#legend').innerHTML = '<span><i class="lg-dot"></i>Peso diario</span><span><i class="lg-line"></i>Media 7 días</span>';
    if (!$('#fs').hidden) fsChart.setData(pts, S.goal);
  }
  // Cuánto falta para el objetivo y qué parte del camino llevas (0–1).
  function goalState() {
    const left = D.trend[entries.length - 1] - S.goal, startGap = entries[0].kg - S.goal, reached = Math.abs(left) < 0.1;
    const same = startGap !== 0 && Math.sign(startGap) === Math.sign(left || startGap);
    return { left, startGap, reached, part: same ? clamp(1 - left / startGap, 0, 1) : reached ? 1 : 0 };
  }
  function goalHTML() {
    if (S.goal == null) return `<div class="card list-wrap">${Nav.row('data-goto="ajustes:weight"', 'Pon un peso objetivo', 'Y verás cuánto te falta')}</div>`;
    const g = goalState();
    // Todo a la izquierda: a la derecha lo tapa el botón «＋ Añadir».
    return `<div class="card" id="weight-goal"><div><h2>${g.reached ? '🎉 ¡Conseguido!' : `Te faltan ${fmt1(Math.abs(g.left))} kg`}</h2><span class="sub">${g.reached ? 'Tu objetivo:' : 'para llegar a'} ${fmtKg(S.goal)} kg</span></div>
      <div class="progress"><div style="width:${(g.part * 100).toFixed(1)}%"></div></div></div>`;
  }

  /* ---------- «Ver más datos» ---------- */
  function paceHTML(p) {
    if (!p) return '<div class="label">Ritmo actual</div><p class="fine">Hacen falta al menos 4 pesos en las últimas 4 semanas para calcularlo.</p>';
    const cls = Math.abs(p.perWeek) < 0.05 ? 'neutral' : tone(p.perWeek);
    return `<div class="label">Ritmo actual</div><div class="val ${cls}">${fmtSigned(p.perWeek, 2)} <span class="val-unit">kg/semana</span></div>
      <div class="sub">Tendencia de las últimas 4 semanas</div>`;
  }
  // Cuándo se alcanzaría el objetivo al ritmo actual (cálculo en weight-trend.js; aquí solo el texto).
  function projectionHTML(p) {
    if (S.goal == null) return '';
    const g = goalState(), r = WeightTrend.projection(p, S.goal, g.left, g.startGap);
    const text = r.kind === 'date' ? `Llegarías a ${fmtKg(S.goal)} kg hacia el <b>${fmtDi(F.dayMonYear, r.idx)}</b>.`
      : { reached: '🎉 ¡Objetivo conseguido!', wait: 'Cuando haya más datos te diré cuándo llegarías a tu objetivo.', far: 'Al ritmo actual tardarías más de 3 años en llegar a tu objetivo.',
        stable: 'Al ritmo actual estás estable: no te acercas al objetivo.', away: 'Al ritmo actual te estás alejando del objetivo.' }[r.kind];
    return `<div class="goal-box"><p class="projection">${text}</p>${dietTheoryLine(D.trend[entries.length - 1], S.goal)}</div>`;
  }
  const statHTML = (label, val, cls, sub) => `<div class="card stat"><div class="label">${label}</div><div class="val ${cls}">${val}</div><div class="sub">${sub}</div></div>`;
  function statsHTML() {
    const n = entries.length, last = entries[n - 1], first = entries[0], lastT = D.trend[n - 1], total = lastT - first.kg;
    const from = D.idx.findLastIndex(i => i <= D.idx[n - 1] - 30), d30 = from < 0 ? null : lastT - D.trend[from];
    const min = entries.reduce((a, e) => (e.kg < a.kg ? e : a)), b = bmi(last.kg);
    return `<div class="stats stats-2">
      ${statHTML('30 días', d30 == null ? '—' : fmtSigned(d30), d30 == null ? 'neutral' : tone(d30), d30 == null ? 'pocos datos' : 'con la media de 7 días')}
      ${statHTML('Total', fmtSigned(total), tone(total), `desde el ${fmtD(F.dayMonYear, first.date)}`)}
      ${statHTML('Mínimo', fmtKg(min.kg), 'good', fmtD(F.dayMonYear, min.date))}
      ${b ? statHTML('IMC', fmt1(b.v), 'neutral', b.cat) : statHTML('IMC', '—', 'neutral', '<button class="link" data-goto="ajustes:profile">Añadir estatura</button>')}</div>`;
  }

  /* ---------- Promedios por semanas o meses ---------- */
  const monday = idx => idx - ((weekday(idx) + 6) % 7);
  function averages() {
    const groups = new Map();
    entries.forEach((e, i) => {
      const key = S.avg === 'week' ? monday(D.idx[i]) : e.date.slice(0, 7);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e.kg);
    });
    return [...groups].map(([key, list]) => ({ key, avg: list.reduce((a, b) => a + b) / list.length, n: list.length }));
  }
  function averageName(key) {
    if (S.avg !== 'week') return cap(fmtD(F.monYear, key + '-01'));
    if (key === monday(isoToIdx(todayISO()))) return 'Esta semana';
    const end = key + 6, year = idxToISO(end).slice(0, 4), from = fmtDi(F.mon, key) === fmtDi(F.mon, end) ? `${fmtDi(F.day, key)}–` : `${fmtDi(F.dayMon, key)} – `;
    return from + fmtDi(F.dayMon, end) + (year === todayISO().slice(0, 4) ? '' : ` ${year}`);
  }
  function averagesHTML() {
    const rows = averages(), all = rows.map(r => r.avg), lo = Math.min(...all), hi = Math.max(...all);
    const row = (r, prev) => {
      const diff = prev ? r.avg - prev.avg : null, w = hi > lo ? 12 + ((r.avg - lo) / (hi - lo)) * 88 : 60;
      return `<div class="avg-row"><div class="avg-name">${averageName(r.key)}<small>${r.n} ${r.n === 1 ? 'peso' : 'pesos'}</small></div>
        <div class="avg-vals"><b>${fmt1(r.avg)} kg</b>${diff == null ? '<small class="sub">—</small>' : `<small class="${tone(diff)}">${fmtSigned(diff)} ${diff < -0.05 ? '↓' : diff > 0.05 ? '↑' : ''}</small>`}</div>
        <div class="avg-bar"><div style="width:${w.toFixed(1)}%"></div></div></div>`;
    };
    const list = rows.map((r, i) => row(r, rows[i - 1])).reverse(), shown = allAverages ? list : list.slice(0, AVG_ROWS);
    const seg = ['week', 'month'].map(v => `<button data-avg="${v}" class="${S.avg === v ? 'on' : ''}">${v === 'week' ? 'Semanas' : 'Meses'}</button>`).join('');
    return `<section class="card" id="weight-averages"><div class="card-head"><h2>Promedios</h2><div class="seg seg-small">${seg}</div></div>
      <div class="avg-list">${shown.join('')}</div>${list.length > shown.length ? `<button class="btn btn-ghost btn-block" data-avg-all>Ver todos (${list.length})</button>` : ''}</section>`;
  }

  function moreHTML() {
    const p = pace();
    return `<div class="card pace">${paceHTML(p)}${projectionHTML(p)}</div>${statsHTML()}${WeightCardsUI.weekHTML()}${averagesHTML()}${WeightCardsUI.badgesHTML()}`;
  }
  function openMore() {
    if (!entries.length || page) return;
    allAverages = false;
    page = Nav.page({ title: 'Más datos de tu peso', body: moreHTML });
    page.onClose = () => { page = null; };
    page.el.addEventListener('click', e => {
      const seg = e.target.closest('[data-avg]');
      if (seg) { S.avg = seg.dataset.avg; allAverages = false; saveSettings(); } else if (e.target.closest('[data-avg-all]')) allAverages = true; else return;
      page.el.querySelector('#weight-averages').outerHTML = averagesHTML();
    });
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-weight-more]')) openMore(); });

  return Object.freeze({ lastHTML, drawChart, goalHTML, openMore });
})();
