/* Tracking · resumen de correr (C20): km por semana, mes y año, desnivel y mejores marcas. Lógica pura.
   Una actividad es { id, date: 'AAAA-MM-DD', type, km, movingSec, gainM, efforts: [{ label, ms }] }. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RunStats = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DAY = 864e5;
  const idx = iso => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY);
  const iso = i => new Date(i * DAY).toISOString().slice(0, 10);
  const monday = i => i - ((new Date(i * DAY).getUTCDay() + 6) % 7);
  const round1 = n => Math.round(n * 10) / 10;
  const valid = a => a && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && Number.isFinite(a.km);

  function sum(list) {
    return { km: round1(list.reduce((s, a) => s + a.km, 0)), count: list.length,
      gainM: Math.round(list.reduce((s, a) => s + (a.gainM || 0), 0)), sec: list.reduce((s, a) => s + (a.movingSec || 0), 0) };
  }
  // Semana (de lunes a hoy), mes y año de la fecha «today». type: filtra por tipo (por defecto todas).
  function totals(acts, today, type) {
    const list = acts.filter(a => valid(a) && (!type || a.type === type));
    const w = monday(idx(today));
    return {
      week: sum(list.filter(a => idx(a.date) >= w && a.date <= today)),
      month: sum(list.filter(a => a.date.slice(0, 7) === today.slice(0, 7) && a.date <= today)),
      year: sum(list.filter(a => a.date.slice(0, 4) === today.slice(0, 4) && a.date <= today)),
      all: sum(list),
    };
  }
  // Km de cada una de las últimas «weeks» semanas (la última es la actual), de la más antigua a la actual.
  function weeklyKm(acts, today, weeks = 12, type) {
    const last = monday(idx(today));
    const out = Array.from({ length: weeks }, (_, k) => ({ week: iso(last - (weeks - 1 - k) * 7), km: 0 }));
    for (const a of acts) {
      if (!valid(a) || (type && a.type !== type)) continue;
      const k = weeks - 1 - (last - monday(idx(a.date))) / 7;
      if (k >= 0 && k < weeks) out[k].km = round1(out[k].km + a.km);
    }
    return out;
  }
  // Mejor tiempo de siempre en cada distancia (1 km, 5 km…), solo entre actividades del tipo pedido.
  function bestEfforts(acts, type = 'run') {
    const best = new Map();
    for (const a of acts) {
      if (!valid(a) || a.type !== type) continue;
      for (const e of a.efforts || []) {
        const cur = best.get(e.label);
        if (Number.isFinite(e.ms) && (!cur || e.ms < cur.ms)) best.set(e.label, { label: e.label, ms: e.ms, date: a.date, id: a.id });
      }
    }
    return [...best.values()];
  }
  // Marcas de «act» que mejoran todas las anteriores a ella (para el «🏆 Mejor 5 km»).
  function newBests(acts, act) {
    if (!valid(act)) return [];
    const before = acts.filter(a => valid(a) && a.id !== act.id && a.type === act.type && a.date <= act.date);
    const prev = new Map(bestEfforts(before, act.type).map(b => [b.label, b.ms]));
    return (act.efforts || []).filter(e => Number.isFinite(e.ms) && (!prev.has(e.label) || e.ms < prev.get(e.label))).map(e => e.label);
  }
  // Progreso del objetivo semanal de km (0–1) o null si no hay objetivo.
  const goalProgress = (km, goal) => (goal > 0 ? Math.min(1, km / goal) : null);
  // Tiempo en «h:mm:ss» o «m:ss».
  function fmtTime(ms) {
    const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const two = n => String(n).padStart(2, '0');
    return h ? `${h}:${two(m)}:${two(r)}` : `${m}:${two(r)}`;
  }

  return { totals, weeklyKm, bestEfforts, newBests, goalProgress, fmtTime };
});
