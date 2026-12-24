/* Compara un entreno con la sesión parecida más reciente (página de la rutina). */
'use strict';

(() => {
  const volume = workout => (workout.exercises || []).reduce((total, exercise) => total
    + (exercise.sets || []).filter(set => set.type !== 'warmup').reduce((sum, set) => sum + (set.kg || 0) * (set.reps || 0), 0), 0);
  const setCount = workout => (workout.exercises || []).reduce((total, exercise) => total
    + (exercise.sets || []).filter(set => set.type !== 'warmup').length, 0);
  const exerciseIds = workout => [...new Set((workout.exercises || []).map(ex => ex.exId))].sort();
  const sameExercises = (left, right) => {
    const a = exerciseIds(left), b = exerciseIds(right);
    return a.length > 0 && a.length === b.length && a.every((id, index) => id === b[index]);
  };

  function comparable(workout, history) {
    return history.filter(item => item.id !== workout.id && item.start < workout.start)
      .filter(item => (workout.routineId && item.routineId === workout.routineId)
        || (item.title === workout.title) || sameExercises(workout, item))
      .sort((a, b) => b.start - a.start)[0] || null;
  }

  function comparison(workout, history) {
    const previous = comparable(workout, history);
    if (!previous) return null;
    return { previous, volumeDelta: volume(workout) - volume(previous), setDelta: setCount(workout) - setCount(previous),
      durationDelta: (workout.end - workout.start) - (previous.end - previous.start) };
  }

  // «350 kg más, 7 min menos que la vez anterior». Lo que no cambia no se dice; '' si no hay con qué comparar.
  function comparisonText(result, weight = kg => `${Math.round(kg)} kg`) {
    if (!result) return '';
    const says = (delta, text) => (delta ? `${text(Math.abs(delta))} ${delta > 0 ? 'más' : 'menos'}` : '');
    const parts = [says(Math.round(result.volumeDelta), weight), says(result.setDelta, n => `${n} ${n === 1 ? 'serie' : 'series'}`), says(Math.round(result.durationDelta / 60000), n => `${n} min`)].filter(Boolean);
    return parts.length ? `${parts.join(', ')} que la vez anterior` : 'Igual que la vez anterior';
  }

  window.GymSummaryComparison = Object.freeze({ volume, setCount, sameExercises, comparison, comparisonText });
})();
