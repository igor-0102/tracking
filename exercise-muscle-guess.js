/* Tracking · C41 · grupo muscular de los ejercicios importados (Hevy los deja muchas veces en «Otro»).
   Si está en «Otro» y tiene pareja en el banco de fotos, se usa el grupo del banco SOLO PARA MOSTRAR: el dato guardado
   no cambia y nunca se pisa un grupo elegido por el usuario (ex.muscleByUser). Lógica pura con tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExerciseMuscleGuess = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const VALID = ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Piernas', 'Glúteos', 'Core', 'Cardio'];

  /* ex: { muscle, muscleByUser } · bankItem: { muscle } del banco o null → { muscle, guessed }. */
  function guess(ex, bankItem) {
    const own = ex && ex.muscle;
    if ((own && own !== 'Otro') || (ex && ex.muscleByUser)) return { muscle: own || 'Otro', guessed: false };
    const b = bankItem && bankItem.muscle;
    return VALID.includes(b) ? { muscle: b, guessed: true } : { muscle: own || 'Otro', guessed: false };
  }

  /* En el navegador: pareja del banco (la foto elegida a mano o la más parecida por nombre). */
  let prepared = null;
  function bankItemOf(ex) {
    const g = typeof self !== 'undefined' ? self : globalThis;
    if (!ex || !g.ExerciseBank || !g.ExerciseBankMatch) return null;
    const pick = g.S && g.S.exImgPick && g.S.exImgPick[ex.id];
    if (pick) return g.ExerciseBank.items.find(i => i.id === pick) || null;
    prepared = prepared || g.ExerciseBankMatch.prepare(g.ExerciseBank.items);
    const id = g.ExerciseBankMatch.best(ex.name, prepared);
    return id ? g.ExerciseBank.items.find(i => i.id === id) || null : null;
  }
  const memo = new Map();
  function forEx(ex) {
    if (!ex) return { muscle: 'Otro', guessed: false };
    if ((ex.muscle && ex.muscle !== 'Otro') || ex.muscleByUser) return guess(ex, null);
    const k = `${ex.id}|${ex.name}`;
    if (!memo.has(k)) memo.set(k, bankItemOf(ex));
    return guess(ex, memo.get(k));
  }
  /* Texto para listas: el grupo (adivinado o no). */
  const label = ex => forEx(ex).muscle;

  return { VALID, guess, forEx, label };
});
