/* Copia y restaura un entreno en curso sin reemplazar las funciones globales de la app. */
'use strict';

(() => {
  function clone(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }

  function validActiveWorkout(workout) {
    return !!workout && typeof workout.id === 'string' && Number.isFinite(workout.start)
      && Array.isArray(workout.exercises)
      && workout.exercises.every(ex => ex && typeof ex.exId === 'string' && Array.isArray(ex.sets)
        && ex.sets.every(set => set && typeof set === 'object'));
  }

  function capture(workout) { return clone(workout); }

  async function restore(workout) {
    if (G.active || !validActiveWorkout(workout)) return false;
    const known = new Set(G.exercises.map(ex => ex.id));
    if (!workout.exercises.every(ex => known.has(ex.exId))) return false;
    G.active = clone(workout);
    await DB.putKey('active', G.active);
    renderActiveBar();
    if (typeof nativeWorkoutSync === 'function') nativeWorkoutSync();
    return true;
  }

  window.GymActiveBackup = Object.freeze({ capture, restore, validActiveWorkout });
})();
