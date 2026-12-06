/* Tracking · Health Connect (C22): convierte lo que llega del móvil y evita duplicados. Lógica pura con tests.
   Pesos: uno por día (el último de ese día), solo si ese día no tiene ya peso en la app.
   Actividades: solo las de correr, andar, montaña o bici que traen recorrido, y ninguna que empiece ±5 min
   de un entreno que ya tengas (o de otra del mismo lote). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HealthImport = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // Tipos de ejercicio de Health Connect (ExerciseSessionRecord.EXERCISE_TYPE_*) → tipo de recorrido de la app.
  const TYPE_MAP = { 56: 'run', 57: 'run', 79: 'walk', 37: 'hike', 8: 'ride', 9: 'ride' };
  const SAME_MS = 5 * 60 * 1000;
  const pad = n => String(n).padStart(2, '0');
  const localDate = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

  function newWeights(entries, weights) {
    const have = new Set((entries || []).map(e => e.date)), byDay = new Map();
    for (const w of weights || []) {
      if (!(w && Number.isFinite(w.time) && w.kg > 20 && w.kg < 400)) continue;
      const date = localDate(w.time), prev = byDay.get(date);
      if (!have.has(date) && (!prev || w.time > prev.time)) byDay.set(date, { time: w.time, kg: Math.round(w.kg * 10) / 10 });
    }
    return [...byDay].map(([date, w]) => ({ date, kg: w.kg })).sort((a, b) => a.date.localeCompare(b.date));
  }

  const toPoints = route => (route || []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[3]))
    .map(p => ({ lat: p[0], lon: p[1], t: p[3], ...(Number.isFinite(p[2]) ? { ele: p[2] } : {}) }));

  // workouts: [{start}] ya guardados. Devuelve { add: [{type, name, start, points}], noRoute, other }.
  function newSessions(workouts, sessions) {
    const starts = (workouts || []).map(w => w.start).filter(Number.isFinite);
    const out = { add: [], noRoute: 0, other: 0 };
    for (const s of [...(sessions || [])].sort((a, b) => a.start - b.start)) {
      const type = TYPE_MAP[s && s.type];
      if (!type) { out.other++; continue; }
      if (starts.some(t => Math.abs(t - s.start) <= SAME_MS)) continue;
      const points = toPoints(s.route);
      if (points.length < 2) { out.noRoute++; continue; }
      out.add.push({ type, name: (s.title || '').trim(), start: s.start, points });
      starts.push(s.start);
    }
    return out;
  }

  const stepsOn = (steps, date) => (steps || []).filter(s => s && s.date === date).reduce((n, s) => n + (s.count || 0), 0);

  const NAMES = { weight: ['peso', 'pesos'], run: ['carrera', 'carreras'], walk: ['caminata', 'caminatas'], hike: ['ruta de montaña', 'rutas de montaña'], ride: ['salida en bici', 'salidas en bici'] };
  // counts: { weight: 3, run: 2 } → «3 pesos, 2 carreras»
  function summary(counts) {
    const parts = Object.keys(NAMES).filter(k => counts && counts[k] > 0).map(k => `${counts[k]} ${NAMES[k][counts[k] === 1 ? 0 : 1]}`);
    return parts.length ? parts.join(', ') : 'Nada nuevo';
  }

  return { TYPE_MAP, localDate, newWeights, newSessions, stepsOn, summary };
});
