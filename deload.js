/* Tracking · C74 · aviso de semana de descarga: 6 semanas o más seguidas entrenando y 3 ejercicios o más estancados
   (Plateau). «Ahora no» lo esconde 21 días (S.deloadHideUntil). Lógica pura con tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else root.Deload = factory(root.IsoDate);
})(typeof self !== 'undefined' ? self : globalThis, function (IsoDate) {
  'use strict';

  const MIN_WEEKS = 6, MIN_STALLED = 3, HIDE_DAYS = 21;

  /* ¿Se enseña? weeks: semanas seguidas · stalled: ejercicios estancados · hideUntil: 'AAAA-MM-DD' o null. */
  function show({ weeks, stalled, hideUntil, today, enabled = true }) {
    if (!enabled || !(weeks >= MIN_WEEKS) || !(stalled >= MIN_STALLED)) return false;
    return !hideUntil || today >= hideUntil;
  }

  const hideUntil = today => IsoDate.addDays(today, HIDE_DAYS);

  const text = (weeks, stalled) => `Llevas ${weeks} semanas seguidas y ${stalled} ejercicios sin mejorar. Una semana más suave (mitad de series, mismo peso) suele ayudar.`;

  return { show, hideUntil, text, MIN_WEEKS, MIN_STALLED, HIDE_DAYS };
});
