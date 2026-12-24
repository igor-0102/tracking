/* Tracking · Entreno → «Correr»: guardar actividades con recorrido, importar GPX/TCX y resumen (C19b y C20).
   v3.17.0: en la pantalla, grabar, la semana y las 5 últimas; lo demás, en sus páginas (run-pages.js).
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

  function chartSVG(weeks) {
    const max = Math.max(1, ...weeks.map(w => w.km)), W = 300, H = 90, bw = W / weeks.length;
    const bars = weeks.map((w, i) => {
      const h = Math.round((w.km / max) * (H - 16));
      return `<rect x="${i * bw + 3}" y="${H - 12 - h}" width="${bw - 6}" height="${Math.max(h, 1)}" rx="3" class="${i === weeks.length - 1 ? 'run-bar now' : 'run-bar'}"><title>${fmtD(F.dayMon, w.week)}: ${dist(w.km)}</title></rect>`;
    }).join('');
    return `<svg class="run-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Distancia por semana, últimas ${weeks.length} semanas">${bars}
      <text x="2" y="${H - 1}" class="run-axis">${fmtD(F.dayMon, weeks[0].week)}</text><text x="${W - 2}" y="${H - 1}" text-anchor="end" class="run-axis">Esta semana</text></svg>`;
  }
  function weekHTML(all, type) {
    const t = RunStats.totals(all, todayISO(), type), goal = S.runGoalKm || 0, p = RunStats.goalProgress(t.week.km, goal);
    return `<section class="card"><div class="card-head"><h2>${dist(t.week.km)} esta semana</h2><button class="link" data-run-goal>${goal ? `Objetivo: ${dist(goal)}` : 'Objetivo'}</button></div>
        ${p != null ? `<div class="progress"><div style="width:${Math.round(p * 100)}%"></div></div>${p >= 1 ? '<p class="fine">¡Objetivo conseguido! 🎉</p>' : ''}` : ''}
        ${chartSVG(RunStats.weeklyKm(all, todayISO(), 12, type))}
        <p class="fine run-totals">Mes: ${dist(t.month.km)} · Año: ${dist(t.year.km)}</p></section>`;
  }
  // Las actividades de un tipo, de la más nueva a la más antigua.
  const latest = type => activities().filter(a => a.type === type).sort((a, b) => workoutOf(b.id).start - workoutOf(a.id).start);
  // Una línea por actividad: el recorrido (o el pulso), los km, el tiempo y el ritmo. named: con su nombre, si se lo has puesto.
  // Los nombres que ponen solos la app y Health Connect («Carrera», «Caminata»…) no dicen nada en la lista.
  const ownName = a => a.name && ![...Gpx.TYPES.map(t => t.label), ...Object.values(HealthImport.PLAIN).map(([title]) => title)].includes(a.name);
  function rowHTML(a, named = false) {
    const t = TracksStore.get(a.id), own = named && ownName(a) ? ` · ${esc(a.name)}` : '';
    const day = `${cap(fmtD(F.wdDayMon, a.date))}${a.date.slice(0, 4) === todayISO().slice(0, 4) ? '' : ` ${a.date.slice(0, 4)}`}`;
    return `<button class="rn" data-run-open="${esc(a.id)}"><span class="rn-map">${RunThumb.html(t)}</span><span class="rn-km"><small>${day}${own}</small><b>${dist(a.km).replace(' ', ' <i>')}</i></b></span>
        <span class="rn-time"><b>${RunStats.fmtTime(a.movingSec * 1000)}</b><small>${RunParts.rate(t)[1].replace('min/', '/')}</small></span>${chevIcon}</button>`;
  }
  const LAST = 5;
  function listHTML(list) {
    return `<h3 class="section-title">Últimas actividades</h3><div class="card list-wrap">${list.slice(0, LAST).map(a => rowHTML(a)).join('')}</div>
      ${list.length > LAST ? `<button class="btn btn-ghost btn-block" data-run-page="all">Ver todas (${list.length})</button>` : ''}`;
  }
  const emptyHTML = type => `<p class="fine center run-empty">Aún no hay actividades de ${typeOf(type).label.toLowerCase()}. Grábala con el GPS del móvil o trae las de tu reloj.</p>`;
  function render() {
    const el = box();
    if (!el) return;
    const type = S.runType || 'run', list = latest(type);
    el.innerHTML = `<div class="run-top"><button class="btn btn-primary" data-run-record>▶ Grabar</button><button class="icon-btn" data-run-page="menu">${dotsIcon}</button></div>
      <div class="seg seg-small seg-block" id="run-type">${Gpx.TYPES.map(t => `<button data-run-type="${t.id}" class="${t.id === type ? 'on' : ''}">${t.label}</button>`).join('')}</div>
      ${list.length ? weekHTML(activities(), type) + listHTML(list) : emptyHTML(type)}${RunPages.linksHTML(!list.length)}`;
    RunPages.refresh();
    if (Shoes.USES_SHOES.includes(type)) setTimeout(RunShoes.warnOnce, 0);
  }

  async function chooseGoal() {
    const opts = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60];
    const v = await actionSheet('Objetivo semanal', opts.map(k => ({ label: k ? dist(k) : 'Sin objetivo', value: String(k), on: (S.runGoalKm || 0) === k })));
    if (v == null) return;
    S.runGoalKm = Number(v); saveSettings(); render();
  }
  const input = Object.assign(document.createElement('input'), { id: 'run-file', type: 'file', accept: '.gpx,.tcx,application/gpx+xml,application/xml,text/xml', hidden: true });
  document.body.appendChild(input);
  const pickFile = () => input.click();
  input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; if (f) importFile(f); });

  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-run-import]')) return pickFile();
    if (t.closest('[data-run-record]')) return window.RunRecord?.open(S.runType || 'run');
    if (t.closest('[data-run-goal]')) return chooseGoal();
    const ty = t.closest('[data-run-type]');
    if (ty) { S.runType = ty.dataset.runType; saveSettings(); return render(); }
    const op = t.closest('[data-run-open]');
    if (op) return RunActivity.open(op.dataset.runOpen);
  });
  // En el Historial, un entreno con recorrido abre su pantalla de actividad.
  document.addEventListener('click', e => {
    const item = e.target.closest('#gym-hist-list [data-wid]');
    if (item && TracksStore.has(item.dataset.wid)) { e.stopImmediatePropagation(); e.preventDefault(); RunActivity.open(item.dataset.wid); }
  }, true);

  window.addEventListener('load', () => setTimeout(() => window.RunRecord?.offerRecovery(), 1500));

  return { render, saveActivity, importFile, pickFile, chooseGoal, activities, latest, rowHTML, typeOf, dist, fmtPace, workoutOf };   // render: paint.js lo cambia
})();
