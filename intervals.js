/* Tracking · entreno por intervalos para correr (C35). Lógica pura, sin interfaz.
   Un plan es { id, name, warmSec, reps, work: { sec } | { m }, rest: { sec } | { m }, coolSec }.
   Una muestra de la grabación es { t: segundos en movimiento, d: metros } (en orden). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Intervals = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const TEMPLATES = [
    { id: 'tpl-5x400', name: '5 × 400 m', warmSec: 600, reps: 5, work: { m: 400 }, rest: { sec: 90 }, coolSec: 300 },
    { id: 'tpl-6x1min', name: '6 × 1 min rápido / 1 min suave', warmSec: 600, reps: 6, work: { sec: 60 }, rest: { sec: 60 }, coolSec: 300 },
    { id: 'tpl-4x1km', name: '4 × 1 km', warmSec: 600, reps: 4, work: { m: 1000 }, rest: { sec: 120 }, coolSec: 300 },
  ];
  const LABEL = { warm: 'Calentamiento', work: 'Rápido', rest: 'Suave', cool: 'Vuelta a la calma' };

  const amount = a => (a && a.m > 0 ? { m: a.m } : { sec: Math.max(1, (a && a.sec) || 60) });
  /* Lista de fases: calentamiento, N × (trabajo + descanso; sin descanso tras el último) y vuelta a la calma. */
  function phases(plan) {
    const out = [];
    if (plan.warmSec > 0) out.push({ kind: 'warm', sec: plan.warmSec });
    const reps = Math.max(1, Math.round(plan.reps || 1));
    for (let r = 1; r <= reps; r++) {
      out.push({ kind: 'work', rep: r, reps, ...amount(plan.work) });
      if (r < reps) out.push({ kind: 'rest', rep: r, reps, ...amount(plan.rest) });
    }
    if (plan.coolSec > 0) out.push({ kind: 'cool', sec: plan.coolSec });
    return out;
  }

  /* Dónde estás según las muestras: { index, phase, remaining: { sec } | { m }, finished, starts: [{ t, d }] }. */
  function progress(list, samples) {
    let i = 0, start = samples.length ? { t: samples[0].t, d: samples[0].d } : { t: 0, d: 0 };
    const starts = [start];
    const ended = (p, s) => (p.m ? s.d - start.d >= p.m : s.t - start.t >= p.sec);
    for (const s of samples) {
      while (i < list.length && ended(list[i], s)) { i++; start = { t: s.t, d: s.d }; starts.push(start); }
      if (i >= list.length) break;
    }
    const last = samples[samples.length - 1] || start;
    if (i >= list.length) return { index: list.length, phase: null, remaining: null, finished: true, starts };
    const p = list[i];
    const remaining = p.m ? { m: Math.max(0, Math.round(p.m - (last.d - start.d))) } : { sec: Math.max(0, Math.round(p.sec - (last.t - start.t))) };
    return { index: i, phase: p, remaining, finished: false, starts };
  }

  /* Texto corto de una fase: «Rápido 3/6». */
  const title = p => (p.kind === 'work' || p.kind === 'rest' ? `${LABEL[p.kind]} ${p.rep}/${p.reps}` : LABEL[p.kind]);

  /* Distancia, tiempo y ritmo de cada fase a partir de los puntos GPS y de cuándo empezó cada una.
     marks: [{ i (índice de fase), at (ms) }]; dist(a, b) en metros (Geo.distanceMeters). */
  function phaseStats(list, marks, points, endAt, dist) {
    return marks.map((mk, k) => {
      const to = k + 1 < marks.length ? marks[k + 1].at : endAt;
      const pts = points.filter(p => p.t >= mk.at && p.t <= to);
      const m = pts.slice(1).reduce((s, p, j) => s + dist(pts[j], p), 0);
      const sec = Math.max(0, (to - mk.at) / 1000);
      return { ...list[mk.i], index: mk.i, m: Math.round(m), sec: Math.round(sec), paceSecPerKm: m > 20 ? Math.round(sec / (m / 1000)) : null };
    });
  }

  return { TEMPLATES, LABEL, phases, progress, title, phaseStats };
});
