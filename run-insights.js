/* Tracking · Correr: tarjeta «Tus ritmos» (C36) y «Comparar con…» en una actividad (C37).
   Lógica en run-predict.js y run-compare.js; aquí solo se pinta. */
'use strict';

window.RunInsights = (() => {
  const mi = () => GymUnits.unitFor('distance') === 'mi';
  const paceTxt = secPerKm => RunUI.fmtPace(secPerKm && (mi() ? secPerKm * 1.609344 : secPerKm));
  const short = secPerKm => paceTxt(secPerKm).replace(/ min.*/, '');
  const range = ([a, b]) => `${short(a)}–${short(b)} min/${GymUnits.unitFor('distance')}`;

  /* ---------- C36 · Tus ritmos ---------- */
  function paceCardHTML(acts, type) {
    if (type !== 'run') return '';
    const list = RunPredict.predict(acts, todayISO(), 'run');
    if (!list.length) return '';
    const five = list.find(x => x.label === '5 km'), z = RunPredict.trainingPaces(five.paceSecPerKm);
    const row = (l, v, s) => `<div class="pr-row"><span>${l}<small>${s}</small></span><b>${v}</b></div>`;
    return `<section class="card"><div class="card-head"><h2>Tus ritmos</h2><span class="sub">es una estimación</span></div>
      <div class="list-wrap">${list.map(p => row(esc(p.label), RunStats.fmtTime(p.ms), p.exact ? 'Tu mejor marca reciente' : `Calculado con tu ${esc(p.from.label)} (${RunStats.fmtTime(p.from.ms)})`)).join('')}</div>
      <h3 class="section-title">Ritmos para entrenar</h3><div class="list-wrap">
        ${row('Suave', range(z.easy), 'Puedes hablar sin ahogarte. La mayoría de tus salidas.')}
        ${row('Tempo', range(z.tempo), 'Exigente pero constante, unos 20–30 minutos.')}
        ${row('Series', range(z.intervals), 'Rápido, en tramos cortos con descanso (p. ej. 400 m o 1 km).')}</div>
      <p class="fine">Sale de tus mejores marcas de los últimos 90 días (fórmula de Riegel). Para distancias largas que nunca has corrido suele ser optimista.</p></section>`;
  }

  /* ---------- C37 · Comparar dos actividades ---------- */
  function analysis(id) {
    const t = TracksStore.get(id);
    return Geo.analyze(Gpx.unpack(t.points), { unit: GymUnits.unitFor('distance'), splitUnit: GymUnits.unitFor('distance') });
  }
  function paceChart(sa, sb) {
    const rows = [sa, sb].map(s => s.filter(x => x.paceSecPerUnit && x.complete !== false).map(x => ({ x: x.index, y: x.paceSecPerUnit })));
    const all = rows.flat();
    if (rows.some(r => r.length < 2)) return '';
    const x1 = Math.max(...all.map(r => r.x)), y0 = Math.min(...all.map(r => r.y)), y1 = Math.max(...all.map(r => r.y)), W = 300, H = 100;
    const line = (r, cls) => `<path class="run-line thin ${cls}" d="M${r.map(p => `${((p.x - 1) / Math.max(1, x1 - 1) * W).toFixed(1)} ${(5 + (p.y - y0) / (y1 - y0 || 1) * (H - 10)).toFixed(1)}`).join('L')}"/>`;
    return `<section class="card"><div class="card-head"><h2>Ritmo por ${GymUnits.unitFor('distance')}</h2><small class="sub"><i class="cmp-key a"></i> Esta <i class="cmp-key b"></i> La otra</small></div>
      <svg class="run-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ritmo de las dos actividades (más arriba, más rápido)">${line(rows[0], 'cmp-a')}${line(rows[1], 'cmp-b')}</svg></section>`;
  }
  function compareHTML(A, B) {
    const d = RunCompare.diff(A, B), sa = analysis(A.id).splits, sb = analysis(B.id).splits;
    const sign = (v, f) => (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v));
    const row = (l, a, b, dv) => `<span>${l}</span><b>${a}</b><b>${b}</b><small class="sub">${dv}</small>`;
    const head = (x, cls) => `<span class="cmp-head ${cls}">${esc(cap(fmtD(F.dayMon, x.date)))}</span>`;
    const pairs = RunCompare.pairSplits(sa, sb);
    return `<section class="card"><div class="cmp-grid"><span></span>${head(A, 'a')}${head(B, 'b')}<span class="label">Diferencia</span>
      ${row('Distancia', RunUI.dist(A.km), RunUI.dist(B.km), sign(d.km, v => RunUI.dist(v)))}
      ${row('Tiempo', RunStats.fmtTime(A.movingSec * 1000), RunStats.fmtTime(B.movingSec * 1000), sign(d.movingSec, v => RunStats.fmtTime(v * 1000)))}
      ${row('Ritmo', short(d.paceA), short(d.paceB), d.paceSecPerKm == null ? '—' : sign(d.paceSecPerKm, v => `${v} s`))}
      ${row('Desnivel', `↑ ${A.gainM} m`, `↑ ${B.gainM} m`, sign(d.gainM, v => `${v} m`))}</div></section>
      ${paceChart(sa, sb)}
      <section class="card"><div class="card-head"><h2>Parciales</h2><small class="sub">en verde, el más rápido</small></div><div class="cmp-grid">
      <span class="label">${GymUnits.unitFor('distance')}</span>${head(A, 'a')}${head(B, 'b')}<span></span>
      ${pairs.map(p => `<span>${p.index}</span><span class="${p.faster === 'a' ? 'good' : ''}">${p.a ? RunStats.fmtTime(p.a.timeMs) : '—'}</span><span class="${p.faster === 'b' ? 'good' : ''}">${p.b ? RunStats.fmtTime(p.b.timeMs) : '—'}</span><span></span>`).join('')}</div></section>`;
  }
  async function compare(id) {
    const acts = RunUI.activities(), A = acts.find(a => a.id === id), list = RunCompare.candidates(acts, A);
    if (!list.length) return toast(`No hay otras actividades de ${RunUI.typeOf(A.type).label.toLowerCase()} con una distancia parecida (±20 %)`);
    const other = await actionSheet('Comparar con…', list.slice(0, 20).map(b => ({ label: `${cap(fmtD(F.wdDayMon, b.date))} ${b.date.slice(0, 4)}`, sub: `${RunUI.dist(b.km)} · ${RunStats.fmtTime(b.movingSec * 1000)}`, value: b.id })));
    if (!other) return;
    const pg = openPage();
    pg.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-cmp="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>Comparar</b><small>${esc(RunUI.typeOf(A.type).label)}</small></div><span></span></div>
      <div class="page-body">${compareHTML(A, acts.find(a => a.id === other))}<div style="height:40px"></div></div>`;
    pg.el.addEventListener('click', e => { if (e.target.closest('[data-cmp="back"]')) popLayer(); });
  }

  return { paceCardHTML, compare };
})();
