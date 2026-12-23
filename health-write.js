/* Tracking · escribir en Health Connect (pesos y entrenos, para verlos en Samsung Health). Lógica pura con tests.
   Estado en S.healthWrite = { on, since, sinceDay, w: { 'AAAA-MM-DD': kg }, g: { idEntreno: 'fin|título' } }.
   Solo se manda lo que es desde «since» (al activarlo, o 0 con «Mandar el historial»). Lo ya mandado se recuerda
   para no repetirlo; si cambia se vuelve a mandar (Health Connect lo sustituye por su id) y si se borra, se borra allí. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HealthWrite = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const WEIGHT_HOUR = 9;   // los pesos no guardan hora: se mandan a las 9:00 de ese día

  const fresh = () => ({ on: false, since: 0, sinceDay: '', w: {}, g: {} });
  const state = s => ({ ...fresh(), ...(s || {}), w: { ...((s && s.w) || {}) }, g: { ...((s && s.g) || {}) } });

  function weightTime(date) {
    const [y, m, d] = String(date).split('-').map(Number);
    return new Date(y, m - 1, d, WEIGHT_HOUR).getTime();
  }

  /* Entrenos que cuentan: los de gimnasio hechos en la app (no los traídos de Health Connect, ni los que llegan de Hevy
     —que ya puede mandarlos por su cuenta—, ni las carreras con GPS). */
  const isGym = (w, isRun) => !!w && w.source !== 'health' && w.source !== 'hevy' && !(isRun && isRun(w.id)) && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end > w.start;
  const sig = w => `${w.end}|${w.title || ''}`;

  /* Qué falta por mandar o borrar. entries: [{ date, kg }] · workouts: [{ id, start, end, title, source }]. */
  function plan(saved, entries, workouts, isRun) {
    const s = state(saved);
    const empty = { weights: [], sessions: [], delWeights: [], delSessions: [] };
    if (!s.on) return empty;
    const wNow = new Map((entries || []).filter(e => e && e.date >= s.sinceDay && Number.isFinite(e.kg)).map(e => [e.date, e.kg]));
    const gNow = new Map((workouts || []).filter(w => isGym(w, isRun) && w.start >= s.since).map(w => [w.id, w]));
    return {
      weights: [...wNow].filter(([d, kg]) => s.w[d] !== kg).map(([date, kg]) => ({ date, kg, time: weightTime(date) })),
      sessions: [...gNow.values()].filter(w => s.g[w.id] !== sig(w)).map(w => ({ id: w.id, start: w.start, end: w.end, title: w.title || 'Entreno' })),
      delWeights: Object.keys(s.w).filter(d => !wNow.has(d)),
      delSessions: Object.keys(s.g).filter(id => !gNow.has(id)),
    };
  }

  const isEmpty = p => !p.weights.length && !p.sessions.length && !p.delWeights.length && !p.delSessions.length;

  /* Nuevo estado tras mandar el plan sin errores. */
  function applied(saved, p, workouts) {
    const s = state(saved);
    for (const w of p.weights) s.w[w.date] = w.kg;
    for (const d of p.delWeights) delete s.w[d];
    const byId = new Map((workouts || []).map(w => [w.id, w]));
    for (const g of p.sessions) s.g[g.id] = sig(byId.get(g.id) || g);
    for (const id of p.delSessions) delete s.g[id];
    return s;
  }

  /* Encender (desde ahora), apagar (se olvida lo mandado, no se borra nada de Health Connect) o todo el historial. */
  const turnOn = (saved, now, today) => ({ ...state(saved), on: true, since: now, sinceDay: today });
  const turnOff = () => fresh();
  const allHistory = saved => ({ ...state(saved), on: true, since: 0, sinceDay: '' });

  function summary(p) {
    const n = p.weights.length, g = p.sessions.length;
    const parts = [n && `${n} ${n === 1 ? 'peso' : 'pesos'}`, g && `${g} ${g === 1 ? 'entreno' : 'entrenos'}`].filter(Boolean);
    return parts.length ? `Mandado a Health Connect: ${parts.join(' y ')}` : '';
  }

  return { plan, applied, isEmpty, turnOn, turnOff, allHistory, summary, weightTime, state };
});
