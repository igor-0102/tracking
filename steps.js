/* Tracking · pasos (v3.6.0): cálculos del velocímetro de Inicio y del resumen de pasos. Lógica pura con tests.
   El registro es { 'AAAA-MM-DD': pasos } (S.stepsLog), lo llena Health Connect. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else root.Steps = factory(root.IsoDate);
})(typeof self !== 'undefined' ? self : globalThis, function (IsoDate) {
  'use strict';

  const { addDays } = IsoDate;

  const DEFAULT_GOAL = 10000;
  const SWEEP = 240;                    // grados del arco del velocímetro (de −120° a +120°, 0° = arriba)
  // 7342 → «7.342» (siempre con punto, también con 4 cifras).
  const fmt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const goalOf = g => (Number.isFinite(g) && g >= 1000 ? Math.round(g) : DEFAULT_GOAL);

  /* Velocímetro: fracción llena (0–1), % real (puede pasar de 100), ángulo de la aguja y si se cumplió. */
  function gauge(count, goal) {
    const g = goalOf(goal), n = Math.max(0, Math.round(count || 0)), frac = Math.min(1, n / g);
    return { count: n, goal: g, frac, pct: Math.round((n / g) * 100), angle: -SWEEP / 2 + frac * SWEEP, done: n >= g };
  }

  /* Punto del arco: ángulo en grados (0 = arriba, positivo a la derecha). */
  function polar(cx, cy, r, deg) {
    const a = ((deg - 90) * Math.PI) / 180;
    return [Math.round((cx + r * Math.cos(a)) * 100) / 100, Math.round((cy + r * Math.sin(a)) * 100) / 100];
  }
  /* Trazo SVG de un arco de a0 a a1 grados (a1 > a0). */
  function arcPath(cx, cy, r, a0, a1) {
    if (a1 - a0 < 0.01) return '';
    const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1);
    return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  }

  /* Los últimos n días hasta `today` (incluido), del más antiguo al más nuevo: [{date, count}]. */
  function lastDays(log, today, n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) { const date = addDays(today, -i); out.push({ date, count: (log && log[date]) || 0 }); }
    return out;
  }

  /* Días seguidos cumpliendo el objetivo hasta hoy (si hoy aún no, cuenta hasta ayer). */
  function streak(log, today, goal) {
    const g = goalOf(goal);
    let day = (log && log[today]) >= g ? today : addDays(today, -1), n = 0;
    while (log && log[day] >= g) { n++; day = addDays(day, -1); }
    return n;
  }

  /* Resumen: media de 7 y 30 días (sin contar hoy, que va a medias), mejor día y días con objetivo en 30.
     La media es solo de los días con pasos; C62: avg7Days y avg30Days dicen cuántos días entraron en cada una. */
  function stats(log, today, goal) {
    const g = goalOf(goal), before = lastDays(log, addDays(today, -1), 30);
    const has = list => list.filter(d => d.count > 0);
    const avg = list => { const h = has(list); return h.length ? Math.round(h.reduce((a, d) => a + d.count, 0) / h.length) : 0; };
    let best = null;
    for (const [date, count] of Object.entries(log || {})) if (count > 0 && (!best || count > best.count)) best = { date, count };
    return {
      avg7: avg(before.slice(-7)), avg30: avg(before), avg7Days: has(before.slice(-7)).length, avg30Days: has(before).length,
      best, goalDays30: before.filter(d => d.count >= g).length, streak: streak(log, today, g), days: Object.keys(log || {}).length,
    };
  }

  /* C62 · Texto bajo la media: «sin contar hoy» y, si faltan días, de cuántos días con datos es. */
  function avgNote(days, of) {
    if (days >= of) return 'sin contar hoy';
    if (!days) return 'sin contar hoy · aún sin datos';
    return `sin contar hoy · de ${days} ${days === 1 ? 'día' : 'días'} con datos`;
  }

  /* C40 · Distancia y calorías aproximadas de los pasos. Paso = estatura × 0,415 (hombre) o × 0,413 (mujer),
     0,75 m sin estatura; calorías ≈ 0,04 kcal por paso × (peso / 70), 70 kg sin peso. */
  function walk(count, { cm, sex, kg } = {}) {
    const n = Math.max(0, Math.round(Number(count) || 0));
    const stride = Number(cm) >= 100 && Number(cm) <= 250 ? (Number(cm) / 100) * (sex === 'm' ? 0.413 : 0.415) : 0.75;
    const w = Number(kg) >= 25 && Number(kg) <= 400 ? Number(kg) : 70;
    return { km: Math.round((n * stride) / 10) / 100, kcal: Math.round(n * 0.04 * (w / 70)), stride: Math.round(stride * 100) / 100 };
  }
  // 5.12 → «5,1»
  const fmtKm = km => (Math.round((Number(km) || 0) * 10) / 10).toFixed(1).replace('.', ',');

  return { walk, fmtKm, fmt, DEFAULT_GOAL, SWEEP, goalOf, gauge, polar, arcPath, lastDays, streak, stats, avgNote, addDays };
});
