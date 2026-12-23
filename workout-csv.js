/* Tracking · v3.14.0 · leer entrenos exportados en CSV desde Strong y FitNotes (el de Hevy, en gym-hevy.js). Lógica pura con tests.
   Devuelve lo mismo que el lector de Hevy: { list: [{ id, title, start, end, notes, ex: Map(nombre → { name, notes, sup, sets }) }], nameCount, bad }.
   Los nombres de las columnas cambian según la versión de cada app: se buscan sin mayúsculas y con la unidad entre paréntesis o en su columna. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WorkoutCsv = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const LB = 0.45359237, HOUR = 3600e3;

  /* Texto CSV → filas. sep: ',' o ';' (si no se dice, el que más sale en la primera línea). */
  function parse(text, sep = separator(text)) {
    const rows = [], src = String(text || '').replace(/^\ufeff/, '');
    let row = [], f = '', q = false;
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (q) {
        if (c === '"') { if (src[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === sep) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && src[i + 1] === '\n') i++;
        row.push(f); f = '';
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      } else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  const firstLine = text => String(text || '').replace(/^\ufeff/, '').trimStart().split(/\r?\n/, 1)[0];
  function separator(text) { const h = firstLine(text); return (h.match(/;/g) || []).length > (h.match(/,/g) || []).length ? ';' : ','; }

  // «Weight (kg)» → { name: 'weight', unit: 'kg' }
  const header = h => { const m = String(h).trim().toLowerCase().match(/^(.*?)\s*(?:\(([^)]*)\))?$/); return { name: m[1].trim(), unit: (m[2] || '').trim() }; };
  function columns(row) {
    const heads = row.map(header), at = (...names) => heads.findIndex(h => names.includes(h.name));
    return { heads, date: at('date'), title: at('workout name'), dur: at('duration', 'workout duration'), ex: at('exercise name', 'exercise'), order: at('set order'), cat: at('category'),
      weight: at('weight'), weightUnit: at('weight unit'), reps: at('reps'), dist: at('distance'), distUnit: at('distance unit'), sec: at('seconds', 'time'), notes: at('notes', 'comment'), wnotes: at('workout notes') };
  }
  /* 'strong', 'fitnotes' o null según la primera línea. */
  function detect(text) {
    const C = columns(parse(firstLine(text), separator(text))[0] || []);
    if (C.date < 0 || C.ex < 0 || C.reps < 0) return null;
    if (C.title >= 0 && C.order >= 0) return 'strong';
    return C.cat >= 0 ? 'fitnotes' : null;
  }

  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const isLb = u => /^(lb|lbs|pound)/i.test(u || '');
  const unitOf = (r, C) => (C.weightUnit >= 0 && r[C.weightUnit] ? r[C.weightUnit].trim() : C.weight >= 0 ? C.heads[C.weight].unit : '');
  /* ¿Hay pesos sin decir si son kg o lb? Entonces hay que preguntarlo. */
  function needsUnit(text) {
    const [head, ...rows] = parse(text), C = columns(head || []);
    return rows.some(r => num(r[C.weight]) > 0 && !unitOf(r, C));
  }

  function dateOf(v, hour = 0) {
    const m = String(v || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    return m ? new Date(+m[1], m[2] - 1, +m[3], m[4] ? +m[4] : hour, m[5] ? +m[5] : 0, m[6] ? +m[6] : 0).getTime() : NaN;
  }
  // «1h 5m», «45m», «50s», «3600» o «1:05:00» → segundos.
  function seconds(v) {
    const s = String(v ?? '').trim();
    if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(':').reduce((t, x) => t * 60 + Number(x), 0);
    if (/^\d+([.,]\d+)?$/.test(s)) return Math.round(num(s));
    return [...s.matchAll(/(\d+)\s*([hms])/gi)].reduce((t, [, n, u]) => t + n * { h: 3600, m: 60, s: 1 }[u.toLowerCase()], 0);
  }
  function kmOf(r, C, lb) {
    const d = C.dist >= 0 ? num(r[C.dist]) : 0, u = ((C.distUnit >= 0 && r[C.distUnit]) || (C.dist >= 0 ? C.heads[C.dist].unit : '') || (lb ? 'mi' : 'km')).trim().toLowerCase();
    const km = d * (/^mi/.test(u) ? 1.609344 : /^(m|met)/.test(u) ? 0.001 : /^(ft|feet)/.test(u) ? 0.0003048 : /^(yd|yard)/.test(u) ? 0.0009144 : 1);
    return Math.round(km * 1000) / 1000;
  }
  const TYPE = { w: 'warmup', d: 'dropset', f: 'failure' };
  function setOf(r, C, unit, i) {
    const lb = isLb(unitOf(r, C) || unit), kg = Math.max(0, num(r[C.weight])) * (lb ? LB : 1), order = C.order >= 0 ? String(r[C.order] || '').trim().toLowerCase() : '';
    const set = { i, type: TYPE[order[0]] || 'normal', kg: Math.round(kg * 100) / 100, reps: Math.round(num(r[C.reps])) }, km = kmOf(r, C, lb), sec = C.sec >= 0 ? seconds(r[C.sec]) : 0;
    if (km > 0) set.km = km;
    if (sec > 0) set.sec = sec;
    return set;
  }

  const MUSCLES = { abs: 'Core', back: 'Espalda', biceps: 'Bíceps', cardio: 'Cardio', chest: 'Pecho', legs: 'Piernas', shoulders: 'Hombros', triceps: 'Tríceps' };
  const category = c => MUSCLES[String(c || '').trim().toLowerCase()] || String(c || '').trim();
  // FitNotes no tiene nombre de entreno: «Pecho y Tríceps», por los grupos del día.
  const dayTitle = cats => { const c = [...cats].filter(Boolean); return c.length > 2 ? `${c.slice(0, 2).join(', ')} y más` : c.join(' y ') || 'Entreno'; };

  function sessionOf(app, r, C, sessions) {
    const fit = app === 'fitnotes', start = dateOf(r[C.date], 12);
    if (!Number.isFinite(start)) return null;
    const title = fit ? '' : (r[C.title] || '').trim() || 'Entreno', key = fit ? String(start) : `${title}|${start}`;
    if (!sessions.has(key)) {
      const dur = C.dur >= 0 ? seconds(r[C.dur]) * 1000 : 0;
      sessions.set(key, { id: `${app}-${start.toString(36)}${fit ? '' : '-' + hash(title)}`, title, start, end: start + (dur || HOUR), notes: C.wnotes >= 0 ? (r[C.wnotes] || '').trim() : '', cats: new Set(), ex: new Map() });
    }
    return sessions.get(key);
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

  /* CSV de Strong o FitNotes → sesiones. unit: 'kg' o 'lb' para los pesos que no lo dicen. */
  function read(text, { unit = 'kg' } = {}) {
    const app = detect(text), [head, ...rows] = parse(text), C = columns(head || []), sessions = new Map(), nameCount = new Map();
    let bad = 0;
    for (const r of rows) {
      if (C.order >= 0 && !/^(\d+|[wdf])/i.test(String(r[C.order] || '').trim())) continue;    // descansos y notas de Strong
      const name = (r[C.ex] || '').trim(), s = name ? sessionOf(app, r, C, sessions) : null;
      if (!s) { bad++; continue; }
      if (C.cat >= 0) s.cats.add(category(r[C.cat]));
      if (!s.ex.has(name)) s.ex.set(name, { name, notes: '', sup: '', sets: [] });
      const e = s.ex.get(name), note = C.notes >= 0 ? (r[C.notes] || '').trim() : '';
      if (note && !e.notes.includes(note)) e.notes = [e.notes, note].filter(Boolean).join(' · ');
      e.sets.push(setOf(r, C, unit, e.sets.length));
      nameCount.set(name, (nameCount.get(name) || 0) + 1);
    }
    const list = [...sessions.values()].map(({ cats, ...s }) => ({ ...s, title: s.title || dayTitle(cats) }));
    return { list, nameCount, bad };
  }

  return { parse, detect, needsUnit, seconds, read };
});
