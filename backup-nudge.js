/* Tracking · C80 · aviso suave en Inicio «Hace 34 días que no guardas una copia». Sale si la última copia tiene más
   de 30 días (o nunca hubo) y hay más de 20 pesos o 5 entrenos. La ✕ lo esconde 14 días (S.backupNudgeHide).
   Mismo patrón que weigh-nudge.js. Lógica pura con tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else root.BackupNudge = factory(root.IsoDate);
})(typeof self !== 'undefined' ? self : globalThis, function (IsoDate) {
  'use strict';

  const DUE_DAYS = 30, HIDE_DAYS = 14;
  const between = (a, b) => Math.round((IsoDate.at(b) - IsoDate.at(a)) / 86400000);

  /* null si no toca; si toca, { days } (días desde la última copia, o null si nunca). */
  function check({ lastBackup, hideUntil, weights, workouts, today }) {
    if (!(weights > 20 || workouts > 5)) return null;
    if (hideUntil && today < hideUntil) return null;
    if (!lastBackup) return { days: null };
    const days = between(lastBackup, today);
    return days > DUE_DAYS ? { days } : null;
  }

  const hideUntil = today => IsoDate.addDays(today, HIDE_DAYS);

  /* Texto del aviso. auto: la app de Android ya guarda una copia automática dentro del móvil. */
  function text(r, auto) {
    const head = r.days == null ? 'Aún no has guardado ninguna copia' : `Hace ${r.days} días que no guardas una copia`;
    const sub = auto ? 'La copia automática está dentro del móvil: conviene tener otra fuera (por si lo pierdes o se rompe).' : 'Guárdala fuera del móvil para no perder tu historial.';
    return { head, sub };
  }

  return { check, hideUntil, text, DUE_DAYS, HIDE_DAYS };
});
