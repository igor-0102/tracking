/* Tracking · C45 · aviso suave en Inicio «Hoy aún no te has pesado»: solo si el recordatorio está activo
   (S.reminder = { on, time: 'HH:MM' }), hoy no hay peso y ya pasó la hora del recordatorio. Lógica pura con tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WeighNudge = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const minutes = hhmm => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

  /* reminder: S.reminder · lastDate: fecha del último peso · today: 'AAAA-MM-DD' · now: Date. */
  function show(reminder, lastDate, today, now) {
    if (!reminder || !reminder.on || lastDate === today) return false;
    const at = minutes(reminder.time);
    return at == null || now.getHours() * 60 + now.getMinutes() >= at;
  }

  return { show, minutes };
});
