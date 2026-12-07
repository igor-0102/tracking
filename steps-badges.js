/* Tracking · C50 · logros de pasos: rachas, días, semanas, total y mejor mes. Lógica pura con tests.
   Cada logro: { id, icon, title, desc, got, date (cuándo se consiguió), left (lo que falta, texto) }. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StepsBadges = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
  const monday = date => addDays(date, -((new Date(`${date}T12:00:00`).getDay() + 6) % 7));
  const fmt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sorted = log => Object.entries(log || {}).map(([d, n]) => [d, Math.max(0, Number(n) || 0)]).filter(([, n]) => n > 0).sort((a, b) => (a[0] < b[0] ? -1 : 1));

  /* Racha: primera fecha en la que se llegó a `need` días seguidos con objetivo, y la mejor racha. */
  function streakInfo(days, goal, need) {
    let run = 0, prev = null, best = 0, date = null;
    for (const [d, n] of days) {
      run = n >= goal ? (prev && addDays(prev, 1) === d && run ? run + 1 : 1) : 0;
      prev = d; best = Math.max(best, run);
      if (!date && run >= need) date = d;
    }
    return { date, best };
  }
  /* Primer día en que el acumulado (total o de la semana) cruza `need`. */
  function crossing(days, need, keyOf) {
    const acc = new Map();
    let best = 0;
    for (const [d, n] of days) {
      const k = keyOf(d), v = (acc.get(k) || 0) + n;
      acc.set(k, v); best = Math.max(best, v);
      if (v >= need) return { date: d, best: v };
    }
    return { date: null, best };
  }
  function bestDay(days, need) {
    const hit = days.find(([, n]) => n >= need);
    return { date: hit ? hit[0] : null, best: days.reduce((a, [, n]) => Math.max(a, n), 0) };
  }
  function bestMonth(days) {
    const m = new Map();
    for (const [d, n] of days) m.set(d.slice(0, 7), (m.get(d.slice(0, 7)) || 0) + n);
    let top = null;
    for (const [k, v] of m) if (!top || v > top.count) top = { month: k, count: v };
    return top;
  }

  const badge = (id, icon, title, desc, r, left) => ({ id, icon, title, desc, got: !!r.date, date: r.date, left: r.date ? '' : left(r.best) });

  function list(log, goal) {
    const days = sorted(log), g = Number(goal) > 0 ? goal : 10000;
    const s7 = streakInfo(days, g, 7), s30 = streakInfo(days, g, 30);
    const out = [
      badge('streak7', '🔥', '7 días seguidos', 'Cumple tu objetivo 7 días seguidos', s7, b => `Tu mejor racha: ${b} ${b === 1 ? 'día' : 'días'}`),
      badge('streak30', '🏅', '30 días seguidos', 'Cumple tu objetivo 30 días seguidos', s30, b => `Tu mejor racha: ${b} ${b === 1 ? 'día' : 'días'}`),
      badge('day20k', '🚶', '20.000 en un día', 'Anda 20.000 pasos en un solo día', bestDay(days, 20000), b => `Tu mejor día: ${fmt(b)}`),
      badge('day30k', '🏃', '30.000 en un día', 'Anda 30.000 pasos en un solo día', bestDay(days, 30000), b => `Tu mejor día: ${fmt(b)}`),
      badge('week100k', '📅', '100.000 en una semana', 'De lunes a domingo', crossing(days, 100000, monday), b => `Tu mejor semana: ${fmt(b)}`),
      badge('total1m', '🌍', '1 millón en total', 'Todos tus pasos guardados', crossing(days, 1e6, () => 'all'), b => `Faltan ${fmt(1e6 - b)}`),
      badge('total5m', '🚀', '5 millones en total', 'Todos tus pasos guardados', crossing(days, 5e6, () => 'all'), b => `Faltan ${fmt(5e6 - b)}`),
    ];
    return { badges: out, bestMonth: bestMonth(days) };
  }

  /* Logros conseguidos que aún no estaban en `seen` (lista de ids). */
  const fresh = (badges, seen) => badges.filter(b => b.got && !(seen || []).includes(b.id));

  return { list, fresh };
});
