/* Tracking · v3.14.0 · Health Connect → carreras, caminatas, montaña y bici «con todo» (lógica en health-runs.js).
   Pide el detalle de cada actividad (APK 3.14.0), completa las que ya estaban y pide los recorridos que Android protege.
   En S.health: pending (las que faltan por traer enteras), gone (ids borrados: no vuelven) y richDone (historial completado).
   El detalle va por tandas: Health Connect corta si se le preguntan muchas cosas seguidas. */
'use strict';

window.HealthRunsUI = (() => {
  const BATCH = 40, BATCH_FULL = 100, MAX_GONE = 200;
  const cfg = () => S.health || {};
  const save = patch => { S.health = { ...cfg(), ...patch }; return saveSettings(); };
  const track = id => TracksStore.get(id);
  const routesAllowed = () => !!(HealthUI.status() || {}).routes;
  const weightKg = () => (entries.length ? entries[entries.length - 1].kg : null);
  // Borradas desde el historial de entrenos: queda su recorrido (por si se deshace), pero no deben volver solas.
  const orphanTracks = () => { const ids = new Set(G.workouts.map(w => w.id)); return TracksStore.all().filter(t => t.hc && !ids.has(t.id)); };
  const orphans = () => orphanTracks().map(t => t.hc.id);
  const planFor = (sessions, opts = {}) => HealthRuns.plan(sessions, G.workouts, track, { pending: cfg().pending || [], gone: [...(cfg().gone || []), ...orphans()], routes: routesAllowed(), ...opts });

  /* ---------- Guardar ---------- */
  async function addNew(session, act) {
    const [title, exercise] = HealthRuns.naming(session), before = G.exercises.length, ex = findOrCreateExercise(exercise);
    if (G.exercises.length > before) { ex.muscle = 'Cardio'; await DB.put('exercises', ex); }
    const s = RunSeries.summary(act, weightKg()), name = act.name || title;
    const w = { id: uid(), title: name, routineId: null, start: act.start, end: act.end, notes: HealthRuns.note(act), source: 'health',
      exercises: [{ exId: ex.id, notes: '', sets: [{ type: 'normal', kg: 0, reps: 0, km: s.km, sec: s.movingSec }] }] };
    await DB.put('workouts', w);
    G.workouts.push(w);
    const extra = Object.fromEntries(['laps', 'indoor', 'notes'].filter(k => act[k] != null).map(k => [k, act[k]]));
    await TracksStore.put({ id: w.id, date: localISO(act.start), type: act.type, name, start: act.start, end: act.end, points: Gpx.pack(act.points),
      series: act.series, summary: s, hc: act.hc, ...extra, ...(window.RunShoes?.forNew(act.type) || {}) });
  }
  // Completa una actividad que ya estaba (o le crea sus datos si se guardó «sin recorrido» con una versión anterior).
  async function fill(id, act) {
    const w = G.workouts.find(x => x.id === id);
    if (!w) return false;
    const set = ((w.exercises[0] || {}).sets || [])[0] || {};
    const old = track(id) || { id, date: localISO(w.start), type: act.type, name: w.title, points: [], summary: { km: set.km || 0 }, hc: { basic: true } };
    const next = RunSeries.merge(old, act, weightKg());
    await TracksStore.put(next);
    await fixSet(w, set, next.summary);
    return richness(next) > richness(old);
  }
  // Cuántos datos tiene: para avisar solo cuando de verdad ha llegado algo nuevo.
  const richness = t => Object.keys(t.series || {}).length + (RunSeries.empty(t) ? 0 : 1) + (t.summary.avgHr ? 1 : 0) + (t.laps ? 1 : 0);
  // El entreno del historial: solo se rellena la distancia vacía y se quitan las paradas si nadie cambió el tiempo.
  async function fixSet(w, set, s) {
    if (w.source !== 'health' || w.exercises.length !== 1) return;
    const total = Math.round((w.end - w.start) / 1000), before = JSON.stringify(set);
    if (!set.km && s.km > 0) set.km = s.km;
    if (s.movingSec > 0 && Math.abs((set.sec || 0) - total) <= 1) set.sec = s.movingSec;
    if (JSON.stringify(set) !== before) await DB.put('workouts', w);
  }
  async function store(session, detail, counts) {
    const act = HealthRuns.toActivity(session, detail), d = HealthRuns.decide(session, G.workouts, track, { routes: routesAllowed() });
    if (d.action === 'add') { await addNew(session, act); counts[act.type] = (counts[act.type] || 0) + 1; }
    else if (d.action === 'fill' && detail && await fill(d.id, act)) counts.filled = (counts.filled || 0) + 1;
  }

  /* ---------- Traer ---------- */
  /* Trae el detalle de la lista. Lo que no cabe en la tanda (o si Android corta) queda guardado con lo básico y pendiente. */
  async function bring(list, counts, batch) {
    const left = [];
    let stop = false;
    for (const [i, s] of list.entries()) {
      let detail = null;
      if (!stop && i < batch) {
        try { detail = await HealthUI.call('session', { id: s.id }); }
        catch (error) { console.warn('Actividad de Health Connect:', error); stop = HealthImport.isLimit(error); if (!stop) left.push({ ...s, tries: (s.tries || 0) + 1 }); }
      }
      if (!detail && (stop || i >= batch)) left.push(s);
      try { await store(s, detail, counts); }
      catch (error) { console.warn('Actividad de Health Connect no guardada:', error); }
    }
    // Las que fallan 3 veces (por ejemplo, borradas en la otra app) se dejan con lo básico.
    await save({ pending: left.filter(s => (s.tries || 0) < 3).map(s => ({ ...HealthRuns.brief(s), ...(s.tries ? { tries: s.tries } : {}) })) });
  }
  /* Sesiones de una lectura → guardadas. Devuelve false con un APK anterior a 3.14.0 (se sigue por el camino antiguo). */
  async function take(sessions, counts, { full = false } = {}) {
    if ((HealthUI.status() || {}).routes == null && !HealthRuns.supported(sessions)) return false;
    await bring(planFor(sessions), counts, full ? BATCH_FULL : BATCH);
    if (HealthImport.redo(cfg()).fill) await save({ richDone: 0 });   // la marca se quita ya: si Android corta, se repite la próxima vez
    if (!cfg().richDone) {
      try { await fillHistory(counts); }
      catch (error) { console.warn('Completar las actividades antiguas:', error); }   // se intenta otra vez en la próxima lectura
    }
    gymDerive(); gymRenderAll();
    return true;
  }
  // La primera vez con el APK 3.14.0: completa las carreras que ya tenías (no añade ninguna nueva).
  async function fillHistory(counts) {
    const since = HealthRuns.fillSince(G.workouts, track);
    if (since != null) {
      const r = await HealthUI.call('read', { since, types: { weight: false, steps: false, sessions: true } }) || {};
      await bring(planFor(r.sessions, { onlyFill: true }), counts, BATCH);
    }
    await save({ richDone: Date.now() });
  }

  /* ---------- Recorridos ---------- */
  const waiting = () => HealthRuns.needConsent(TracksStore.all().filter(t => G.workouts.some(w => w.id === t.id)));
  // Pide a Android el recorrido de una actividad. Si se permiten todos, trae también los demás.
  async function askRoute(id) {
    const t = track(id), w = G.workouts.find(x => x.id === id);
    if (!t || !t.hc || !w) return false;
    let r = null;
    try { r = await HealthUI.call('connectRoute', { id: t.hc.id }); }
    catch (error) { console.warn('Recorrido de Health Connect:', error); toast('No se pudo pedir el recorrido'); return false; }
    const s = HealthRuns.pendingOf(t, w), act = HealthRuns.toActivity(s, { route: (r && r.route) || [], routeState: 'consent' });
    if (act.points.length > 1) await TracksStore.put(RunSeries.merge(t, { points: act.points, start: s.start, end: s.end }, weightKg()));
    if (r && r.always) await bringRoutes();
    const ok = !RunSeries.empty(track(id));
    toast(ok ? 'Mapa añadido' : 'Sin ese permiso, la actividad se queda sin mapa');
    RunUI.render();
    return ok;
  }
  async function bringRoutes() {
    await HealthUI.refresh();
    const list = waiting().map(t => HealthRuns.pendingOf(t, G.workouts.find(w => w.id === t.id)));
    if (!list.length) return;
    toast('Trayendo los recorridos: puede tardar un poco');
    await bring(planFor(list), {}, BATCH_FULL);
  }

  /* ---------- Ajustes → Health Connect ---------- */
  function boxHTML(st) {
    if (!st || st.routes == null) return '<p class="fine">Para que las carreras lleguen con mapa, pulso, ritmo y parciales hace falta la app de Android 3.14.0: Ajustes → «Buscar actualizaciones».</p>';
    const n = waiting().length, p = (cfg().pending || []).length;
    return (n ? `<button class="row-btn" data-hr="routes"><span>Traer los recorridos (${n})</span><small>Android pide tu permiso para ver los mapas: elige «Permitir todos»</small></button>` : '')
      + (p ? `<p class="fine">${nOf(p, 'actividad', 'actividades')} por completar: se traen por tandas, siguen solas al abrir la app.</p>` : '');
  }
  // Al borrar una actividad: que no vuelva en la próxima lectura.
  function forget(t) {
    if (t && t.hc && t.hc.id) return save({ gone: [...(cfg().gone || []).filter(x => x !== t.hc.id), t.hc.id].slice(-MAX_GONE) });
    return null;
  }
  const goneCount = () => new Set([...(cfg().gone || []), ...orphans()]).size;
  async function bringBack() {                                         // Ajustes → «Recuperar lo que borré»
    for (const t of orphanTracks()) await TracksStore.del(t.id);
    await save({ gone: [] });
  }

  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-hr="routes"]')) return;
    const first = waiting()[0];
    if (first) await askRoute(first.id);
    HealthUI.refresh();
  });
  return { take, askRoute, boxHTML, forget, goneCount, bringBack, waiting };
})();
