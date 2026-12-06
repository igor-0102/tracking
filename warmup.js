/* Tracking · series de calentamiento automáticas (C31). Lógica pura, sin interfaz.
   Trabaja en la unidad que ve el usuario (kg o lb): quien la llama convierte. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Warmup = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const BAR_STEPS = [[null, 10], [0.4, 8], [0.6, 5], [0.8, 3]];   // [porcentaje (null = barra sola), repeticiones]
  const FREE_STEPS = [[0.5, 8], [0.75, 4]];
  const round2 = v => Math.round(v * 100) / 100;

  /* ¿Se hace con barra? Por el material del catálogo o, si no lo hay, por el nombre. */
  function isBarbell(equipment, name) {
    if (equipment) return /^(barra|multipower)$/i.test(String(equipment).trim());
    return /\bbarra\b|multipower|smith|barbell/i.test(String(name || ''));
  }

  /* Peso cargable más cercano con barra: barra + múltiplos de `step` (los dos discos, uno por lado). */
  const loadable = (v, bar, step) => Math.max(bar, round2(bar + Math.round((v - bar) / step) * step));

  /* Series de calentamiento para un peso de trabajo.
     opts: { work, barbell, bar = 20, step = 5 (2,5 por lado), round = 1 (sin barra) } → [{ kg, reps }]. */
  function plan({ work, barbell, bar = 20, step = 5, round = 1 }) {
    if (!(work > 0)) return [];
    const withBar = barbell && bar > 0;
    if (withBar && work <= bar) return [];
    const steps = withBar ? BAR_STEPS : FREE_STEPS;
    const out = [];
    for (const [pct, reps] of steps) {
      const kg = withBar ? (pct == null ? bar : loadable(work * pct, bar, step)) : round2(Math.round(work * pct / round) * round);
      if (!(kg > 0) || kg >= work || out.some(s => s.kg === kg)) continue;
      out.push({ kg, reps });
    }
    return out;
  }

  /* Dónde van las series nuevas: tras los calentamientos que se quedan y antes de la primera serie de trabajo. */
  function insertIndex(sets) {
    const i = (sets || []).findIndex(s => s.type !== 'warmup');
    return i < 0 ? (sets || []).length : i;
  }

  return { plan, isBarbell, loadable, insertIndex };
});
