import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../hevy-clash.js');

// Entrenos inventados. T: las 18:00 de un día cualquiera; las horas van en minutos desde ahí.
const T = Date.UTC(2026, 9, 5, 18), MIN = 60000;
const set = (kg, reps, o = {}) => ({ type: 'normal', kg, reps, ...o });
const w = (id, from, to, exercises = [{ exId: 'press', notes: '', sets: [set(60, 8)] }], o = {}) => ({ id, title: id, routineId: null, start: T + from * MIN, end: T + to * MIN, notes: '', exercises, ...o });
const ex = (exId, kg, o = {}) => ({ exId, notes: '', sets: [set(kg, 5)], ...o });
const hevy = (from = 5, to = 65, exercises = [ex('sentadilla', 90), ex('press', 62.5)], o = {}) => w('hevy-1', from, to, exercises, { title: 'Pierna', source: 'hevy', hevyLink: 'AbC', ...o });
const signed = x => ({ ...x, hevySig: C.sig(x) });

test('modeOf: si no hay ajuste guardado, manda Hevy', () => {
  assert.deepEqual([undefined, 'raro', 'join', 'mine', 'ask'].map(C.modeOf), ['hevy', 'hevy', 'join', 'mine', 'ask']);
});

test('clashes: el mismo rato es más de la mitad del más corto', () => {
  const s = hevy(5, 65);
  const ids = list => C.clashes(s, list).map(x => x.id);
  assert.deepEqual(ids([w('igual', 5, 65), w('dentro', 20, 40), w('antes', -60, 10), w('después', 60, 120), w('otro día', 1440, 1500)]), ['igual', 'dentro']);
  assert.deepEqual(ids([w('poco', 50, 110)]), [], '15 de 60 minutos: es otro entreno');
  assert.deepEqual(ids([w('mitad', 30, 100)]), ['mitad']);
});

test('clashes: las carreras y lo que graba el reloj no son el mismo entreno', () => {
  const run = w('correr', 5, 65, [{ exId: 'correr', sets: [{ type: 'normal', kg: 0, reps: 0, km: 5, sec: 1800 }] }]);
  const watch = w('reloj', 5, 65, [{ exId: 'fuerza', sets: [{ type: 'normal', kg: 0, reps: 0, sec: 3600 }] }], { source: 'health' });
  assert.deepEqual(C.clashes(hevy(), [run, watch]), []);
});

test('clashes: si se te olvidó «Terminar», no se come los entrenos de más tarde', () => {
  assert.deepEqual(C.clashes(hevy(5, 65), [w('olvidado', 0, 800)]).map(x => x.id), ['olvidado'], 'empezó a la vez: es el mismo');
  assert.deepEqual(C.clashes(hevy(5, 65), [w('de la mañana', -480, 300)]), [], 'empezó ocho horas antes: es otro');
});

test('taker: cada entreno tuyo se da una sola vez', () => {
  const long = w('largo', 0, 130), take = C.taker([long]);
  assert.deepEqual(take({ start: T, end: T + 60 * MIN }), [long]);
  assert.deepEqual(take({ start: T + 65 * MIN, end: T + 125 * MIN }), []);
});

test('own: es tuyo si no lleva huella o si lo has cambiado aquí', () => {
  const h = signed(hevy());
  assert.equal(C.own(h), false);
  assert.equal(C.own({ ...h, routineId: 'r1' }), false, 'ponerle rutina no es cambiarlo');
  assert.equal(C.own({ ...h, notes: 'mía' }), true);
  assert.equal(C.own(w('mío', 0, 60)), true);
});

test('pick: lo de Hevy sin tocar se pone al día siempre; lo tuyo, según el ajuste; lo que dijiste que se queda, se queda', () => {
  const same = signed(hevy()), mine = w('mío', 0, 60);
  assert.deepEqual(C.MODES.map(m => C.pick(m, [same])), ['hevy', 'hevy', 'hevy', 'hevy']);
  assert.deepEqual(C.MODES.map(m => C.pick(m, [mine])), ['hevy', 'join', 'mine', 'ask']);
  assert.deepEqual(C.MODES.map(m => C.pick(m, [{ ...mine, hevyKeep: true }])), ['mine', 'mine', 'mine', 'mine']);
  assert.equal(C.pick(undefined, [mine]), 'hevy');
});

test('settle · nadie coincide: entra tal cual', () => {
  const h = hevy();
  assert.deepEqual(C.settle('hevy', h, []), { save: h, drop: [] });
});

test('settle · manda Hevy: lo sustituye, con el id y la rutina del tuyo, y el tuyo se guarda dentro', () => {
  const mine = w('mío', 0, 60, undefined, { routineId: 'r1', notes: 'Buen día', extra: 'algo de otra versión' }), h = hevy();
  const { save, drop } = C.settle('hevy', h, [mine]);
  assert.deepEqual([save.id, save.routineId, save.title, save.source, save.hevyLink, save.start, save.extra], ['mío', 'r1', 'Pierna', 'hevy', 'AbC', h.start, 'algo de otra versión']);
  assert.deepEqual(save.exercises, h.exercises);
  assert.equal(save.notes, 'Buen día', 'Hevy no traía notas: se quedan las tuyas');
  assert.deepEqual(save.hevyBefore, [mine]);
  assert.equal(C.own(save), false);
  assert.deepEqual(drop, []);
});

test('settle · manda Hevy y coinciden dos: queda uno y se guardan los dos', () => {
  const a = w('a', 0, 40), b = w('b', 40, 70), { save, drop } = C.settle('hevy', hevy(0, 70), [a, b]);
  assert.deepEqual([save.id, drop, save.hevyBefore], ['a', [b], [a, b]]);
});

test('settle · Hevy lo ha cambiado y aquí no lo has tocado: se pone al día sin guardar copia y sin perder el pulso', () => {
  const old = signed(hevy(5, 65, undefined, { notes: 'Bien\nHealth Connect · 122 ppm de media · 390 kcal', hevyId: 'api', hevyAt: 5 }));
  const { save } = C.settle('hevy', hevy(5, 65, [ex('sentadilla', 95)]), [old]);
  assert.equal('hevyBefore' in save, false);
  assert.equal(save.notes, 'Health Connect · 122 ppm de media · 390 kcal', 'la nota de Hevy ya no está; el pulso, sí');
  assert.deepEqual([save.hevyId, save.hevyAt, C.own(save)], ['api', 5, false]);
});

test('settle · nada desaparece sin copia, aunque lo que sobra también viniera de Hevy', () => {
  const old = signed(hevy(5, 65)), twin = signed({ ...hevy(10, 60), id: 'repetido', hevyLink: undefined });
  const { save, drop } = C.settle('hevy', hevy(5, 65, [ex('sentadilla', 95)]), [old, twin]);
  assert.deepEqual([save.id, drop, save.hevyBefore], ['hevy-1', [twin], [twin]]);
});

test('fromHevy: por sus marcas o porque su id es de un entreno de Hevy', () => {
  assert.deepEqual([{ id: 'a', source: 'hevy' }, { id: 'a', hevyLink: 'x' }, { id: 'a', hevyId: 'x' }, { id: 'hevy-1' }, { id: 'a' }, { id: 'a', source: 'health' }].map(C.fromHevy), [true, true, true, true, false, false]);
});

test('settle · si el de antes ya sustituyó a uno tuyo, ese no se pierde', () => {
  const mine = w('mío', 0, 60), first = C.settle('hevy', hevy(), [mine]).save;
  const second = C.settle('hevy', hevy(5, 65, [ex('sentadilla', 95)]), [first]).save;
  assert.deepEqual(second.hevyBefore, [mine]);
  const edited = { ...second, notes: 'cambiado aquí' }, third = C.settle('hevy', hevy(5, 65, [ex('sentadilla', 100)]), [edited]).save;
  assert.deepEqual(third.hevyBefore, [edited]);
  assert.deepEqual(third.hevyBefore[0].hevyBefore, [mine], 'el primero sigue dentro del segundo');
  // Y se vuelve de uno en uno: primero al que cambiaste y, desde él, al primero.
  const [back] = C.restore(third).save;
  assert.deepEqual([back.notes, C.restore(back).save.map(x => x.title)], ['cambiado aquí', ['mío']]);
});

test('settle · el que desaparece se guarda con los que él ya había sustituido', () => {
  const old = w('antiguo', 0, 40), other = { ...C.settle('hevy', hevy(0, 45), [old]).save, id: 'otro' }, mine = w('mío', 0, 60);
  const { save, drop } = C.settle('hevy', hevy(0, 90, [ex('remo', 60)]), [mine, other]);
  assert.deepEqual([save.hevyBefore, drop], [[mine, other], [other]]);
  assert.deepEqual(save.hevyBefore[1].hevyBefore, [old]);
});

test('signer · si lo cambia la app y no tú, sigue contando como antes', () => {
  const h = signed(hevy()), mine = w('mío', 0, 60), joined = C.settle('join', hevy(5, 75, [ex('sentadilla', 90)]), [mine]).save, notes = 'otra';
  const by = x => { const next = C.signer(x)({ ...x, notes }); return [C.own(next), C.pick('hevy', [next])]; };
  assert.deepEqual([by(h), by(joined), by(mine), by({ ...h, title: 'cambiado por ti' })], [[false, 'hevy'], [true, 'join'], [true, 'hevy'], [true, 'hevy']]);
  assert.equal('hevySig' in C.signer(mine)({ ...mine }), false);
});

test('settle · si es igual que el que ya tienes, solo se apunta de dónde vino', () => {
  const h = hevy(), mine = { ...h, id: 'mío', source: undefined, hevyLink: undefined };
  const { save, drop } = C.settle('hevy', h, [mine]);
  assert.deepEqual([save.id, save.hevyLink, 'hevyBefore' in save, C.own(save), drop], ['mío', 'AbC', false, false, []]);
});

test('settle · juntarlos: tus series ganan, se añaden los ejercicios que falten y cuenta como tuyo', () => {
  const mine = w('mío', 0, 60, [ex('press', 70), ex('curl', 15)], { notes: 'Buen día' }), h = signed(hevy(5, 75, undefined, { notes: 'Fuerte' }));
  const { save, drop } = C.settle('join', h, [mine]);
  assert.deepEqual(save.exercises.map(e => [e.exId, e.sets[0].kg]), [['press', 70], ['curl', 15], ['sentadilla', 90]]);
  assert.deepEqual([save.title, save.start, save.end, save.notes, save.id, save.hevyLink], ['mío', T, T + 75 * MIN, 'Buen día\nFuerte', 'mío', 'AbC']);
  assert.deepEqual([C.own(save), save.hevyBefore, drop], [true, [mine], []]);
  // Juntarlo otra vez no cambia nada. Si Hevy cambia el suyo, se vuelve a juntar con lo nuevo, elijas lo que elijas para los demás.
  const again = C.settle('join', h, [save]).save;
  assert.equal(C.sig(again), C.sig(save));
  assert.deepEqual(again.hevyBefore, [mine]);
  assert.deepEqual([C.MODES.map(m => C.pick(m, [save])), C.undecided([save])], [['join', 'join', 'join', 'join'], false]);
  const later = C.settle('join', hevy(5, 75, [ex('sentadilla', 100)]), [{ ...save, routineId: 'r1' }]).save;
  assert.deepEqual([later.exercises.map(e => [e.exId, e.sets[0].kg]), later.hevyBefore, later.routineId], [[['press', 70], ['curl', 15], ['sentadilla', 100]], [mine], 'r1']);
  assert.deepEqual(C.settle('hevy', h, [save]).save.hevyBefore, [mine], 'si al final eliges el de Hevy, se guarda el tuyo de verdad');
  // Si el que se ve tenía otro id, se queda con el suyo aunque lo de Hevy ya no añada nada.
  const seen = { ...save, id: 'visto' }, less = C.settle('join', hevy(5, 20, [ex('press', 70)], { title: 'mío', notes: '' }), [seen]);
  assert.deepEqual([less.save.id, C.sig(less.save), less.drop], ['visto', C.sig(mine), []]);
  // Si lo has cambiado después de juntarlo, ya es tuyo sin más.
  const edited = { ...save, notes: 'cambiado' };
  assert.deepEqual([C.pick('hevy', [edited]), C.settle('hevy', h, [edited]).save.hevyBefore[0].notes], ['hevy', 'cambiado']);
});

test('settle · juntarlos con la duración aproximada: vale la tuya; y no quedan superseries de un solo ejercicio', () => {
  const mine = w('mío', 0, 50, [ex('press', 70)]);
  const h = hevy(5, 65, [ex('press', 60, { sup: 'x' }), ex('remo', 50, { sup: 'x' }), ex('a', 1, { sup: 'y' }), ex('b', 1, { sup: 'y' })], { hevyEst: true });
  const { save } = C.settle('join', h, [mine]);
  assert.equal(save.end, T + 50 * MIN);
  assert.equal('hevyEst' in save, false);
  assert.deepEqual(save.exercises.map(e => e.sup), [undefined, undefined, 'y', 'y']);
});

test('settle · juntarlos: lo que se cambie después no toca la copia del tuyo', () => {
  const mine = w('mío', 0, 60, [ex('press', 70)]), { save } = C.settle('join', hevy(), [mine]);
  save.exercises[0].sets[0].kg = 1;
  save.exercises[0].sets.push(set(2, 2));
  assert.deepEqual(save.hevyBefore[0].exercises[0].sets, [set(70, 5)]);
});

test('settle · juntar con uno tuyo que ya lo tenía todo: sigue siendo tuyo y no se pierde al juntarlo otra vez', () => {
  const old = w('antiguo', 0, 40), mine = { ...w('mío', 0, 90, [ex('press', 70), ex('sentadilla', 90)], { notes: 'mis notas' }), hevyBefore: [old] };
  const { save } = C.settle('join', hevy(0, 60, [ex('sentadilla', 90)], { notes: '' }), [mine]);
  assert.deepEqual([C.sig(save) === C.sig(mine), C.own(save), C.untouched(save), save.hevyBefore, save.hevyLink], [true, true, false, [old], 'AbC']);
  const later = C.settle('join', hevy(0, 60, [ex('remo', 50)], { notes: '' }), [save]).save;
  assert.deepEqual([later.exercises.map(e => e.exId), later.notes], [['press', 'sentadilla', 'remo'], 'mis notas']);
  assert.deepEqual(later.hevyBefore[0].hevyBefore, [old]);
});

test('settle · se queda el tuyo: solo se enlaza con el de Hevy', () => {
  const mine = w('mío', 0, 60), { save, drop } = C.settle('mine', hevy(), [mine]);
  assert.deepEqual(save, { ...mine, hevyLink: 'AbC' });
  assert.deepEqual(drop, []);
});

test('restore: vuelve lo tuyo y Hevy ya no lo cambia solo', () => {
  const a = w('a', 0, 40), b = w('b', 40, 70), { save } = C.settle('hevy', hevy(0, 70), [a, b]), back = C.restore(save);
  assert.deepEqual(back, { save: [{ ...a, hevyLink: 'AbC', hevyKeep: true }, { ...b, hevyKeep: true }], drop: [] });
  assert.equal(C.pick('hevy', back.save), 'mine');
  // Si luego eliges tú el de Hevy, la marca se quita.
  assert.equal('hevyKeep' in C.settle('hevy', hevy(0, 70), back.save).save, false);
  // El que tenía el id venía de Hevy y el tuyo era otro: el de Hevy desaparece al volver.
  const mixed = C.settle('hevy', hevy(0, 70), [signed(hevy(0, 60)), b]).save;
  assert.deepEqual(C.restore(mixed).drop, [mixed]);
});

test('sameSets: mismas series aunque cambien el orden, el nombre o los decimales', () => {
  const a = { exercises: [ex('a', 22.68), ex('b', 40)] };
  assert.equal(C.sameSets(a, { exercises: [ex('x', 40), ex('y', 22.6796)] }), true);
  assert.equal(C.sameSets(a, { exercises: [ex('a', 22.68)] }), false);
});

test('settle · se pone al día uno de Hevy que ya sustituyó a uno tuyo y aparece otro: se guardan los dos', () => {
  const a = w('a', 0, 40), b = w('b', 35, 80), first = C.settle('hevy', hevy(0, 70), [a]).save;
  const { save, drop } = C.settle('hevy', hevy(0, 80, [ex('sentadilla', 95)]), [first, b]);
  assert.deepEqual([save.hevyBefore, drop], [[a, b], [b]]);
});

test('settle · juntarlos: la versión vieja de Hevy no tapa a la nueva', () => {
  const old = signed(hevy(5, 65)), mine = w('mío', 5, 65, [ex('press', 70)]);
  const { save, drop } = C.settle('join', hevy(5, 75, [ex('sentadilla', 95), ex('press', 62.5)]), [old, mine]);
  assert.deepEqual(save.exercises.map(e => [e.exId, e.sets[0].kg]), [['press', 70], ['sentadilla', 95]]);
  assert.deepEqual([save.title, save.end, save.hevyBefore, drop], ['mío', T + 75 * MIN, [mine], [mine]]);
});

test('settle · terminas uno aquí y el de Hevy ya había entrado: nada se pierde', () => {
  const older = w('otro', 0, 30), inside = C.settle('hevy', hevy(), [older]).save, mine = w('mío', 3, 62);
  assert.deepEqual(C.settle('hevy', inside, [mine]).save.hevyBefore, [older, mine]);
  assert.deepEqual(C.settle('mine', inside, [mine]).save, { ...mine, hevyLink: 'AbC', hevyBefore: [older] });
  // Ni aunque el tuyo ya tenga todo lo del de Hevy.
  const full = { ...inside, id: 'completo', hevySig: undefined, hevyLink: undefined, hevyBefore: undefined };
  assert.deepEqual(['hevy', 'join'].map(m => C.settle(m, inside, [full]).save.hevyBefore), [[older], [older]]);
});

test('undecided: solo hay que elegir si coincide con uno tuyo del que no has dicho nada', () => {
  const mine = w('mío', 0, 60);
  assert.deepEqual([[], [signed(hevy())], [mine], [signed(hevy()), mine], [{ ...mine, hevyKeep: true }]].map(C.undecided), [false, false, true, true, false]);
});

test('moveExercise: al unir dos ejercicios, también cambia en los que se guardan dentro', () => {
  const { save } = C.settle('hevy', hevy(), [w('mío', 0, 60, [ex('viejo', 60), ex('curl', 10)])]);
  assert.equal(C.moveExercise(save, 'viejo', 'nuevo'), true);
  assert.deepEqual(save.hevyBefore[0].exercises.map(e => e.exId), ['nuevo', 'curl']);
  assert.equal(C.moveExercise(save, 'viejo', 'nuevo'), false);
  assert.equal(C.moveExercise(w('sin nada dentro', 0, 60), 'press', 'nuevo'), false);
  const deep = { exercises: [], hevyBefore: [{ exercises: [], hevyBefore: [w('del fondo', 0, 60, [ex('viejo', 60)])] }] };
  assert.deepEqual([C.moveExercise(deep, 'viejo', 'nuevo'), deep.hevyBefore[0].hevyBefore[0].exercises[0].exId], [true, 'nuevo']);
});
