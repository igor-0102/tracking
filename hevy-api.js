/* Tracking · v3.14.0 · Hevy por su API oficial (hace falta Hevy Pro): qué entrenos faltan, cuáles han cambiado y qué ejercicio
   tuyo es cada uno. Lógica pura con tests; las llamadas y la pantalla, en hevy-link-ui.js. Solo se lee, nunca se escribe en Hevy.
   Un entreno traído (o ya importado por CSV) guarda en su registro:
     hevyId, hevyAt (última edición en Hevy) y hevySig (cómo quedó aquí). Si coincide con uno tuyo, se decide en hevy-clash.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./exercise-bank-match.js'), require('./hevy-clash.js'));
  else root.HevyApi = factory(root.ExerciseBankMatch, root.HevyClash);
})(typeof self !== 'undefined' ? self : globalThis, function (Match, Clash) {
  'use strict';

  const BASE = 'https://api.hevyapp.com/v1', PAGE = 10, OVERLAP_MS = 60 * 60 * 1000, SIMILAR = 0.9;
  const TYPES = ['normal', 'warmup', 'dropset', 'failure'];
  const url = {
    user: () => `${BASE}/user/info`,
    workouts: page => `${BASE}/workouts?page=${page}&pageSize=${PAGE}`,
    events: (page, since) => `${BASE}/workouts/events?page=${page}&pageSize=${PAGE}&since=${encodeURIComponent(new Date(since).toISOString())}`,
  };
  // Clave pegada por el usuario: sin espacios ni saltos de línea. '' si no parece una clave.
  const cleanKey = v => { const k = String(v || '').replace(/\s+/g, ''); return /^[\w.-]{16,200}$/.test(k) ? k : ''; };

  const plain = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const num = v => (Number.isFinite(Number(v)) && v != null ? Number(v) : 0);
  const minute = ms => Math.round(ms / 60000);
  const round2 = v => Math.round(v * 100) / 100;

  function toSet(s) {
    const type = TYPES.includes(s.type) ? s.type : s.type === 'drop_set' || s.type === 'drop' ? 'dropset' : 'normal';
    const out = { type, kg: round2(num(s.weight_kg)), reps: Math.round(num(s.reps)) };
    if (num(s.distance_meters) > 0) out.km = Math.round(num(s.distance_meters)) / 1000;
    if (num(s.duration_seconds) > 0) out.sec = Math.round(num(s.duration_seconds));
    return out;
  }
  const byIndex = list => [...(Array.isArray(list) ? list : [])].sort((a, b) => num(a.index) - num(b.index));

  /* Entreno de la API → sesión sencilla, o null si no se entiende. */
  function toSession(w) {
    const start = Date.parse(w && w.start_time), end = Date.parse(w && w.end_time);
    if (!w || !w.id || !Number.isFinite(start)) return null;
    const exercises = byIndex(w.exercises).map(e => ({ tid: String(e.exercise_template_id || e.title || ''), name: String(e.title || 'Ejercicio').trim(), notes: String(e.notes || ''),
      sup: e.superset_id ?? e.supersets_id ?? null, sets: byIndex(e.sets).map(toSet) })).filter(e => e.sets.length);
    return { hid: String(w.id), title: String(w.title || 'Entreno').trim() || 'Entreno', start, end: Number.isFinite(end) && end >= start ? end : start + 3600000,
      notes: String(w.description || ''), at: Date.parse(w.updated_at) || 0, created: Date.parse(w.created_at) || 0, exercises };
  }

  // ¿Empieza en ese minuto? Los de Health Connect solo cuentan si tú les has puesto series a mano.
  const sameStart = (w, start) => (w.source !== 'health' || Clash.hasSeries(w)) && Math.abs(minute(w.start) - minute(start)) <= 1;
  /* El entreno de aquí que es este de Hevy: por su id o, si vino del CSV, porque empieza en el mismo minuto. */
  const localOf = (s, workouts) => workouts.find(w => w.hevyId === s.hid) || workouts.find(w => !w.hevyId && sameStart(w, s.start)) || null;
  /* Entreno «de relleno» que trajo Health Connect del mismo rato (solo tiempo y pulso): el de Hevy lo sustituye. */
  const isStub = w => w.source === 'health' && w.end > w.start && (w.exercises || []).length === 1 && !w.exercises[0].sets.some(x => x.kg || x.reps || x.km);
  const stubOf = (s, workouts) => workouts.find(w => isStub(w) && Math.min(w.end, s.end) - Math.max(w.start, s.start) > 0.5 * Math.min(w.end - w.start, s.end - s.start)) || null;

  /* Qué hacer con lo que manda Hevy. since y seen: cuándo fue la última lectura y qué trajo (nada en la primera carga).
     → { add: [{ s, stub }], link: [{ s, w }] (ya lo tenías igual), change: [{ s, w }] (Hevy lo ha cambiado y tú no),
         clash: [{ s, stub, mine }] (coincide con tuyos: manda el ajuste), gone: n } */
  function plan(sessions, workouts, { since = 0, seen = [] } = {}) {
    const out = { add: [], link: [], change: [], clash: [], gone: 0 }, known = new Set(sessions.map(s => localOf(s, workouts)));
    const take = Clash.taker(workouts.filter(w => !w.hevyId && !known.has(w)));
    for (const s of sessions) {
      const w = localOf(s, workouts);
      if (!w) {
        // Ya existía en la lectura anterior y aquí no está: lo borraste tú, no vuelve.
        if (seen.includes(s.hid) || (since && s.created && s.created < since - OVERLAP_MS)) { out.gone++; continue; }
        const mine = take(s), stub = stubOf(s, workouts);
        if (mine.length) out.clash.push({ s, stub, mine }); else out.add.push({ s, stub });
      } else if (!w.hevyId && Clash.sameSets(w, s)) out.link.push({ s, w });
      else if (!w.hevyId || s.at > (w.hevyAt || 0)) { if (Clash.own(w)) out.clash.push({ s, stub: null, mine: [w, ...take(s)] }); else out.change.push({ s, w }); }
    }
    return out;
  }

  /* ---------- Ejercicios ---------- */
  const setKey = sets => sets.map(x => `${x.kg || 0}x${x.reps || 0}${x.km ? 'k' + x.km : ''}`).join(' ');
  /* Aprende qué ejercicio tuyo es cada uno de Hevy con los entrenos que están en los dos sitios (mismas series). → { tid: exId } */
  function learn(links) {
    const votes = new Map();
    for (const { s, w } of links) for (const e of s.exercises) {
      const same = (w.exercises || []).filter(x => setKey(x.sets || []) === setKey(e.sets));
      if (same.length !== 1 || s.exercises.filter(x => setKey(x.sets) === setKey(e.sets)).length !== 1) continue;
      const v = votes.get(e.tid) || new Map();
      votes.set(e.tid, v.set(same[0].exId, (v.get(same[0].exId) || 0) + 1));
    }
    const out = {};
    for (const [tid, v] of votes) {
      const [[id, n]] = [...v].sort((a, b) => b[1] - a[1]), total = [...v.values()].reduce((a, b) => a + b, 0);
      if (n / total >= 0.6) out[tid] = id;
    }
    return out;
  }
  /* Ejercicios de esas sesiones → [{ tid, name, n, exId, how }]. how: 'known' (seguro), 'similar' (se parece: se pregunta) o 'new'. */
  function matchExercises(sessions, map, exercises) {
    const ids = new Set(exercises.map(e => e.id)), byName = new Map(exercises.map(e => [plain(e.name), e.id])), list = new Map();
    for (const s of sessions) for (const e of s.exercises) { const x = list.get(e.tid) || { tid: e.tid, name: e.name, n: 0 }; x.n++; list.set(e.tid, x); }
    const prepared = Match.prepare(exercises.map(e => ({ id: e.id, name: e.name })));
    return [...list.values()].map(x => {
      const known = map[x.tid] && ids.has(map[x.tid]) ? map[x.tid] : byName.get(plain(x.name));
      if (known) return { ...x, exId: known, how: 'known' };
      const like = Match.best(x.name, prepared, SIMILAR);
      return like ? { ...x, exId: like, how: 'similar' } : { ...x, exId: null, how: 'new' };
    }).sort((a, b) => b.n - a.n);
  }

  /* Sesión → entreno listo para guardar. idOf(ejercicio) → id del ejercicio de aquí. Si ya había uno, lo encaja HevyClash.settle. */
  function toWorkout(s, idOf) {
    const exercises = [];
    for (const e of s.exercises) {
      const exId = idOf(e), prev = exercises.find(x => x.exId === exId);
      if (prev) prev.sets.push(...e.sets.map(x => ({ ...x })));
      else exercises.push({ exId, notes: e.notes, ...(e.sup != null && e.sup !== '' ? { sup: `hv${s.hid}-${e.sup}` } : {}), sets: e.sets.map(x => ({ ...x })) });
    }
    const w = { id: `hevy-${s.hid}`, routineId: null, source: 'hevy', title: s.title, start: s.start, end: s.end, notes: s.notes, exercises };
    return { ...w, hevyId: s.hid, hevyAt: s.at, hevySig: Clash.sig(w) };
  }
  /* Enlaza con Hevy uno que ya tenías igual. Si el título o las notas son tuyos, no se da por «tal como vino». */
  function linked(s, w) {
    const equal = w.title === s.title && (w.notes || '').trim() === (s.notes || '').trim();
    return { ...w, hevyId: s.hid, hevyAt: s.at, ...(equal ? { hevySig: Clash.sig(w) } : {}) };
  }

  /* Página de «events» → { sessions, deleted: [ids] }. De la más nueva a la más vieja: manda la primera de cada entreno. */
  function readEvents(events) {
    const seen = new Set(), sessions = [], deleted = [];
    for (const e of events || []) {
      const id = String((e.type === 'deleted' ? e.id : (e.workout || {}).id) || '');
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (e.type === 'deleted') deleted.push(id);
      else { const s = toSession(e.workout); if (s) sessions.push(s); }
    }
    return { sessions, deleted };
  }

  /* Respuesta → mensaje para el usuario, o '' si fue bien. */
  function problem(status) {
    if (status >= 200 && status < 300) return '';
    if (status === 401 || status === 403) return 'Hevy no acepta la clave. Comprueba que está bien copiada y que tu cuenta es Hevy Pro.';
    if (status === 429) return 'Hevy pide ir más despacio. Prueba otra vez en unos minutos.';
    return `Hevy no responde bien ahora (error ${status}). Prueba más tarde.`;
  }

  return { url, PAGE, OVERLAP_MS, cleanKey, toSession, sameStart, localOf, isStub, stubOf, plan, learn, matchExercises, toWorkout, linked, readEvents, problem };
});
