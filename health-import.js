/* Tracking · Health Connect (C22): convierte lo que llega del móvil y evita duplicados. Lógica pura con tests.
   Pesos: uno por día (el último de ese día), solo si ese día no tiene ya peso en la app.
   Actividades con recorrido: correr, andar, montaña o bici, y ninguna que empiece ±5 min de un entreno que ya tengas
   (o de otra del mismo lote). Actividades sin recorrido (v3.6.0): se guardan como entreno de cardio con su tiempo y
   distancia, salvo si se solapan con un entreno que ya tengas. Pasos: uno por día (v3.6.0, historial completo). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else root.HealthImport = factory(root.IsoDate);
})(typeof self !== 'undefined' ? self : globalThis, function (IsoDate) {
  'use strict';

  // Tipos de ejercicio de Health Connect (ExerciseSessionRecord.EXERCISE_TYPE_*) → tipo de recorrido de la app.
  const TYPE_MAP = { 56: 'run', 57: 'run', 79: 'walk', 37: 'hike', 8: 'ride', 9: 'ride' };
  const SAME_MS = 5 * 60 * 1000;
  const localDate = ms => IsoDate.iso(new Date(ms));

  /* v3.17.0 · Lo que borras en Tracking no vuelve a entrar. goneDays: { 'AAAA-MM-DD': cuándo borraste ese peso } (si luego
     te pesas otra vez ese día, el nuevo sí entra) · goneStarts: [inicio de cada actividad sin mapa borrada]. */
  const MAX_GONE = 500;
  const forgetDay = (days, date, now = Date.now()) => Object.fromEntries([...Object.entries(days || {}).filter(([d]) => d !== date), [date, now]].slice(-MAX_GONE));
  const forgetStart = (starts, start) => [...(starts || []).filter(t => t !== start), start].slice(-MAX_GONE);
  // Cuántas siguen borradas (las que has vuelto a apuntar o has deshecho no cuentan).
  function goneCount({ goneDays, goneStarts } = {}, entries, workouts) {
    const days = new Set((entries || []).map(e => e.date)), starts = new Set((workouts || []).map(w => w.start));
    return Object.keys(goneDays || {}).filter(d => !days.has(d)).length + (goneStarts || []).filter(t => !starts.has(t)).length;
  }

  function newWeights(entries, weights, goneDays) {
    const have = new Set((entries || []).map(e => e.date)), byDay = new Map(), gone = goneDays || {};
    for (const w of weights || []) {
      if (!(w && Number.isFinite(w.time) && w.kg > 20 && w.kg < 400)) continue;
      const date = localDate(w.time), prev = byDay.get(date);
      if (w.time > (gone[date] || 0) && !have.has(date) && (!prev || w.time > prev.time)) byDay.set(date, { time: w.time, kg: Math.round(w.kg * 10) / 10 });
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

  // Tipos sin recorrido → [nombre del entreno, ejercicio]. Los números son ExerciseSessionRecord.EXERCISE_TYPE_*.
  const PLAIN = {
    56: ['Carrera', 'Correr'], 57: ['Cinta de correr', 'Correr en cinta'], 79: ['Caminata', 'Caminar'], 37: ['Ruta de montaña', 'Senderismo'],
    8: ['Bici', 'Bicicleta'], 9: ['Bici estática', 'Bicicleta estática'], 25: ['Elíptica', 'Elíptica'], 54: ['Remo en máquina', 'Remo en ergómetro'],
    53: ['Remo', 'Remo'], 70: ['Fuerza', 'Entrenamiento de fuerza'], 81: ['Pesas', 'Entrenamiento de fuerza'], 74: ['Natación', 'Natación'],
    73: ['Natación en aguas abiertas', 'Natación'], 83: ['Yoga', 'Yoga'], 48: ['Pilates', 'Pilates'], 36: ['Intervalos (HIIT)', 'HIIT'],
    69: ['Escaladora', 'Escaladora'], 68: ['Subir escaleras', 'Subir escaleras'], 71: ['Estiramientos', 'Estiramientos'], 64: ['Fútbol', 'Fútbol'],
    76: ['Tenis', 'Tenis'], 75: ['Tenis de mesa', 'Tenis de mesa'], 5: ['Baloncesto', 'Baloncesto'], 16: ['Baile', 'Baile'], 11: ['Boxeo', 'Boxeo'],
    44: ['Artes marciales', 'Artes marciales'], 13: ['Calistenia', 'Calistenia'], 26: ['Clase de ejercicio', 'Clase de ejercicio'], 0: ['Entreno', 'Otro entreno'],
  };
  const overlaps = (a, b) => a.start < b.end && b.start < a.end;

  /* Sesiones que no se guardaron con recorrido → [{title, exercise, start, end, km, sec, note}]. `workouts`: [{start, end}];
     takenStarts: inicios que no hay que repetir (ya guardadas con recorrido o borradas por ti). */
  function plainSessions(workouts, sessions, takenStarts = []) {
    const busy = (workouts || []).filter(w => Number.isFinite(w.start)).map(w => ({ start: w.start - SAME_MS, end: (Number.isFinite(w.end) ? w.end : w.start) + SAME_MS }));
    const out = [];
    for (const s of [...(sessions || [])].sort((a, b) => a.start - b.start)) {
      if (!s || !Number.isFinite(s.start) || !Number.isFinite(s.end) || s.end <= s.start || isLimit(s.aggError)) continue;
      if (takenStarts.some(t => Math.abs(t - s.start) <= SAME_MS) || busy.some(b => overlaps(b, s))) continue;
      const [title, exercise] = PLAIN[s.type] || ['Actividad', 'Otra actividad'];
      const note = ['Health Connect', s.avgHr ? `${Math.round(s.avgHr)} ppm de media` : '', s.kcal ? `${Math.round(s.kcal)} kcal` : ''].filter(Boolean).join(' · ');
      out.push({ title: (s.title || '').trim() || title, exercise, start: s.start, end: s.end, km: s.distanceM > 0 ? Math.round(s.distanceM / 10) / 100 : 0, sec: Math.round((s.end - s.start) / 1000), note });
      busy.push({ start: s.start, end: s.end });
    }
    return out;
  }

  /* Pasos por día: añade/actualiza `steps` ([{date, count}]) en `log` ({fecha: pasos}) sin tocar el resto. */
  function mergeSteps(log, steps) {
    const out = { ...(log || {}) };
    for (const s of steps || []) if (s && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && s.count > 0) out[s.date] = Math.round(s.count);
    return out;
  }

  const stepsOn = (steps, date) => (steps || []).filter(s => s && s.date === date).reduce((n, s) => n + (s.count || 0), 0);

  const NAMES = { weight: ['peso', 'pesos'], run: ['carrera', 'carreras'], walk: ['caminata', 'caminatas'], hike: ['ruta de montaña', 'rutas de montaña'], ride: ['salida en bici', 'salidas en bici'],
    filled: ['actividad completada con más datos', 'actividades completadas con más datos'], plain: ['actividad sin recorrido', 'actividades sin recorrido'], steps: ['día de pasos', 'días de pasos'] };
  // counts: { weight: 3, run: 2 } → «3 pesos, 2 carreras»
  function summary(counts) {
    const parts = Object.keys(NAMES).filter(k => counts && counts[k] > 0).map(k => `${counts[k]} ${NAMES[k][counts[k] === 1 ? 0 : 1]}`);
    return parts.length ? parts.join(', ') : 'Nada nuevo';
  }

  // Desde cuándo se lee. El primer repaso del día mira 30 días atrás, por si el reloj u otra app tardó en mandar algo; los
  // demás, 2. full = todo el historial. from = donde se cortó la lectura anterior (cutAt).
  const DAY = 864e5, MONTH = 30 * DAY;
  function readSince({ last = 0, full = false, from = null } = {}, now = Date.now()) {
    if (full) return Date.UTC(2010, 0, 1);
    const since = last && localDate(last) === localDate(now) ? last - 2 * DAY : (last || now) - MONTH;
    return from ? Math.min(from, since) : since;
  }
  // Health Connect corta si se piden muchos datos seguidos: se para y se sigue la próxima vez.
  const isLimit = error => /quota|rate.?limit/i.test(String((error && error.message) || error));
  // Un segundo antes de la primera sesión que por eso llegó sin distancia ni pulso, o null.
  const cutAt = sessions => { const cut = (sessions || []).filter(s => s && isLimit(s.aggError)); return cut.length ? Math.min(...cut.map(s => s.start)) - 1000 : null; };
  // v3.16.0 · Hasta ahora Android no entendía la fecha y solo daba 30 días: lo que ya se dio por hecho se repite una vez.
  const redo = (cfg, history) => ({ full: !cfg.dates && !!cfg.fullDone && !!history, fill: !cfg.dates && !!cfg.richDone });
  // El periodo que sí se leyó entonces, [desde, hasta], o null: al repetirlo se salta, porque lo que falte ahí lo borraste tú.
  const seenSpan = cfg => (cfg.fullDone < cfg.last ? [cfg.fullDone - MONTH, cfg.last - MONTH] : null);
  function unseen(r, span) {
    if (!span) return r;
    const isNew = t => t < span[0] || t >= span[1];
    return { ...r, weights: (r.weights || []).filter(w => isNew(w.time)), sessions: (r.sessions || []).filter(s => isNew(s.start)) };
  }

  return { TYPE_MAP, PLAIN, localDate, readSince, isLimit, cutAt, redo, seenSpan, unseen, forgetDay, forgetStart, goneCount, newWeights, newSessions, plainSessions, mergeSteps, stepsOn, summary };
});
