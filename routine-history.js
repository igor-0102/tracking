/* Lógica pura de la página de una rutina: buscar cuándo la hiciste y decirlo en palabras.
   Funciona en el navegador (window.RoutineHistory) y en Node (tests). */
'use strict';

(function exposeRoutineHistory(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RoutineHistory = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function buildRoutineHistory() {
  const normalize = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const DAY = 86400000;

  // Entrenos de una rutina, del más reciente al más antiguo: por su id o, si se importó, por el mismo nombre.
  function routineWorkouts(routine, workouts) {
    if (!routine) return [];
    const name = normalize(routine.name);
    return (workouts || [])
      .filter(w => w && ((w.routineId && w.routineId === routine.id) || (name && normalize(w.title) === name)))
      .sort((a, b) => b.start - a.start);
  }

  // Días de calendario entre dos momentos (de ayer por la noche a hoy por la mañana: 1).
  function daysBetween(thenMs, nowMs) {
    const startOf = ms => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
    return Math.round((startOf(nowMs) - startOf(thenMs)) / DAY);
  }

  // La rutina que toca: de las que haces (alguna vez en los últimos 30 días), la que lleva más tiempo sin hacerse.
  // Si no hay ninguna reciente, la primera de tu lista.
  function next(routines, workouts, nowMs = Date.now()) {
    let pick = null;
    const recent = (workouts || []).filter(w => w && w.start >= nowMs - 32 * DAY);      // con años de entrenos, mirar todos se nota
    for (const routine of routines || []) {
      const last = routineWorkouts(routine, recent)[0];
      if (last && daysBetween(last.start, nowMs) <= 30 && (!pick || last.start < pick.start)) pick = { routine, start: last.start };
    }
    return pick ? pick.routine : (routines || [])[0] || null;
  }

  // «hoy», «ayer», «hace 3 días», «hace 2 semanas», «hace 4 meses», «hace más de un año».
  function daysAgoText(thenMs, nowMs = Date.now()) {
    const days = daysBetween(thenMs, nowMs);
    if (days <= 0) return 'hoy';
    if (days === 1) return 'ayer';
    if (days < 14) return `hace ${days} días`;
    if (days < 60) return `hace ${Math.floor(days / 7)} semanas`;
    if (days < 365) return `hace ${Math.floor(days / 30)} meses`;
    return 'hace más de un año';
  }

  // Series que hiciste de un ejercicio en un entreno (null si no lo hiciste).
  function exerciseInWorkout(workout, exId) {
    return (workout?.exercises || []).find(ex => ex.exId === exId) || null;
  }

  return Object.freeze({ routineWorkouts, daysBetween, daysAgoText, next, exerciseInWorkout });
});
