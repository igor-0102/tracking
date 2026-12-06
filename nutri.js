/* Tracking · cálculos de nutrición. Funciones puras, sin interfaz ni almacenamiento.
   Se usa en el navegador (window.Nutri) y en los tests de Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Nutri = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /* ---------- Perfil ---------- */
  const ACTIVITY = [
    { id: 'sedentario', label: 'Sedentario', desc: 'Poco o ningún ejercicio', factor: 1.2 },
    { id: 'ligera', label: 'Ligera', desc: 'Ejercicio 1–3 días por semana', factor: 1.375 },
    { id: 'moderada', label: 'Moderada', desc: 'Ejercicio 3–5 días por semana', factor: 1.55 },
    { id: 'alta', label: 'Alta', desc: 'Ejercicio 6–7 días por semana', factor: 1.725 },
    { id: 'muy_alta', label: 'Muy alta', desc: 'Dos sesiones al día o trabajo físico', factor: 1.9 },
  ];
  const LIMITS = { kg: [30, 300], cm: [100, 250], age: [10, 100] };
  const inRange = (v, [a, b]) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;

  // Edad en años cumplidos a partir de la fecha de nacimiento (AAAA-MM-DD).
  function ageFromBirth(birthISO, todayISO) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthISO || '') || !/^\d{4}-\d{2}-\d{2}$/.test(todayISO || '')) return null;
    const [by, bm, bd] = birthISO.split('-').map(Number);
    const [ty, tm, td] = todayISO.split('-').map(Number);
    let age = ty - by;
    if (tm < bm || (tm === bm && td < bd)) age--;
    return age >= 0 ? age : null;
  }
  // La fecha de nacimiento manda sobre la edad manual.
  function profileAge(profile, todayISO) {
    const a = ageFromBirth(profile && profile.birth, todayISO);
    if (a != null) return a;
    return profile && typeof profile.age === 'number' ? profile.age : null;
  }

  // Tasa metabólica basal (Mifflin-St Jeor), en kcal/día. Sin redondear.
  function bmr({ sex, kg, cm, age }) {
    if ((sex !== 'h' && sex !== 'm') || !inRange(kg, LIMITS.kg) || !inRange(cm, LIMITS.cm) || !inRange(age, LIMITS.age)) return null;
    return 10 * kg + 6.25 * cm - 5 * age + (sex === 'h' ? 5 : -161);
  }
  // Actividad personalizada: tipo de trabajo (base) + horas de entreno a la semana.
  const JOBS = [
    { id: 'sentado', label: 'Sentado', desc: 'Oficina, estudiar, conducir', factor: 1.2 },
    { id: 'pie', label: 'De pie', desc: 'Andas o estás de pie buena parte del día', factor: 1.3 },
    { id: 'fisico', label: 'Físico', desc: 'Cargas peso o te mueves sin parar', factor: 1.45 },
  ];
  const SESSION_MINUTES = [30, 45, 60, 90, 120];
  const KCAL_FACTOR_PER_WEEKLY_HOUR = 0.05;   // cada hora de entreno a la semana suma 0,05 al factor
  function detailedFactor(d) {
    const job = d && JOBS.find(j => j.id === d.job);
    const days = d && d.days, min = d && d.minutes;
    if (!job || !Number.isInteger(days) || days < 0 || days > 7 || typeof min !== 'number' || !(min >= 0 && min <= 240)) return null;
    const f = job.factor + days * (min / 60) * KCAL_FACTOR_PER_WEEKLY_HOUR;
    return Math.round(Math.min(f, 2.2) * 1000) / 1000;
  }
  // Datos del nivel elegido: uno de la lista o «detalle» (personalizado).
  function activityInfo(id, detail) {
    if (id === 'detalle') {
      const factor = detailedFactor(detail);
      if (factor == null) return null;
      const job = JOBS.find(j => j.id === detail.job);
      const train = detail.days ? `Entrenas ${detail.days} ${detail.days === 1 ? 'día' : 'días'} por semana, ${detail.minutes} min cada vez` : 'Sin entrenos';
      return { id, label: 'Personalizada', factor, desc: `${train} · trabajo ${job.label.toLowerCase()}` };
    }
    return ACTIVITY.find(a => a.id === id) || null;
  }
  const activityFactor = (id, detail) => (activityInfo(id, detail) || {}).factor || null;
  // Gasto energético total = TMB × factor de actividad.
  function tdee(bmrValue, activityId, detail) {
    const f = activityFactor(activityId, detail);
    return bmrValue == null || f == null ? null : bmrValue * f;
  }
  function validateProfile(p) {
    const errors = [];
    if (p.kg != null && !inRange(p.kg, LIMITS.kg)) errors.push(`El peso debe estar entre ${LIMITS.kg[0]} y ${LIMITS.kg[1]} kg`);
    if (p.cm != null && !inRange(p.cm, LIMITS.cm)) errors.push(`La altura debe estar entre ${LIMITS.cm[0]} y ${LIMITS.cm[1]} cm`);
    if (p.age != null && !inRange(p.age, LIMITS.age)) errors.push(`La edad debe estar entre ${LIMITS.age[0]} y ${LIMITS.age[1]} años`);
    return errors;
  }

  /* ---------- Objetivo ---------- */
  const GOAL_TYPES = [
    { id: 'def', label: 'Definición', pct: -20 },
    { id: 'mant', label: 'Mantenimiento', pct: 0 },
    { id: 'vol', label: 'Volumen', pct: 10 },
  ];
  // kcal = GET ajustado en %; proteína y grasa en g por kg de peso; carbohidratos, lo que quede.
  function goalTargets({ tdee: get, pct = 0, kg, protGkg = 0, fatGkg = 0 }) {
    if (get == null || !(kg > 0)) return null;
    const kcal = get * (1 + pct / 100);
    const p = protGkg * kg;
    const f = fatGkg * kg;
    const c = Math.max(0, (kcal - p * 4 - f * 9) / 4);
    return { kcal, p, f, c, over: p * 4 + f * 9 > kcal };
  }

  /* ---------- Macros ---------- */
  const FIELDS = ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'salt'];
  const zero = () => ({ kcal: 0, p: 0, c: 0, f: 0, fiber: 0, sugar: 0, salt: 0 });
  // Sal (g) a partir del sodio (mg).
  const saltFromSodium = mg => (mg || 0) * 2.5 / 1000;

  // Gramos de un ingrediente: cantidad en gramos, o nº de porciones × gramos de la porción.
  function itemGrams(item) {
    const q = Number(item && item.qty) || 0;
    if (item && item.unit === 'portion') return q * (Number(item.portionG) || 0);
    return q;
  }
  // Macros de un ingrediente. `per100` son los valores por 100 g.
  function itemMacros(item) {
    const g = itemGrams(item);
    const out = zero();
    const per = (item && item.per100) || {};
    for (const k of FIELDS) out[k] = (Number(per[k]) || 0) * g / 100;
    return out;
  }
  function sumMacros(list) {
    const out = zero();
    for (const m of list) for (const k of FIELDS) out[k] += (m && m[k]) || 0;
    return out;
  }
  const optionMacros = option => sumMacros(((option && option.items) || []).map(itemMacros));
  // Total del día: `selected` es la lista de opciones elegidas (una por comida).
  const dayMacros = selected => sumMacros((selected || []).filter(Boolean).map(optionMacros));

  /* ---------- Lista de la compra ---------- */
  // Suma los gramos de cada alimento en las opciones elegidas y los multiplica por los días.
  function shoppingList(selected, days = 1) {
    const map = new Map();
    for (const opt of (selected || []).filter(Boolean)) {
      for (const it of opt.items || []) {
        const key = it.key || 'n:' + it.name;
        const cur = map.get(key) || { key, name: it.name, grams: 0 };
        cur.grams += itemGrams(it) * days;
        map.set(key, cur);
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  /* ---------- Seguimiento: peso teórico y gasto real ---------- */
  const KCAL_PER_KG = 7700;      // energía aproximada de 1 kg de peso corporal
  // Cambio de peso teórico por semana siguiendo la dieta: (kcal de la dieta − gasto) × 7 ÷ 7700.
  function weeklyChangeKg(dietKcal, get) {
    if (!(dietKcal > 0) || !(get > 0)) return null;
    return (dietKcal - get) * 7 / KCAL_PER_KG;
  }
  // Días hasta el peso objetivo a ese ritmo. 0 si ya está; null si el ritmo no lleva hacia el objetivo.
  function daysToGoal(currentKg, goalKg, weeklyKg) {
    if (!(currentKg > 0) || !(goalKg > 0) || weeklyKg == null) return null;
    const diff = goalKg - currentKg;
    if (Math.abs(diff) < 0.05) return 0;
    if (Math.abs(weeklyKg) < 0.005 || Math.sign(diff) !== Math.sign(weeklyKg)) return null;
    return diff / (weeklyKg / 7);
  }
  // Pendiente (por unidad de x) de una recta ajustada a los puntos [{x, y}].
  function slope(points) {
    const n = points.length;
    if (n < 2) return null;
    const mx = points.reduce((a, p) => a + p.x, 0) / n, my = points.reduce((a, p) => a + p.y, 0) / n;
    let num = 0, den = 0;
    for (const p of points) { num += (p.x - mx) * (p.y - my); den += (p.x - mx) ** 2; }
    return den === 0 ? null : num / den;
  }
  // Resumen de cumplimiento. logs: [{ ok }]
  function adherence(logs) {
    const marked = logs.length, ok = logs.filter(l => l.ok).length;
    return { marked, ok, failed: marked - ok, pct: marked ? ok / marked * 100 : 0 };
  }
  // Gasto real estimado a partir de los días cumplidos A RAJATABLA y de cómo ha cambiado el peso:
  //   gasto = kcal medias de los días cumplidos − (kg por día × 7700)
  // Solo vale si casi todo el periodo se cumplió: los días no cumplidos también mueven el peso.
  //   logs: [{ x: día, ok, kcal }]   weights: [{ x: día, kg }]
  function estimateRealTdee({ logs, weights, minStrict = 10, minRatio = 0.7, minSpan = 14, minWeighIns = 6 }) {
    const strict = logs.filter(l => l.ok && l.kcal > 0);
    const base = { ok: false, strict: strict.length, marked: logs.length };
    if (strict.length < minStrict) return { ...base, reason: 'few_strict', need: minStrict };
    const from = Math.min(...logs.map(l => l.x)), to = Math.max(...logs.map(l => l.x));
    const span = to - from + 1;
    if (span < minSpan) return { ...base, reason: 'short', span, need: minSpan };
    const ratio = strict.length / span;
    if (ratio < minRatio) return { ...base, reason: 'low_ratio', span, ratio, need: minRatio };
    const ws = weights.filter(w => w.x >= from && w.x <= to);
    if (ws.length < minWeighIns) return { ...base, reason: 'few_weights', weighIns: ws.length, need: minWeighIns };
    const kgPerDay = slope(ws.map(w => ({ x: w.x, y: w.kg })));
    if (kgPerDay == null) return { ...base, reason: 'few_weights', weighIns: ws.length, need: minWeighIns };
    const avgKcal = strict.reduce((a, l) => a + l.kcal, 0) / strict.length;
    return { ok: true, tdee: avgKcal - kgPerDay * KCAL_PER_KG, avgKcal, kgPerWeek: kgPerDay * 7, strict: strict.length, marked: logs.length, span, ratio };
  }

  /* ---------- Formato (solo para mostrar) ---------- */
  const fmtKcal = v => String(Math.round(v || 0));
  const fmtMacro = v => (Math.round((v || 0) * 10) / 10).toFixed(1).replace('.', ',');
  function fmtGrams(g) {
    if (g >= 1000) return (Math.round(g / 10) / 100).toString().replace('.', ',') + ' kg';
    return Math.round(g) + ' g';
  }

  return {
    ACTIVITY, JOBS, SESSION_MINUTES, LIMITS, GOAL_TYPES, FIELDS,
    ageFromBirth, profileAge, bmr, detailedFactor, activityInfo, activityFactor, tdee, validateProfile, goalTargets,
    zero, saltFromSodium, itemGrams, itemMacros, sumMacros, optionMacros, dayMacros, shoppingList,
    KCAL_PER_KG, weeklyChangeKg, daysToGoal, slope, adherence, estimateRealTdee,
    fmtKcal, fmtMacro, fmtGrams,
  };
});
