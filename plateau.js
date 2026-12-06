/* Tracking · aviso de estancamiento (C33). Lógica pura, sin interfaz.
   Una sesión es { date (ms), sets: [{ type, kg, reps }] }. Los calentamientos no cuentan. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Plateau = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const MIN_SESSIONS = 6, RECENT = 4, DROP = 0.05;
  const e1rm = (kg, reps) => (!kg || !reps ? 0 : reps === 1 ? kg : kg * (1 + reps / 30));
  const sessionBest = sets => Math.max(0, ...(sets || []).filter(s => s && s.type !== 'warmup').map(s => e1rm(s.kg, s.reps)));

  /* { stalled, kind: 'flat' | 'down' | null, recent, before, best, sessions }.
     Estancado: el mejor 1RM estimado de las 4 últimas sesiones no supera al mejor de antes.
     'down' si además baja más de un 5 %. Con menos de 6 sesiones con carga, o si es cardio, no opina. */
  function analyze(sessions, { cardio = false } = {}) {
    const list = [...(sessions || [])].sort((a, b) => a.date - b.date).map(s => sessionBest(s.sets)).filter(v => v > 0);
    const base = { stalled: false, kind: null, sessions: list.length, best: list.length ? Math.max(...list) : 0 };
    if (cardio || list.length < MIN_SESSIONS) return base;
    const before = Math.max(...list.slice(0, -RECENT)), recent = Math.max(...list.slice(-RECENT));
    if (recent > before) return { ...base, recent, before };
    return { ...base, stalled: true, kind: recent < before * (1 - DROP) ? 'down' : 'flat', recent, before };
  }

  /* ¿Se enseña el aviso? Oculto por el usuario hasta que vuelva a batir su mejor marca. */
  const visible = (result, hiddenAtBest) => !!result.stalled && !(hiddenAtBest != null && result.best <= hiddenAtBest);

  return { analyze, visible, MIN_SESSIONS, RECENT };
});
