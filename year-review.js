/* Tracking · v3.19.0 · «Tu año»: lo que has hecho en un año, con lo que ya está guardado en el móvil. Lógica pura con tests.
   La página, el aviso de Inicio y la imagen: year-review-ui.js. Fechas en texto: 'AAAA-MM-DD'. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./gym-calendar-calc.js'));
  else root.YearReview = factory(root.GymCalendarCalc);
})(typeof self !== 'undefined' ? self : globalThis, function (GymCalendarCalc) {
  'use strict';

  const MARATHON = 42.195, MIN_DAYS = 14, MIN_TIMES = 3, DAY = 86400000;
  const inYear = (date, year) => String(date || '').startsWith(`${year}-`);

  /* El año que toca enseñar: en enero, el que acaba de terminar. */
  const yearFor = today => Number(today.slice(0, 4)) - (today.slice(5, 7) === '01' ? 1 : 0);
  /* Del 15 de diciembre al 15 de enero, el año del que avisar en Inicio; null si no toca o ya lo has visto. */
  function noticeYear(today, seen) {
    const day = today.slice(5), year = yearFor(today);
    return (day >= '12-15' || day <= '01-15') && !(seen >= year) ? year : null;
  }

  /* El año en cuadros, una columna por semana (lunes arriba): { cols, cells: [{ date, col, row }], months: [columna de cada mes] }. */
  function grid(year) {
    const start = Date.UTC(year, 0, 1), days = Math.round((Date.UTC(year + 1, 0, 1) - start) / DAY), off = (new Date(start).getUTCDay() + 6) % 7;
    const cells = Array.from({ length: days }, (_, i) => ({ date: new Date(start + i * DAY).toISOString().slice(0, 10), col: Math.floor((i + off) / 7), row: (i + off) % 7 }));
    return { cols: cells[days - 1].col + 1, cells, months: cells.filter(c => c.date.endsWith('-01')).map(c => c.col) };
  }

  // El mes con más días de entreno (0–11), o null.
  function bestMonth(dates) {
    const n = Array(12).fill(0);
    for (const d of dates) n[Number(d.slice(5, 7)) - 1]++;
    return Math.max(...n) ? n.indexOf(Math.max(...n)) : null;
  }

  /* Correr o, si ese año no corriste, el deporte con más km: { type, km, times } o null. */
  function sport(activities, year) {
    const by = new Map();
    for (const a of activities) if (inYear(a.date, year) && a.km > 0) { const s = by.get(a.type) || { type: a.type, km: 0, times: 0 }; s.km += a.km; s.times++; by.set(a.type, s); }
    return by.get('run') || [...by.values()].sort((a, b) => b.km - a.km)[0] || null;
  }

  /* Tu peso (media de 7 días) al empezar y al acabar: { from, to }, o null si hay menos de dos semanas de registros. */
  function weightChange(weights, year) {
    const list = weights.filter(w => inYear(w.date, year)), a = list[0], b = list[list.length - 1];
    return a && (Date.parse(b.date) - Date.parse(a.date)) / DAY >= MIN_DAYS ? { from: a.trend, to: b.trend } : null;
  }

  /* Lo que más has subido: el peso más alto de cada ejercicio, del que tenías al empezar el año (o el de tu primera sesión, si
     no lo hacías antes) al mejor del año. Solo ejercicios hechos 3 días o más. → [{ exId, from, to, percent }]. */
  function rises(workouts, year, max = 3) {
    const by = new Map();
    for (const w of [...workouts].sort((a, b) => a.start - b.start)) {
      if (Number(w.date.slice(0, 4)) > year) break;
      for (const e of w.exercises || []) {
        const kg = Math.max(0, ...(e.sets || []).filter(s => s && s.type !== 'warmup' && s.reps > 0).map(s => s.kg || 0));
        if (!kg) continue;
        const r = by.get(e.exId) || { exId: e.exId, before: 0, first: 0, to: 0, times: 0 };
        if (inYear(w.date, year)) { r.first = r.first || kg; r.to = Math.max(r.to, kg); r.times++; } else r.before = Math.max(r.before, kg);
        by.set(e.exId, r);
      }
    }
    return [...by.values()].map(r => ({ ...r, from: r.before || r.first })).filter(r => r.times >= MIN_TIMES && r.to > r.from)
      .map(({ exId, from, to }) => ({ exId, from, to, percent: Math.round((to / from - 1) * 100) })).sort((a, b) => b.percent - a.percent || b.to - a.to).slice(0, max);
  }

  /* workouts: [{ date, start, volume, exercises }] · activities: [{ date, type, km }] · weights: [{ date, trend }] por fecha ·
     steps: { fecha: pasos }. dates: los días con entreno (para la cuadrícula). */
  function build({ year, workouts = [], activities = [], weights = [], steps = {} }) {
    const mine = workouts.filter(w => inYear(w.date, year)), dates = new Set(mine.map(w => w.date));
    return { year, dates, days: dates.size, streak: GymCalendarCalc.yearSummary([...dates], year).bestStreak, best: bestMonth(dates),
      kg: mine.reduce((a, w) => a + (w.volume || 0), 0), sport: sport(activities, year), weight: weightChange(weights, year),
      steps: Object.entries(steps).reduce((a, [date, n]) => a + (inYear(date, year) ? Number(n) || 0 : 0), 0), rises: rises(workouts, year) };
  }

  /* Lo justo para el aviso de Inicio, que se pinta a menudo: { days, sport }. dates: las fechas de los entrenos. */
  const brief = ({ year, dates = [], activities = [] }) => ({ days: new Set(dates.filter(d => inYear(d, year))).size, sport: sport(activities, year) });

  /* 317 km → «7 maratones y media»; '' si no llega a media. */
  function marathons(km) {
    const halves = Math.floor((km / MARATHON) * 2), whole = Math.floor(halves / 2);
    if (!halves) return '';
    return whole ? `${whole} ${whole === 1 ? 'maratón' : 'maratones'}${halves % 2 ? ' y media' : ''}` : 'Más de media maratón';
  }

  return Object.freeze({ yearFor, noticeYear, grid, bestMonth, weightChange, rises, build, brief, marathons });
});
