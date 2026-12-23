/* Tracking · v3.14.0 · carreras, caminatas, montaña y bici de Health Connect «con todo», como en Strava: recorrido, pulso,
   ritmo, cadencia, vueltas, desnivel y calorías. Lógica pura con tests; la pantalla y las llamadas, en health-runs-ui.js.
   Necesita el APK 3.14.0 (HealthBridge.session y connectRoute); con uno anterior se sigue usando health-import.js.
   Reglas: una actividad que ya está en la app (empieza ±5 min) se completa, no se repite; lo que ya tenía no se cambia. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./run-series.js'), require('./health-import.js'));
  else root.HealthRuns = factory(root.RunSeries, root.HealthImport);
})(typeof self !== 'undefined' ? self : globalThis, function (RunSeries, HealthImport) {
  'use strict';

  const SAME_MS = 5 * 60 * 1000;
  // Tipos de Health Connect que se guardan como actividad de «Correr» (con mapa o sin él).
  const KINDS = { 56: { type: 'run' }, 57: { type: 'run', indoor: true }, 79: { type: 'walk' }, 37: { type: 'hike' }, 8: { type: 'ride' }, 9: { type: 'ride', indoor: true } };
  const isRich = s => !!(s && KINDS[s.type] && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start);
  // El APK 3.14.0 manda el id de cada sesión; sin él no se puede pedir el detalle.
  const supported = sessions => (sessions || []).some(s => s && typeof s.id === 'string' && s.id);

  const overlap = (a, b) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));

  /* Ya traída entera. Si llegó sin pulso ni ritmo (el reloj puede tardar en pasarlos) se vuelve a mirar mientras salga en
     las lecturas; y si le faltaba el recorrido por permiso, cuando ya lo haya (routes). */
  const complete = (t, routes) => !!(t && t.hc && !t.hc.basic && t.series && Object.keys(t.series).length && !(routes && t.hc.route === 'consent'));

  /* Qué hacer con una sesión: { action: 'add' | 'fill' | 'skip', id }. workouts: [{ id, start, end, source }]; track(id) → recorrido o null. */
  function decide(session, workouts, track, { routes = false } = {}) {
    const near = (workouts || []).filter(w => Math.abs(w.start - session.start) <= SAME_MS)
      .sort((a, b) => Math.abs(a.start - session.start) - Math.abs(b.start - session.start));
    const own = near.find(w => track(w.id)) || near.find(w => w.source === 'health');
    if (own) return { action: complete(track(own.id), routes) ? 'skip' : 'fill', id: own.id };
    if (near.length) return { action: 'skip', id: near[0].id };
    const covered = (workouts || []).find(w => Number.isFinite(w.end) && overlap(w, session) > (session.end - session.start) / 2);
    return covered ? { action: 'skip', id: covered.id } : { action: 'add', id: null };
  }

  /* Sesiones por traer con detalle, de la más nueva a la más antigua y sin repetir. onlyFill: no añade actividades nuevas
     (al estrenar la versión solo se completan las que ya tienes). gone: ids de las que borraste, que no vuelven. */
  function plan(sessions, workouts, track, { onlyFill = false, pending = [], gone = [], routes = false } = {}) {
    const byId = new Map(), out = new Set(gone);
    const put = (s, fill) => { if (isRich(s) && s.id && !out.has(s.id)) byId.set(s.id, { ...byId.get(s.id), ...s, onlyFill: fill && (!byId.has(s.id) || byId.get(s.id).onlyFill) }); };
    for (const s of pending) put(s, !!s.onlyFill);
    for (const s of sessions || []) put(s, onlyFill);
    return [...byId.values()].filter(s => { const d = decide(s, workouts, track, { routes }); return d.action === 'fill' || (d.action === 'add' && !s.onlyFill); })
      .sort((a, b) => b.start - a.start);
  }
  // Desde cuándo mirar para completar lo que ya hay: la actividad más antigua sin sus datos (o null si no hay ninguna).
  function fillSince(workouts, track) {
    const old = (workouts || []).filter(w => Number.isFinite(w.start) && (track(w.id) ? !track(w.id).hc : w.source === 'health'));
    return old.length ? Math.min(...old.map(w => w.start)) - SAME_MS : null;
  }
  // Actividad guardada → sesión pendiente (para volver a pedir su recorrido).
  const pendingOf = (t, w) => { const k = Object.entries(KINDS).find(([, v]) => v.type === t.type && !v.indoor === !t.indoor); return { id: t.hc.id, type: Number(k[0]), start: w.start, end: w.end, title: t.name || '', app: t.hc.app || '', onlyFill: true }; };
  // Lo mínimo para recordar una sesión pendiente (se guarda en los ajustes).
  const brief = s => ({ id: s.id, type: s.type, start: s.start, end: s.end, title: s.title || '', app: s.app || '', ...(s.onlyFill ? { onlyFill: true } : {}),
    ...(s.distanceM > 0 ? { distanceM: s.distanceM } : {}), ...(s.avgHr > 0 ? { avgHr: s.avgHr } : {}), ...(s.kcal > 0 ? { kcal: s.kcal } : {}) });

  const points = route => (route || []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[3]))
    .map(p => ({ lat: p[0], lon: p[1], t: p[3], ...(Number.isFinite(p[2]) ? { ele: p[2] } : {}) }));

  /* Sesión + detalle de Health Connect → actividad para RunSeries.summary/merge. detail puede faltar (se guarda lo básico). */
  function toActivity(session, detail) {
    const d = { ...session, ...(detail || {}) }, kind = KINDS[d.type] || { type: 'run' }, { start, end } = d, pts = points(d.route);
    const series = { hr: RunSeries.compact(d.hr, start, end), spd: RunSeries.compact(d.speed, start, end, 2),
      cad: RunSeries.compact((d.cad || []).filter(c => c && c[1] > 0), start, end), dist: (d.dist || []).length >= 5 ? thin(RunSeries.cumulative(d.dist, start, end)) : [] };
    const laps = (d.laps || []).filter(l => Array.isArray(l) && l[1] > l[0]).map(l => [Math.round((l[0] - start) / 1000), Math.round((l[1] - start) / 1000), l[2] > 0 ? Math.round(l[2]) : null]);
    return { type: kind.type, name: String(d.title || '').trim(), start, end, points: pts, series: Object.fromEntries(Object.entries(series).filter(([, v]) => v.length)),
      ...(kind.indoor ? { indoor: true } : {}), ...(laps.length > 1 ? { laps } : {}), ...(String(d.notes || '').trim() ? { notes: String(d.notes).trim() } : {}),
      dev: { distanceM: d.distanceM, movingSec: d.activeSec, kcal: d.kcal || d.activeKcal, avgHr: d.avgHr, maxHr: d.maxHr, gainM: d.gainM, avgCad: d.avgCad, maxSpeed: d.maxSpeed, steps: d.steps },
      hc: { id: d.id, app: d.app || '', device: d.device || '', basic: !detail, route: pts.length > 1 ? 'ok' : kind.indoor ? 'none' : d.routeState === 'consent' ? 'consent' : 'none' } };
  }
  function thin(rows) {
    const step = Math.ceil(rows.length / RunSeries.MAX);
    return step <= 1 ? rows : rows.filter((_, i) => i % step === 0 || i === rows.length - 1);
  }

  // Nombre del entreno y ejercicio de cardio con los que se guarda en el historial.
  const naming = session => HealthImport.PLAIN[session.type] || ['Actividad', 'Otra actividad'];
  const note = act => ['Health Connect', act.dev.avgHr > 0 ? `${Math.round(act.dev.avgHr)} ppm de media` : '', act.dev.kcal > 0 ? `${Math.round(act.dev.kcal)} kcal` : ''].filter(Boolean).join(' · ');

  /* Actividades a las que Android aún no deja leer el recorrido (de la más nueva a la más antigua). */
  const needConsent = tracks => (tracks || []).filter(t => t && t.hc && t.hc.route === 'consent').sort((a, b) => (b.start || 0) - (a.start || 0));
  // Health Connect corta si se piden muchos datos seguidos: se para y se sigue la próxima vez.
  const isLimit = error => /quota|rate.?limit/i.test(String((error && error.message) || error));

  return { KINDS, isRich, supported, decide, plan, fillSince, pendingOf, brief, toActivity, naming, note, needConsent, isLimit };
});
