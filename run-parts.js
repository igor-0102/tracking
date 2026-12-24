/* Tracking · v3.14.0 · partes de la pantalla de una actividad: resumen, de dónde viene, zonas de pulso, vueltas,
   parciales y mejores marcas. Solo pintan; los cálculos están en run-series.js y run-stats.js. */
'use strict';

window.RunParts = (() => {
  const MI = 1.609344;
  const mi = () => GymUnits.unitFor('distance') === 'mi';
  const unit = () => (mi() ? 'mi' : 'km');
  const time = sec => RunStats.fmtTime(sec * 1000);
  const one = v => v.toFixed(1).replace('.', ',');
  const kmh = mps => `${one(mps * 3.6 / (mi() ? MI : 1))} ${unit()}/h`;

  /* ---------- Resumen ---------- */
  function rate(t) {
    const s = t.summary;
    if (!(s.km > 0) || !(s.movingSec > 0)) return ['Ritmo medio', '—'];
    return t.type === 'ride' ? ['Velocidad media', kmh(s.km * 1000 / s.movingSec)] : ['Ritmo medio', RunUI.fmtPace(s.movingSec / (mi() ? s.km / MI : s.km))];
  }
  function summaryHTML(t, w) {
    const s = t.summary, cell = (l, v) => `<div><span class="label">${l}</span><b>${v}</b></div>`;
    const more = [[s.gainM > 0 || s.lossM > 0 || t.points.length > 1, 'Desnivel', s.lossM > 0 ? `↑ ${s.gainM} · ↓ ${s.lossM} m` : `↑ ${s.gainM || 0} m`], [s.kcal != null, 'Calorías', `${s.kcal} kcal`],
      [s.avgHr, 'Pulso medio', `${s.avgHr} ppm`], [s.maxHr, 'Pulso máximo', `${s.maxHr} ppm`], [s.avgCad, 'Cadencia', `${s.avgCad} ${t.type === 'ride' ? 'rpm' : 'pasos/min'}`],
      [s.steps && t.type !== 'ride', 'Pasos', (s.steps || 0).toLocaleString('es-ES')], [t.type === 'ride' && s.maxSpeed, 'Velocidad máxima', kmh(s.maxSpeed || 0)]];
    const small = v => v.replace(/^(\S+) (.+)$/, '$1 <small>$2</small>');
    return `<div class="run-main">${cell('Distancia', small(RunUI.dist(s.km)))}${cell('Tiempo', time(s.movingSec))}${cell(rate(t)[0], small(rate(t)[1]))}</div>
      <div class="pf-result run-sum">${more.filter(m => m[0]).map(m => cell(m[1], m[2])).join('')}</div>
      <p class="fine center">${cap(fmtD(F.wdDayMon, t.date))} ${t.date.slice(0, 4)} · ${new Date(w.start).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}${s.totalSec > s.movingSec + 30 ? ` · ${time(s.totalSec)} en total con paradas` : ''}</p>${sourceHTML(t)}`;
  }
  function sourceHTML(t) {
    if (!t.hc) return '';
    const app = t.hc.app ? StepsHours.appName(t.hc.app) : '', device = cap(String(t.hc.device || '').replace(/^samsung /i, ''));
    return `${t.notes ? `<p class="run-notes">${esc(t.notes)}</p>` : ''}<p class="fine center">Traída de ${app ? `${esc(app)}${device ? ` (${esc(device)})` : ''} con ` : ''}Health Connect${t.hc.basic ? ' · faltan datos: se piden solos la próxima vez que abras la app' : ''}</p>`;
  }

  /* ---------- Pulso ---------- */
  const age = () => Nutri.profileAge({ birth: S.birth, age: S.age }, todayISO());
  const maxHr = () => S.maxHr || (age() ? 220 - age() : 190);
  function zonesHTML(t) {
    const list = RunSeries.zones(t.series && t.series.hr, maxHr());
    if (!list.length) return '';
    const top = Math.max(...list.map(z => z.pct));
    return `<section class="card" id="ra-zones"><div class="card-head"><h2>Zonas de pulso</h2><button class="link" data-ra="maxhr">Máximo: ${maxHr()} ppm</button></div>
      <div class="run-zones">${list.slice().reverse().map(z => `<span class="rz-name">${z.name}<small>${z.to == null ? `más de ${z.from - 1}` : z.from ? `${z.from}–${z.to}` : `hasta ${z.to}`} ppm</small></span>
        <span class="rz-track">${z.sec ? `<i class="rz-bar z${z.zone}" style="width:${(z.pct / top * 100).toFixed(1)}%"></i>` : ''}</span><b>${time(z.sec)}<small>${Math.round(z.pct * 100)} %</small></b>`).join('')}</div>
      <p class="fine">Cuánto tiempo has ido a cada esfuerzo. ${S.maxHr ? 'Con el pulso máximo que has puesto tú.' : age() ? 'El máximo es una estimación por tu edad (220 menos tus años); tócalo si sabes el tuyo.' : 'Toca «Máximo» y pon el tuyo para que sea más exacto.'}</p></section>`;
  }
  async function askMaxHr() {
    const v = await promptText('Tu pulso máximo (ppm)', String(maxHr()));
    if (v == null) return false;
    const n = Math.round(Number(String(v).replace(',', '.')));
    if (v.trim() && !(n >= 120 && n <= 230)) { toast('Pon un número entre 120 y 230'); return false; }
    S.maxHr = v.trim() ? n : null;
    await saveSettings();
    return true;
  }

  /* ---------- Parciales, vueltas y marcas ---------- */
  function splitsHTML(nodes) {
    const list = RunSeries.splits(nodes, unit());
    if (!list.length) return '';
    const best = Math.min(...list.map(s => s.paceSecPerUnit)), hr = list.some(s => s.hr), ele = nodes.some(n => n.ele != null);
    const signed = s => { const d = Math.round((s.gainM || 0) - (s.lossM || 0)); return d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '0'; };
    return `<section class="card"><div class="card-head"><h2>Parciales por ${unit()}</h2></div><div class="run-laps${hr ? ' has-hr' : ''}${ele ? ' has-ele' : ''}">
      <span class="label">${unit()}</span><span class="label">Ritmo</span><span></span>${ele ? '<span class="label">Desn.</span>' : ''}${hr ? '<span class="label">Pulso</span>' : ''}
      ${list.map(s => `<span>${s.complete ? s.index : one(s.distanceM / (mi() ? 1609.344 : 1000))}</span><b>${RunCharts.pace(s.paceSecPerUnit)}</b><span class="rl-track"><i class="rl-bar${s.paceSecPerUnit === best && s.complete ? ' top' : ''}" style="width:${Math.max(4, best / s.paceSecPerUnit * 100).toFixed(1)}%"></i></span>${ele ? `<span>${signed(s)} m</span>` : ''}${hr ? `<span>${s.hr || '—'}</span>` : ''}`).join('')}</div></section>`;
  }
  // Vueltas marcadas en el reloj. Si solo son los kilómetros automáticos, ya están en los parciales.
  function lapsHTML(t, nodes) {
    const laps = t.laps || [], at = s => nodes.reduce((a, n) => (Math.abs(n.s - s) < Math.abs(a.s - s) ? n : a), nodes[0] || { s: 0, d: 0 });
    const rows = laps.map(([a, b, m]) => ({ sec: b - a, m: m || (nodes.length ? at(b).d - at(a).d : 0) }));
    if (rows.length < 2 || rows.slice(0, -1).every(r => Math.abs(r.m - 1000) < 25)) return '';
    return `<section class="card"><div class="card-head"><h2>Vueltas del reloj</h2></div><div class="run-splits"><span class="label">Vuelta</span><span class="label">Distancia</span><span class="label">Tiempo</span><span class="label">Ritmo</span>
      ${rows.map((r, i) => `<span>${i + 1}</span><span>${r.m > 0 ? `${Math.round(r.m)} m` : '—'}</span><span>${time(r.sec)}</span><span>${r.m > 10 ? RunCharts.pace(r.sec / (r.m / (mi() ? 1609.344 : 1000))) : '—'}</span>`).join('')}</div></section>`;
  }
  function effortsHTML(t) {
    const efforts = t.summary.efforts || [];
    if (!efforts.length) return '';
    const acts = RunUI.activities(), news = RunStats.newBests(acts, acts.find(x => x.id === t.id));
    return `<section class="card"><div class="card-head"><h2>Mejores marcas</h2></div><div class="list-wrap">${efforts.map(e =>
      `<div class="pr-row"><span>${news.includes(e.label) ? '🏆 ' : ''}${esc(e.label)}</span><b>${RunStats.fmtTime(e.ms)}</b><small>${news.includes(e.label) ? 'Tu mejor marca' : ''}</small></div>`).join('')}</div></section>`;
  }

  return { rate, summaryHTML, zonesHTML, askMaxHr, splitsHTML, lapsHTML, effortsHTML };
})();
