/* Tracking · v3.19.0 · cuentas de la página de un entreno: la mejor serie, cada ejercicio frente a la última vez que lo
   hiciste, los récords juntos por ejercicio y con qué se compara lo que has movido. Lógica pura con tests (workout-page.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./gymcalc.js'));
  else root.WorkoutCompare = factory(root.GymCalc);
})(typeof self !== 'undefined' ? self : globalThis, function (GymCalc) {
  'use strict';

  const oneRep = s => GymCalc.e1rm(s.kg, s.reps);
  const isCardio = s => !!(s && (s.km || s.sec));
  const working = sets => (sets || []).filter(s => s && s.type !== 'warmup');
  const round = v => Math.round(v * 100) / 100;

  // La mejor serie sin calentamiento: la de más 1RM estimado o, sin peso, la de más repeticiones.
  function best(sets) {
    let top = null;
    for (const s of working(sets)) if (!top || oneRep(s) > oneRep(top) || (!oneRep(s) && !oneRep(top) && (s.reps || 0) > (top.reps || 0))) top = s;
    return top || (sets && sets[0]) || { kg: 0, reps: 0 };
  }

  /* Lo de hoy frente a la última vez: { way: 1 (mejor) | 0 (igual) | -1 (peor), kg, reps } con lo que cambia en la mejor serie
     (kg y reps: null si no explican el cambio). null si no hay con qué comparar o es cardio. */
  function against(sets, before) {
    if (!working(sets).length || !working(before).length) return null;
    const now = best(sets), old = best(before);
    if (isCardio(now) || isCardio(old)) return null;
    const kg = round((now.kg || 0) - (old.kg || 0)), reps = (now.reps || 0) - (old.reps || 0);
    const diff = oneRep(now) || oneRep(old) ? oneRep(now) - oneRep(old) : reps, way = Math.abs(diff) < 0.01 ? 0 : Math.sign(diff);
    const explains = v => (way && Math.sign(v) === way ? Math.abs(v) : null);
    return { way, kg: explains(kg), reps: explains(kg) || kg ? null : explains(reps) };
  }

  /* [{ exId, label, value }] → una línea por ejercicio: { exId, labels: 'Peso máximo y 1RM estimado', value: '60 kg' }. */
  function records(list) {
    const by = new Map();
    for (const r of list || []) by.set(r.exId, [...(by.get(r.exId) || []), r]);
    return [...by].map(([exId, all]) => ({ exId, labels: all.map(r => r.label).join(' y '), value: all[0].value }));
  }

  /* Con qué se compara lo que has movido: «lo que pesan 9 coches 🚗». '' si es poco. */
  const THINGS = [[300000, 150000, 'una ballena', 'ballenas', '🐳'], [12000, 5000, 'un elefante', 'elefantes', '🐘'], [1200, 1200, 'un coche', 'coches', '🚗'], [500, 500, 'un caballo', 'caballos', '🐴']];
  function lifted(kg) {
    const thing = THINGS.find(([from]) => kg >= from);
    if (!thing) return '';
    const [, weight, one, many, icon] = thing, n = Math.max(1, Math.round(kg / weight));
    return `${n === 1 ? `lo que pesa ${one}` : `lo que pesan ${n} ${many}`} ${icon}`;
  }

  return Object.freeze({ best, against, records, lifted });
});
