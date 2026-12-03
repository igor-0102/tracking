/* Tracking · cálculos puros del calendario anual de entrenos. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GymCalendarCalc = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DAY = 864e5;
  const validISO = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  function yearsWithWorkouts(dates, currentYear) {
    const years = new Set([currentYear]);
    for (const date of dates) if (validISO(date)) years.add(Number(date.slice(0, 4)));
    return [...years].sort((a, b) => a - b);
  }
  function monthView(year, month, dates, today = '') {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    const first = new Date(year, month, 1).getDay();
    const markedDays = new Set(dates.filter(d => validISO(d) && d.startsWith(prefix)).map(d => Number(d.slice(8, 10))));
    return { offset: (first + 6) % 7, dayCount: new Date(year, month + 1, 0).getDate(), markedDays,
      todayDay: today.startsWith(prefix) ? Number(today.slice(8, 10)) : null };
  }
  function weekStart(iso) {
    const [year, month, day] = iso.split('-').map(Number);
    const index = Math.floor(Date.UTC(year, month - 1, day) / DAY);
    return index - ((new Date(index * DAY).getUTCDay() + 6) % 7);
  }
  function yearSummary(dates, year) {
    const prefix = `${year}-`, workouts = dates.filter(d => validISO(d) && d.startsWith(prefix));
    const weeks = [...new Set(workouts.map(weekStart))].sort((a, b) => a - b);
    let bestStreak = 0, streak = 0, previous = null;
    for (const week of weeks) {
      streak = previous != null && week - previous === 7 ? streak + 1 : 1;
      bestStreak = Math.max(bestStreak, streak);
      previous = week;
    }
    return { workouts: workouts.length, days: new Set(workouts).size, weeks: weeks.length, bestStreak };
  }

  return { yearsWithWorkouts, monthView, yearSummary };
});
