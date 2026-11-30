/* Filtros del selector por grupo muscular y prioridad de favoritos. */
'use strict';

(function exposeExercisePickerFilters(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExercisePickerFilters = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function buildExercisePickerFilters() {
  function byMuscle(rows, muscle) {
    return muscle ? rows.filter(row => row.muscle === muscle) : [...rows];
  }

  function favoritesFirst(rows) {
    return [...rows].sort((a, b) => Number(!!b.exercise?.fav) - Number(!!a.exercise?.fav)
      || (b.times || 0) - (a.times || 0)
      || a.name.localeCompare(b.name, 'es'));
  }

  return Object.freeze({ byMuscle, favoritesFirst });
});
