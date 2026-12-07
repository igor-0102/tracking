/* Tracking · C75 · resumen de un mes de entreno: entrenos, horas, series, volumen y récords del mes (ExerciseRecords),
   comparado con el mes anterior, y el texto para compartir (sin notas privadas). Lógica pura con tests.
   workouts: [{ start, end, exercises: [{ exId, sets: [{ type, kg, reps }] }] }]. month: 0–11, hora local. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./exercise-records.js'));
  else root.GymMonth = factory(root.ExerciseRecords);
})(typeof self !== 'undefined' ? self : globalThis, function (ExerciseRecords) {
  'use strict';

  const work = sets => (sets || []).filter(s => s && s.type !== 'warmup');
  const MAX_MS = 4 * 3600000;    // un entreno de más de 4 h es un olvido de «Terminar»: cuenta como 4 h

  function totals(list) {
    let ms = 0, sets = 0, volume = 0;
    for (const w of list) {
      ms += Math.min(MAX_MS, Math.max(0, (w.end || w.start) - w.start));
      for (const e of w.exercises || []) for (const s of work(e.sets)) { sets++; volume += (Number(s.kg) || 0) * (Number(s.reps) || 0); }
    }
    return { workouts: list.length, hours: Math.round((ms / 3600000) * 10) / 10, sets, volume: Math.round(volume) };
  }

  /* Récords batidos dentro del mes (sin «primeras marcas»): el mejor de cada ejercicio y tipo. */
  function records(workouts, from, to) {
    const byEx = new Map();
    for (const w of workouts) if (w.start < to) for (const e of w.exercises || []) {
      if (!byEx.has(e.exId)) byEx.set(e.exId, []);
      byEx.get(e.exId).push({ date: w.start, sets: e.sets });
    }
    const out = [];
    for (const [exId, ss] of byEx) {
      const best = new Map();
      for (const ev of ExerciseRecords.timeline(ss)) if (ev.date >= from && ev.date < to && ev.gain != null) best.set(ev.kind, ev);
      for (const ev of best.values()) out.push({ exId, kind: ev.kind, value: ev.value, gain: ev.gain });
    }
    return out;
  }

  function summary(workouts, year, month) {
    const from = new Date(year, month, 1).getTime(), to = new Date(year, month + 1, 1).getTime(), pfrom = new Date(year, month - 1, 1).getTime();
    const all = workouts || [], cur = all.filter(w => w.start >= from && w.start < to), prev = all.filter(w => w.start >= pfrom && w.start < from);
    return { ...totals(cur), prev: totals(prev), records: records(all, from, to) };
  }

  // Diferencia con el mes anterior: «+3», «−1,5», «=».
  const delta = (a, b) => { const d = Math.round((a - b) * 10) / 10; return d > 0 ? `+${String(d).replace('.', ',')}` : d < 0 ? `−${String(-d).replace('.', ',')}` : '='; };

  /* Texto para compartir. label: «Diciembre 2026» · nameOf: exId → nombre · kg: número → texto con unidad. */
  function shareText(s, label, nameOf, kg) {
    const lines = [`Mi mes de entreno · ${label}`, `🏋️ ${s.workouts} entrenos (${delta(s.workouts, s.prev.workouts)} que el mes anterior)`,
      `⏱ ${String(s.hours).replace('.', ',')} h · ${s.sets} series · ${kg(s.volume)} levantados`];
    if (s.records.length) lines.push(`🏆 ${s.records.length} ${s.records.length === 1 ? 'récord' : 'récords'}:`, ...s.records.slice(0, 8).map(r => `- ${nameOf(r.exId)}: ${kg(r.value)}${r.kind === 'e1rm' ? ' (1RM estimado)' : ''}`));
    lines.push('Hecho con Tracking');
    return lines.join('\n');
  }

  return { summary, delta, shareText };
});
