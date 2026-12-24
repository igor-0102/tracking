/* Tracking · v3.18.0 · Entrenos repetidos: qué hacer cuando uno de Hevy coincide en hora con otro que ya tienes.
   Lógica pura con tests; la pantalla, en hevy-clash-ui.js. La usan las tres entradas: pegar el texto (hevy-text.js), archivo CSV
   (gym-hevy.js) y clave de Hevy Pro (hevy-api.js).
   Quién manda (S.hevy.clash): 'hevy' (de serie), el de Hevy sustituye al tuyo · 'join', uno con los ejercicios de los dos ·
   'mine', se queda el tuyo · 'ask', se pregunta cada vez.
   Marcas que puede llevar un entreno guardado:
     hevySig     cómo llegó de Hevy: si ya no coincide es que lo has cambiado aquí, y entonces cuenta como tuyo. Con un «+»
                 delante, cómo quedó al juntarlo con el tuyo
     hevyBefore  [los tuyos a los que sustituyó, cada uno con los suyos], para poder volver a ellos desde su página
     hevyKeep    true: dijiste que te quedas con el tuyo, y Hevy ya no lo cambia solo */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HevyClash = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const MODES = ['hevy', 'join', 'mine', 'ask'], HOUR = 3600000, LONG = 4 * HOUR;
  const modeOf = v => (MODES.includes(v) ? v : 'hevy');

  /* Resumen de un entreno guardado: para saber si lo has cambiado aquí desde que llegó. */
  function sig(w) {
    const text = JSON.stringify([w.title, w.start, w.end, w.notes || '', (w.exercises || []).map(e => [e.exId, e.notes || '', (e.sets || []).map(s => [s.type, s.kg || 0, s.reps || 0, s.km || 0, s.sec || 0])])]);
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  /* ¿Es tuyo? Si no vino de Hevy o lo has cambiado aquí. Los que llegaron antes de la 3.18.0 no llevan huella: cuentan como tuyos. */
  const own = w => !w.hevySig || w.hevySig !== sig(w);
  /* ¿Se juntó con el de Hevy y sigue igual? Entonces vale por los que lo formaron: se vuelve a juntar con lo nuevo de Hevy. */
  const joinedSig = w => `+${sig(w)}`, joined = w => !!w.hevyBefore && w.hevySig === joinedSig(w);
  // ¿Está tal como lo dejó la app al traerlo o al juntarlo?
  const untouched = w => !own(w) || joined(w);
  /* Lo va a cambiar la app y no tú (la duración real, unir dos ejercicios): signer(w)(cambiado) → sigue contando como antes. */
  function signer(w) {
    const make = !own(w) ? sig : joined(w) ? joinedSig : null;
    return next => { if (make) next.hevySig = make(next); return next; };
  }
  // ¿Vino de Hevy, por cualquiera de los tres caminos?
  const fromHevy = w => w.source === 'hevy' || !!w.hevyLink || !!w.hevyId || String(w.id).startsWith('hevy-');

  /* ---------- ¿Es el mismo? ---------- */
  // Mismas series, sin mirar el orden, el nombre del ejercicio ni el tipo de serie (el texto de Hevy no siempre lo dice).
  const round = (v, n) => Math.round((v || 0) * n) / n;
  const setKeys = w => (w.exercises || []).flatMap(e => e.sets.map(x => [round(x.kg, 100), x.reps || 0, round(x.km, 1000), x.sec || 0].join('x'))).sort().join(' ');
  const sameSets = (a, b) => setKeys(a) === setKeys(b);

  const hasSeries = w => (w.exercises || []).some(e => e.sets.some(x => x.kg || x.reps));
  // De más de 4 h: se olvidó «Terminar». Cuenta como de 2 h, para que no coincida con otro de esa misma tarde.
  const endOf = w => (w.end - w.start > LONG ? w.start + 2 * HOUR : w.end);
  const shared = (a, b) => Math.min(endOf(a), endOf(b)) - Math.max(a.start, b.start);
  const sameTime = (a, b) => shared(a, b) > 0.5 * Math.min(endOf(a) - a.start, endOf(b) - b.start);
  /* Los de aquí que son del mismo rato que s ({ start, end }), del que más coincide al que menos. Lo que no tiene kilos ni
     repeticiones (carreras, lo que graba el reloj) no cuenta: no es el mismo entreno. */
  const clashes = (s, workouts) => workouts.filter(w => sameTime(w, s) && hasSeries(w)).sort((a, b) => shared(b, s) - shared(a, s));
  /* Igual, para varios entrenos seguidos: cada uno de los tuyos se da una sola vez (si no, el segundo borraría al primero). */
  function taker(workouts) {
    const used = new Set();
    return s => { const mine = clashes(s, workouts.filter(w => !used.has(w))); mine.forEach(w => used.add(w)); return mine; };
  }

  /* ---------- Quién se queda ---------- */
  // El primero es el que más se parece al de Hevy (o el que ya estaba enlazado): si se juntaron, siguen juntos.
  const together = ([first]) => !!first && joined(first);
  /* Lo que llegó de Hevy y no has tocado se pone al día siempre; lo que dijiste que se queda, se queda; lo demás, según el ajuste. */
  const pick = (mode, mine) => (mine.some(w => w.hevyKeep) ? 'mine' : together(mine) ? 'join' : mine.some(own) ? modeOf(mode) : 'hevy');
  // ¿Hay algo que elegir? Coincide con uno tuyo del que aún no se ha decidido nada.
  const undecided = mine => mine.some(own) && !mine.some(w => w.hevyKeep) && !together(mine);

  const marksOf = w => Object.fromEntries(['hevyLink', 'hevyId', 'hevyAt'].filter(k => w[k] != null).map(k => [k, w[k]]));
  const PULSE = /^Health Connect · .*ppm/;
  // Las notas de Hevy (si no trae, las que tú pusiste) y el pulso que apuntó Health Connect.
  function notesOf(h, mine) {
    const text = h.notes || mine.filter(own).map(w => w.notes).filter(Boolean).join('\n');
    const pulse = mine.flatMap(w => String(w.notes || '').split('\n')).filter(line => PULSE.test(line) && !text.includes(line));
    return [text, ...new Set(pulse)].filter(Boolean).join('\n');
  }
  // Una superserie de un solo ejercicio no es una superserie.
  const regroup = list => list.map(e => {
    if (!e.sup || list.filter(x => x.sup === e.sup).length > 1) return e;
    const { sup, ...alone } = e;
    return alone;
  });
  const addNote = (text, note) => (!note || text.includes(note) ? text : [text, note].filter(Boolean).join('\n'));
  /* Uno con los ejercicios de los dos. Si un ejercicio está en los dos, se quedan tus series; la duración real gana a la aproximada.
     El que ya vino de Hevy y no has tocado no se junta: h es ese mismo, más nuevo. */
  function join(h, mine) {
    const yours = mine.filter(own), all = [...yours, h], exercises = [], { hevyEst, hevySig, ...rest } = h;
    for (const e of all.flatMap(w => w.exercises || [])) if (!exercises.some(x => x.exId === e.exId)) exercises.push({ ...e, sets: e.sets.map(x => ({ ...x })) });
    return { ...rest, title: all[0].title, start: Math.min(...all.map(w => w.start)), end: Math.max(...(hevyEst && yours.length ? yours : all).map(endOf)),
      notes: all.map(w => (w.notes || '').trim()).reduce(addNote, ''), exercises: regroup(exercises) };
  }

  // Lo que ya llevaban dentro los dos: el de Hevy también puede haber sustituido a otro antes (si terminas uno aquí después).
  const insideOf = (w, h) => { const all = [...(w.hevyBefore || []), ...(h.hevyBefore || [])]; return all.length ? { hevyBefore: all } : {}; };
  /* mode: 'hevy', 'join' o 'mine'. h: el de Hevy, listo para guardar. list: los de aquí que coinciden (el primero da el id y la rutina).
     → { save: lo que hay que guardar, drop: [los que desaparecen] } */
  function settle(mode, h, list) {
    if (!list.length) return { save: h, drop: [] };
    if (mode === 'mine') return { save: { ...list[0], ...marksOf(h), ...insideOf(list[0], h) }, drop: [] };
    const [top, ...drop] = list, mine = [...(together(list) ? top.hevyBefore : [top]), ...drop], [first] = mine;
    const { hevySig, hevyBefore, hevyEst, hevyWait, hevyKeep, ...kept } = first;
    // Se guardan los tuyos y todo el que desaparezca, cada uno con los que él ya sustituyó. El primero, si llegó de Hevy y no lo
    // has tocado, solo se pone al día: sigue guardando los suyos.
    const gone = mine.filter((w, i) => i || own(w)), before = [...(own(first) ? [] : hevyBefore || []), ...(h.hevyBefore || []), ...gone];
    const fixed = { id: top.id, routineId: top.routineId || h.routineId || null };
    const save = { ...kept, ...marksOf(top), ...(mode === 'join' ? join(h, mine) : { ...h, notes: notesOf(h, mine) }), ...fixed };
    // Ya era igual: solo se enlaza. Si es porque el tuyo ya lo tenía todo, sigue siendo tuyo (no lleva dentro con qué volver a juntarlo).
    if (mine.length === 1 && sig(save) === sig(first)) return { save: { ...first, ...marksOf(h), ...(mode === 'join' ? {} : { hevySig: sig(save) }), ...fixed, ...insideOf(first, h) }, drop };
    return { save: { ...save, hevySig: mode === 'join' ? joinedSig(save) : sig(save), ...(before.length ? { hevyBefore: before } : {}) }, drop };
  }
  /* Al unir dos ejercicios tuyos, también en los que se guardan dentro. → true si ha cambiado algo. */
  function moveExercise(w, from, to) {
    let moved = false;
    for (const b of w.hevyBefore || []) {
      const list = (b.exercises || []).filter(e => e.exId === from);
      list.forEach(e => { e.exId = to; });
      moved = moveExercise(b, from, to) || list.length > 0 || moved;
    }
    return moved;
  }
  /* Volver a los tuyos → { save, drop }. Quedan enlazados con el de Hevy y marcados para que ya no los cambie solo. */
  function restore(w) {
    const save = (w.hevyBefore || []).map((b, i) => ({ ...b, ...(i ? {} : marksOf(w)), hevyKeep: true }));
    return { save, drop: save.some(b => b.id === w.id) ? [] : [w] };
  }

  return { MODES, modeOf, sig, own, untouched, signer, fromHevy, sameSets, hasSeries, clashes, taker, pick, undecided, settle, restore, moveExercise };
});
