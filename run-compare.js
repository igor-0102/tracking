/* Tracking · comparar dos actividades (C37). Lógica pura, sin interfaz.
   Actividad: { id, date, type, km, movingSec, gainM }. Parcial: { index, timeMs, complete }. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RunCompare = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const round2 = v => Math.round(v * 100) / 100;
  const pace = a => (a.km > 0 ? a.movingSec / a.km : null);

  /* Actividades del mismo tipo con distancia parecida (±20 %), de la más parecida a la menos. */
  function candidates(acts, act, tolerance = 0.2) {
    if (!act || !(act.km > 0)) return [];
    return (acts || []).filter(a => a && a.id !== act.id && a.type === act.type && a.km > 0 && Math.abs(a.km - act.km) <= act.km * tolerance)
      .sort((a, b) => Math.abs(a.km - act.km) - Math.abs(b.km - act.km) || (a.date < b.date ? 1 : -1));
  }

  /* Diferencias de b respecto a a (b − a). Ritmo en s/km: negativo = b más rápido. */
  function diff(a, b) {
    const pa = pace(a), pb = pace(b);
    return { km: round2(b.km - a.km), movingSec: b.movingSec - a.movingSec, gainM: (b.gainM || 0) - (a.gainM || 0),
      paceSecPerKm: pa != null && pb != null ? Math.round(pb - pa) : null, paceA: pa && Math.round(pa), paceB: pb && Math.round(pb) };
  }

  /* Parciales por km emparejados; faster: 'a', 'b' o null (empate, o falta uno, o tramo incompleto). */
  function pairSplits(sa, sb) {
    const n = Math.max((sa || []).length, (sb || []).length), out = [];
    for (let i = 0; i < n; i++) {
      const a = (sa || [])[i] || null, b = (sb || [])[i] || null;
      let faster = null;
      if (a && b && a.complete !== false && b.complete !== false && a.timeMs !== b.timeMs) faster = a.timeMs < b.timeMs ? 'a' : 'b';
      out.push({ index: i + 1, a, b, faster });
    }
    return out;
  }

  return { candidates, diff, pairSplits };
});
