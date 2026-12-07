/* Tracking · C51 · objetivo de pasos inteligente: sugiere subirlo o bajarlo según las 2 últimas semanas.
   Lógica pura con tests. «Ahora no» guarda la fecha en S.stepsGoalHint y no vuelve a salir en 14 días. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StepsGoal = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DAYS = 14, UP = 500, DOWN = 1000, MIN = 3000, MIN_DATA = 10;
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };

  /* Sugerencia o null. Mira los 14 días anteriores a hoy (hoy va a medias). Hace falta tener pasos en al menos
     10 de ellos (si no, no sabemos). ≥ 10 cumplidos → subir 500; < 3 → bajar 1.000 (nunca por debajo de 3.000). */
  function hint(log, goal, today, lastHint) {
    if (lastHint && addDays(lastHint, DAYS) > today) return null;
    let hits = 0, data = 0;
    for (let i = 1; i <= DAYS; i++) {
      const n = Number((log || {})[addDays(today, -i)]) || 0;
      if (n > 0) data++;
      if (n >= goal) hits++;
    }
    if (data < MIN_DATA) return null;
    if (hits >= 10) return { dir: 'up', to: goal + UP, hits, days: DAYS };
    if (hits < 3 && goal > MIN) return { dir: 'down', to: Math.max(MIN, goal - DOWN), hits, days: DAYS };
    return null;
  }

  return { hint, DAYS };
});
