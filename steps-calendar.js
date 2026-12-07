/* Tracking · C39 · calendario de pasos por meses y años: tono de cada día según el % del objetivo y recuentos.
   Lógica pura con tests. Las fechas (huecos del mes, días del mes, años) salen de GymCalendarCalc. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./gym-calendar-calc.js'), require('./dates.js'));
  else root.StepsCalendar = factory(root.GymCalendarCalc, root.IsoDate);
})(typeof self !== 'undefined' ? self : globalThis, function (Cal, IsoDate) {
  'use strict';

  const { pad } = IsoDate;
  const goalOf = g => (Number.isFinite(g) && g >= 1000 ? Math.round(g) : 10000);
  // Leyenda: 0 = sin datos; 1 = menos del 50 %; 2 = menos del 75 %; 3 = menos del 100 %; 4 = objetivo cumplido.
  const TONES = ['Sin datos', 'Menos del 50 %', 'Del 50 al 75 %', 'Del 75 al 100 %', 'Objetivo cumplido'];

  function tone(count, goal) {
    const n = Number(count) || 0, p = n / goalOf(goal);
    if (n <= 0) return 0;
    return p < 0.5 ? 1 : p < 0.75 ? 2 : p < 1 ? 3 : 4;
  }

  /* Recuento de una lista de [fecha, pasos]: días con datos, días cumplidos, total y media. */
  function count(pairs, goal) {
    const has = pairs.filter(([, n]) => n > 0), total = has.reduce((a, [, n]) => a + n, 0);
    return { days: has.length, goalDays: has.filter(([, n]) => n >= goalOf(goal)).length, total, avg: has.length ? Math.round(total / has.length) : 0 };
  }
  const inPrefix = (log, prefix) => Object.entries(log || {}).filter(([d]) => d.startsWith(prefix));

  /* Un mes: { offset, dayCount, days: [{day, date, count, tone, today}], sum }. month va de 0 a 11. */
  function month(log, year, m, goal, today = '') {
    const view = Cal.monthView(year, m, [], today), prefix = `${year}-${pad(m + 1)}`;
    const days = Array.from({ length: view.dayCount }, (_, i) => {
      const date = `${prefix}-${pad(i + 1)}`, n = (log && log[date]) || 0;
      return { day: i + 1, date, count: n, tone: tone(n, goal), today: view.todayDay === i + 1 };
    });
    return { offset: view.offset, dayCount: view.dayCount, days, sum: count(inPrefix(log, prefix), goal) };
  }

  /* Un año: recuento total y de cada mes. */
  function year(log, y, goal) {
    return { sum: count(inPrefix(log, `${y}-`), goal), months: Array.from({ length: 12 }, (_, m) => count(inPrefix(log, `${y}-${pad(m + 1)}`), goal)) };
  }

  /* Años con pasos (y siempre el actual), de menor a mayor. */
  const years = (log, current) => Cal.yearsWithWorkouts(Object.keys(log || {}).filter(d => log[d] > 0), current);

  return { TONES, tone, month, year, years };
});
