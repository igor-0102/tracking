/* Tracking · v3.18.0 · Entreno ↔ rutina: a cuál de tus rutinas corresponde un entreno y cómo se hace una rutina con él.
   Lógica pura con tests; la pantalla, en workout-routine-ui.js. Nunca salen dos rutinas con el mismo nombre ni con los mismos ejercicios. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WorkoutRoutine = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DAY = 86400000;
  const key = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const exercisesOf = x => [...new Set((x.exercises || []).map(e => e.exId))].sort().join('|');

  /* La rutina de ese entreno: la suya, la que se llama igual o la que tiene los mismos ejercicios (en cualquier orden). null si no hay. */
  function find(w, routines) {
    const own = exercisesOf(w);
    return routines.find(r => w.routineId && r.id === w.routineId) || routines.find(r => key(r.name) === key(w.title)) || (own && routines.find(r => exercisesOf(r) === own)) || null;
  }

  /* Rutina con los ejercicios y las series de ese entreno. */
  function make(w, { id, order, name = w.title }) {
    return { id, name, order, exercises: w.exercises.map(e => ({ exId: e.exId, rest: null, ...(e.sup ? { sup: e.sup } : {}),
      sets: e.sets.map(s => ({ type: s.type, kg: s.kg || 0, reps: s.reps || 0, ...(s.km ? { km: s.km } : {}), ...(s.sec ? { sec: s.sec } : {}) })) })) };
  }

  /* ¿Se puede ofrecer? Con un solo ejercicio no merece la pena. */
  const missing = (w, routines) => (w.exercises || []).length > 1 && !find(w, routines);
  /* El último entreno de Hevy (de hace `days` días como mucho) que no tiene rutina. hidden: títulos a los que ya dijiste que no. */
  function offer(workouts, routines, { now, days = 14, hidden = [] }) {
    return workouts.filter(w => w.source === 'hevy' && now - w.start < days * DAY && !hidden.includes(key(w.title)) && missing(w, routines))
      .sort((a, b) => b.start - a.start)[0] || null;
  }
  /* Los entrenos sueltos que se llaman como la rutina: pasan a ser de ella. */
  const sameName = (r, workouts) => workouts.filter(w => !w.routineId && key(w.title) === key(r.name));

  return { key, find, make, missing, offer, sameName };
});
