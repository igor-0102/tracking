/* Tracking · Entreno → «Correr»: guardar actividades con recorrido, importar GPX/TCX y resumen (C19b y C20).
   Cada actividad es un entreno normal (ejercicio de cardio con km y tiempo) + su recorrido en TracksStore. */
'use strict';

window.RunUI = (() => {
  const box = () => $('#gym-correr');
  const typeOf = id => Gpx.TYPES.find(t => t.id === id) || Gpx.TYPES[0];
  const unit = () => GymUnits.unitFor('distance');
  const dist = km => `${GymUnits.formatDistance(km) || '0'} ${unit()}`;
  const fmtPace = sec => (sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')} min/${unit()}` : '—');
  const workoutOf = id => G.workouts.find(w => w.id === id);
  const weightKg = () => (entries.length ? entries[entries.length - 1].kg : null);

  // Actividades (recorridos con su entreno) en el formato de RunStats.
  function activities() {
    return TracksStore.all().filter(t => workoutOf(t.id)).map(t => ({ id: t.id, date: t.date, type: t.type, name: t.name,
      km: t.summary.km, movingSec: t.summary.movingSec, gainM: t.summary.gainM, efforts: t.summary.efforts || [] }));
  }
  function cardioExercise(type) {
    const before = G.exercises.length, e = findOrCreateExercise(typeOf(type).exercise);
    if (G.exercises.length > before && e.muscle !== 'Cardio') { e.muscle = 'Cardio'; DB.put('exercises', e); }
    return e;
  }
  function summaryOf(a) {
    return { km: Math.round(a.distanceKm * 100) / 100, movingSec: Math.round(a.movingTimeMs / 1000), totalSec: Math.round(a.totalTimeMs / 1000),
      gainM: Math.round(a.elevationGainM), lossM: Math.round(a.elevationLossM), kcal: a.caloriesKcal == null ? null : Math.round(a.caloriesKcal),
      efforts: a.bestEfforts.filter(e => e.timeMs != null).map(e => ({ label: e.label, ms: e.timeMs })) };
  }
  // Misma actividad ya guardada: mismo tipo y empieza a la misma hora (±5 min).
  const duplicate = (type, start) => TracksStore.all().find(t => t.type === type && workoutOf(t.id) && Math.abs(workoutOf(t.id).start - start) <= 5 * 60000);

  // v3.14.0: una actividad que llegó sin mapa (Samsung Health, reloj…) a la que ahora se le puede añadir.
  const withoutMap = start => TracksStore.all().find(t => t.kind !== 'route' && RunSeries.empty(t) && !t.indoor && workoutOf(t.id) && Math.abs(workoutOf(t.id).start - start) <= 5 * 60000);

  async function saveActivity({ type = 'run', name = '', points, intervals = null, samples = null }) {
    const a = Geo.analyze(points, { unit: 'km', weightKg: weightKg() });
    if (a.points.length < 2 || !(a.distanceM > 0)) throw new Error('El recorrido no tiene distancia');
    const start = Number.isFinite(a.points[0].t) ? a.points[0].t : Date.now();
    const end = Number.isFinite(a.points[a.points.length - 1].t) ? a.points[a.points.length - 1].t : start + a.movingTimeMs;
    const bare = Number.isFinite(a.points[0].t) && withoutMap(start);
    if (bare) { await RunMapUI.attach(bare, { points: a.points, samples }, intervals ? { intervals } : {}); toast('Mapa añadido a la actividad que ya tenías'); return bare.id; }
    const dup = duplicate(type, start);
    if (dup && !(await ask({ title: 'Ya tienes esta actividad', message: `Hay otra de ${typeOf(type).label.toLowerCase()} a la misma hora. ¿Guardarla otra vez?`, ok: 'Guardar', cancel: 'No' }))) return null;
    const series = RunSeries.fromSamples(samples, start, end), own = series.hr || series.cad ? RunSeries.summary({ points: a.points, series, start, end }, weightKg()) : {};
    const s = { ...own, ...summaryOf(a) }, ex = cardioExercise(type);
    const w = { id: uid(), title: name.trim() || typeOf(type).label, routineId: null, start, end, notes: '',
      exercises: [{ exId: ex.id, notes: '', sets: [{ type: 'normal', kg: 0, reps: 0, km: s.km, sec: s.movingSec }] }] };
    await DB.put('workouts', w);
    G.workouts.push(w);
    await TracksStore.put({ id: w.id, date: localISO(start), type, name: w.title, points: Gpx.pack(a.points), summary: s, ...(Object.keys(series).length ? { series, start, end } : {}), ...(intervals ? { intervals } : {}), ...(window.RunShoes?.forNew(type) || {}) });
    gymDerive(); gymRenderAll();
    return w.id;
  }

  async function importFile(file) {
    try {
      const parsed = Gpx.parseTrackFile(await file.text());
      const before = G.workouts.length, id = await saveActivity(parsed);
      if (id) { if (G.workouts.length > before) toast('Actividad importada'); RunActivity.open(id); }
    } catch (error) {
      toast(error.message || 'No se pudo leer el archivo');
      console.warn('Importar GPX/TCX:', error);
    }
  }

  const statBox = (label, val, sub = '') => `<div class="card stat"><div class="label">${label}</div><div class="val">${val}</div><div class="sub">${sub}</div></div>`;
  function chartSVG(weeks) {
    const max = Math.max(1, ...weeks.map(w => w.km)), W = 300, H = 90, bw = W / weeks.length;
    const bars = weeks.map((w, i) => {
      const h = Math.round((w.km / max) * (H - 16));
      return `<rect x="${i * bw + 3}" y="${H - 12 - h}" width="${bw - 6}" height="${Math.max(h, 1)}" rx="3" class="${i === weeks.length - 1 ? 'run-bar now' : 'run-bar'}"><title>${fmtD(F.dayMon, w.week)}: ${dist(w.km)}</title></rect>`;
    }).join('');
    return `<svg class="run-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Distancia por semana, últimas ${weeks.length} semanas">${bars}
      <text x="2" y="${H - 1}" class="run-axis">${fmtD(F.dayMon, weeks[0].week)}</text><text x="${W - 2}" y="${H - 1}" text-anchor="end" class="run-axis">Esta semana</text></svg>`;
  }
  function summaryHTML(acts, type) {
    const t = RunStats.totals(acts, todayISO(), type), goal = S.runGoalKm || 0, p = RunStats.goalProgress(t.week.km, goal);
    const bests = RunStats.bestEfforts(acts, type);
    return `<div class="stats">${statBox('Semana', dist(t.week.km), `${t.week.count} ${t.week.count === 1 ? 'salida' : 'salidas'}`)}${statBox('Mes', dist(t.month.km), `${t.month.count} ${t.month.count === 1 ? 'salida' : 'salidas'}`)}${statBox('Año', dist(t.year.km), `↑ ${t.year.gainM} m`)}</div>
      <section class="card"><div class="card-head"><h2>Por semana</h2><button class="link" data-run-goal>${goal ? `Objetivo: ${dist(goal)}` : 'Poner objetivo'}</button></div>
        ${p != null ? `<div class="progress"><div style="width:${Math.round(p * 100)}%"></div></div><p class="fine">${dist(t.week.km)} de ${dist(goal)} esta semana${p >= 1 ? ' · ¡conseguido! 🎉' : ''}</p>` : ''}
        ${chartSVG(RunStats.weeklyKm(acts, todayISO(), 12, type))}</section>
      ${window.RunInsights?.paceCardHTML(acts, type) || ''}${window.RunShoes?.cardHTML(type) || ''}
      ${bests.length ? `<section class="card"><div class="card-head"><h2>Mejores marcas</h2></div><div class="list-wrap">${bests.map(b =>
        `<button class="pr-row" data-run-open="${esc(b.id)}"><span>🏆 ${esc(b.label)}</span><b>${RunStats.fmtTime(b.ms)}</b><small>${fmtD(F.dayMonYear, b.date)}</small></button>`).join('')}</div></section>` : ''}`;
  }
  const PAGE = 30;
  let shown = PAGE;
  function listHTML(acts) {
    const list = acts.slice().sort((a, b) => workoutOf(b.id).start - workoutOf(a.id).start).slice(0, shown);
    return list.length ? `<h3 class="section-title">Actividades</h3><div class="card list-wrap">${list.map(a =>
      `<button class="hist-row" data-run-open="${esc(a.id)}"><span class="hist-date">${esc(a.name || typeOf(a.type).label)}<small>${cap(fmtD(F.wdDayMon, a.date))} · ${typeOf(a.type).label}</small></span>
        <span class="hist-kg">${dist(a.km)}</span><span class="hist-diff sub">${RunStats.fmtTime(a.movingSec * 1000)}</span>${chevIcon}</button>`).join('')}</div>${acts.length > shown ? `<button class="btn btn-ghost btn-block" data-run-more>Ver más (${acts.length - shown})</button>` : ''}` : '';
  }
  function render() {
    const el = box();
    if (!el) return;
    const type = S.runType || 'run', all = activities(), acts = all.filter(a => a.type === type);
    el.innerHTML = `<div class="run-actions"><button class="btn btn-primary" data-run-record>▶ Grabar</button><button class="btn btn-secondary" data-run-import>Importar GPX/TCX</button></div>${window.RunRoutes?.buttonHTML() || ''}
      <div class="seg seg-small seg-block" id="run-type">${Gpx.TYPES.map(t => `<button data-run-type="${t.id}" class="${t.id === type ? 'on' : ''}">${t.label}</button>`).join('')}</div>
      ${acts.length ? summaryHTML(all, type) + listHTML(acts) : `<p class="fine center run-empty">Aún no hay actividades de ${typeOf(type).label.toLowerCase()}. Grábala con el GPS del móvil o importa un archivo .gpx o .tcx (Strava, Garmin, relojes…).</p>`}
      <p class="fine center">Tus recorridos se guardan solo en este móvil.</p>`;
  }

  async function chooseGoal() {
    const opts = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60];
    const v = await actionSheet('Objetivo semanal', opts.map(k => ({ label: k ? dist(k) : 'Sin objetivo', value: String(k), on: (S.runGoalKm || 0) === k })));
    if (v == null) return;
    S.runGoalKm = Number(v); saveSettings(); render();
  }
  const input = Object.assign(document.createElement('input'), { id: 'run-file', type: 'file', accept: '.gpx,.tcx,application/gpx+xml,application/xml,text/xml', hidden: true });
  document.body.appendChild(input);
  input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; if (f) importFile(f); });

  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-run-import]')) return input.click();
    if (t.closest('[data-run-record]')) return window.RunRecord?.open(S.runType || 'run');
    if (t.closest('[data-run-goal]')) return chooseGoal();
    const ty = t.closest('[data-run-type]');
    if (ty) { S.runType = ty.dataset.runType; shown = PAGE; saveSettings(); return render(); }
    if (t.closest('[data-run-more]')) { shown += PAGE; return render(); }
    const op = t.closest('[data-run-open]');
    if (op) return RunActivity.open(op.dataset.runOpen);
  });
  // En el Historial, un entreno con recorrido abre su pantalla de actividad.
  document.addEventListener('click', e => {
    const item = e.target.closest('#gym-hist-list [data-wid]');
    if (item && TracksStore.has(item.dataset.wid)) { e.stopImmediatePropagation(); e.preventDefault(); RunActivity.open(item.dataset.wid); }
  }, true);

  window.addEventListener('load', () => setTimeout(() => window.RunRecord?.offerRecovery(), 1500));

  return { render, saveActivity, importFile, activities, typeOf, dist, fmtPace, workoutOf };   // render: paint.js lo cambia
})();
