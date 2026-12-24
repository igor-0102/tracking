/* Tracking · v3.19.0 · qué músculos has trabajado (por zonas del dibujo y por grupos) y hace cuánto. Sin metas: solo
   cuenta lo que has hecho. Cada serie de trabajo suma 1 a las zonas principales del ejercicio y ½ a las que ayudan; los
   calentamientos no cuentan. Lógica pura con tests; lo pinta muscle-map-ui.js.
   regionsOf(exId) → { primary: [zonas], secondary: [zonas] } (exercise-regions.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./body-map.js'), require('./routine-history.js'));
  else root.MuscleMap = factory(root.BodyMap, root.RoutineHistory);
})(typeof self !== 'undefined' ? self : globalThis, function (BodyMap, RoutineHistory) {
  'use strict';

  const DAY = 86400000, RECENT = 30;                       // días: lo que no se toca en un mes ya no es parte de tu rutina
  const GROUPS = Object.freeze(['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Piernas', 'Glúteos', 'Core']);
  // Series a partir de las que cambia el color: en una semana, en 30 días y en un solo entreno.
  const STEPS = Object.freeze({ week: [0.5, 5, 10], month: [0.5, 20, 40], one: [0.5, 3, 6] });

  const workingSets = sets => (sets || []).filter(s => s && s.type !== 'warmup').length;
  const groupsOf = regions => GROUPS.filter(g => BodyMap.regionsFor(g).some(r => regions.includes(r)));

  function add(out, keys, n) { for (const k of keys) out[k] = (out[k] || 0) + n; }

  /* { zones: { pecho: 9, triceps: 4.5 }, groups: { Pecho: 9, 'Tríceps': 4.5 } } de una lista de entrenos. */
  function count(workouts, regionsOf) {
    const zones = {}, groups = {};
    for (const w of workouts || []) for (const e of (w && w.exercises) || []) {
      const n = workingSets(e.sets), r = regionsOf(e.exId), main = groupsOf(r.primary);
      if (!n) continue;
      add(zones, r.primary, n); add(zones, r.secondary, n / 2);
      add(groups, main, n); add(groups, groupsOf(r.secondary).filter(g => !main.includes(g)), n / 2);
    }
    return { zones, groups };
  }

  /* Última vez (ms) que cada grupo fue lo principal de un ejercicio: { Pecho: 1766… }. */
  function last(workouts, regionsOf) {
    const out = {};
    for (const w of workouts || []) for (const e of (w && w.exercises) || []) {
      if (!workingSets(e.sets)) continue;
      for (const g of groupsOf(regionsOf(e.exId).primary)) if (!(out[g] >= w.start)) out[g] = w.start;
    }
    return out;
  }

  /* Color de cada zona: { pecho: 3 } (1 = algo · 2 = bastante · 3 = mucho; lo que no se ha tocado no sale). */
  function paint(zones, steps = STEPS.week) {
    const out = {};
    for (const [zone, n] of Object.entries(zones)) { const level = steps.filter(min => n >= min).length; if (level) out[zone] = level; }
    return out;
  }

  /* Los grupos con sus series, primero los que llevan más días sin entrenar; al final, los que nunca. */
  function rows(groups, lasts, now) {
    const list = GROUPS.map(name => ({ name, sets: Math.round(groups[name] || 0), last: lasts[name] || null, days: lasts[name] ? RoutineHistory.daysBetween(lasts[name], now) : null }));
    return list.filter(g => g.last).sort((a, b) => b.days - a.days).concat(list.filter(g => !g.last));
  }

  /* Lo que llevas más días sin entrenar, de lo que sí entrenas (algo en los últimos 30 días):
     { names: ['Espalda', 'Bíceps'], days: 5, last, all: ¿es todo? } o null si no hay nada reciente. */
  function longest(lasts, now) {
    const list = rows({}, lasts, now).filter(g => g.last && g.days <= RECENT);
    if (!list.length) return null;
    const top = list.filter(g => g.days === list[0].days);
    return { names: top.map(g => g.name), days: top[0].days, last: Math.max(...top.map(g => g.last)), all: top.length === list.length };
  }

  /* «Espalda y bíceps», «Piernas, glúteos y 1 más». */
  function names(list, max = 2) {
    const low = list.map((n, i) => (i ? n.toLowerCase() : n)), rest = low.length - max;
    if (rest > 0) return `${low.slice(0, max).join(', ')} y ${rest} más`;
    return low.length > 1 ? `${low.slice(0, -1).join(', ')} y ${low[low.length - 1]}` : low[0] || '';
  }

  const since = (workouts, from) => (workouts || []).filter(w => w && w.start >= from);
  const lastDays = (workouts, now, days = RECENT) => since(workouts, now - days * DAY);

  return Object.freeze({ GROUPS, STEPS, groupsOf, count, last, paint, rows, longest, names, since, lastDays });
});
