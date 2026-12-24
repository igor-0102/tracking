import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), H = require('../hevy-api.js'), Clash = require('../hevy-clash.js');

// Datos inventados con la forma de la API de Hevy.
const set = (index, kg, reps, o = {}) => ({ index, type: 'normal', weight_kg: kg, reps, distance_meters: null, duration_seconds: null, rpe: null, ...o });
const api = (o = {}) => ({ id: 'aa-1', title: 'Pierna', description: 'Bien', start_time: '2026-11-02T17:00:20Z', end_time: '2026-11-02T18:00:00Z', created_at: '2026-11-02T18:00:05Z', updated_at: '2026-11-02T18:00:05Z',
  exercises: [{ index: 1, title: 'Leg Curl', exercise_template_id: 'T2', superset_id: 0, notes: '', sets: [set(0, 30, 12)] },
    { index: 0, title: 'Squat (Barbell)', exercise_template_id: 'T1', superset_id: null, notes: 'x', sets: [set(1, 82.504, 8, { type: 'dropset' }), set(0, 40, 10, { type: 'warmup' })] }], ...o });
const T = Date.parse('2026-11-02T17:00:20Z');

test('toSession: ordena, pasa metros a km y entiende los tipos de serie', () => {
  const s = H.toSession(api());
  assert.deepEqual(s.exercises.map(e => e.name), ['Squat (Barbell)', 'Leg Curl']);
  assert.deepEqual(s.exercises[0].sets, [{ type: 'warmup', kg: 40, reps: 10 }, { type: 'dropset', kg: 82.5, reps: 8 }]);
  assert.equal(s.notes, 'Bien');
  const run = H.toSession(api({ exercises: [{ index: 0, title: 'Running', exercise_template_id: 'R', sets: [set(0, null, null, { distance_meters: 5120, duration_seconds: 1800 })] }] }));
  assert.deepEqual(run.exercises[0].sets, [{ type: 'normal', kg: 0, reps: 0, km: 5.12, sec: 1800 }]);
  assert.equal(H.toSession({ id: 'x' }), null);
  assert.equal(H.toSession(null), null);
});

test('plan: nuevo, ya importado por CSV, cambiado en Hevy, editado aquí y borrado aquí', () => {
  const s = H.toSession(api());
  assert.equal(H.plan([s], []).add.length, 1);
  const w = H.toWorkout(s, e => e.tid), csv = { id: 'hevy-abc', title: 'Pierna', start: Date.parse('2026-11-02T17:00:00Z'), end: T + 1, exercises: w.exercises };
  assert.equal(H.plan([s], [csv]).link[0].w, csv);
  const none = { add: [], link: [], change: [], clash: [], gone: 0 };
  assert.deepEqual(H.plan([s], [w]), none);
  const later = { ...s, at: s.at + 1000 }, edited = { ...w, title: 'Mi pierna' };
  assert.equal(H.plan([later], [w]).change.length, 1);
  assert.deepEqual(H.plan([later], [edited]), { ...none, clash: [{ s: later, stub: null, mine: [edited] }] });
  assert.deepEqual(H.plan([s], [edited]), none, 'en Hevy no ha cambiado: lo tuyo no se toca');
  const p = H.plan([later], [], { since: T + 48 * 3600e3 });
  assert.deepEqual([p.gone, p.add.length], [1, 0]);
  const soon = H.plan([s], [], { since: s.created + 1000, seen: [s.hid] });
  assert.deepEqual([soon.gone, soon.add.length], [1, 0], 'borrado aquí al poco de llegar: tampoco vuelve');
});

test('plan: si coincide con uno tuyo, no se repite: lo decide el ajuste', () => {
  const s = H.toSession(api()), done = [{ exId: 'x', sets: [{ type: 'normal', kg: 50, reps: 5 }] }];
  const mine = { id: 'mío', title: 'Pierna', start: T + 12 * 60000, end: T + 55 * 60000, exercises: done };
  assert.deepEqual(H.plan([s], [mine]).clash, [{ s, stub: null, mine: [mine] }]);
  // Del CSV, a la misma hora, pero con otras series: también.
  const csv = { ...mine, id: 'hevy-abc', start: T };
  assert.deepEqual(H.plan([s], [csv]).clash.map(c => c.mine), [[csv]]);
  // Uno que ya es de otro entreno de Hevy no se toca, y cada uno tuyo se da una sola vez.
  assert.equal(H.plan([s], [{ ...mine, hevyId: 'otro' }]).add.length, 1);
  const twin = { ...s, hid: 'bb-2', start: s.start + 60000 * 5 }, p = H.plan([s, twin], [mine]);
  assert.deepEqual([p.clash.length, p.add.length], [1, 1]);
  // Uno empieza en ese mismo minuto y otro es de ese rato: van los dos, para que no quede ninguno repetido.
  const second = { ...mine, id: 'otro mío' }, both = H.plan([s], [second, { ...csv, exercises: done }]);
  assert.deepEqual(both.clash.map(c => c.mine.map(w => w.id)), [['hevy-abc', 'otro mío']]);
});

test('linked: enlaza el que ya tenías igual, y solo cuenta como «tal como vino» si el título y las notas también lo son', () => {
  const s = H.toSession(api()), { hevyId, hevyAt, hevySig, ...csv } = { ...H.toWorkout(s, e => e.tid), id: 'hevy-abc' };
  const same = H.linked(s, csv), mine = H.linked(s, { ...csv, notes: 'Mis notas' });
  assert.deepEqual([same.id, same.hevyId, same.hevyAt, Clash.own(same)], ['hevy-abc', s.hid, s.at, false]);
  assert.deepEqual([mine.hevyId, mine.notes, Clash.own(mine)], [s.hid, 'Mis notas', true]);
});

test('stubOf: el entreno sin series de Health Connect se sustituye; una carrera, no', () => {
  const s = H.toSession(api()), stub = { id: 'h', source: 'health', start: T + 60000, end: T + 50 * 60000, exercises: [{ sets: [{ kg: 0, reps: 0, km: 0, sec: 3000 }] }] };
  assert.equal(H.plan([s], [stub]).add[0].stub, stub);
  assert.equal(H.stubOf(s, [{ ...stub, exercises: [{ sets: [{ km: 5 }] }] }]), null);
  assert.equal(H.stubOf(s, [{ ...stub, start: T - 9e6, end: T - 5e6 }]), null);
});

test('learn: aprende los nombres con los entrenos repetidos', () => {
  const s = H.toSession(api()), w = { exercises: [{ exId: 'curl', sets: [{ kg: 30, reps: 12 }] }, { exId: 'sentadilla', sets: [{ kg: 40, reps: 10 }, { kg: 82.5, reps: 8 }] }] };
  assert.deepEqual(H.learn([{ s, w }]), { T1: 'sentadilla', T2: 'curl' });
  assert.deepEqual(H.learn([{ s, w: { exercises: [] } }]), {});
});

test('matchExercises: conocidos, parecidos (inglés ↔ español) y nuevos', () => {
  const mine = [{ id: 'a', name: 'Sentadilla (Barra)' }, { id: 'b', name: 'leg curl' }, { id: 'c', name: 'Press de Banca (Barra)' }];
  const s = H.toSession(api({ exercises: ['Squat (Barbell)', 'Leg Curl', 'Zercher Rare Thing', 'Bench Press (Dumbbell)'].map((title, index) => ({ index, title, exercise_template_id: 'T' + index, sets: [set(0, 1, 1)] })) }));
  const r = Object.fromEntries(H.matchExercises([s], {}, mine).map(x => [x.name, [x.how, x.exId]]));
  assert.deepEqual(r['Leg Curl'], ['known', 'b']);
  assert.deepEqual(r['Squat (Barbell)'], ['similar', 'a']);
  assert.equal(r['Zercher Rare Thing'][0], 'new');
  assert.notEqual(r['Bench Press (Dumbbell)'][1], 'c', 'con mancuernas no es con barra');
  assert.equal(H.matchExercises([s], { T0: 'c' }, mine).find(x => x.tid === 'T0').how, 'known');
  assert.equal(H.matchExercises([s], { T0: 'borrado' }, mine).find(x => x.tid === 'T0').exId, 'a');
});

test('toWorkout: el que se guarda, con las superseries agrupadas', () => {
  const s = H.toSession(api()), w = H.toWorkout(s, e => e.tid);
  assert.equal(w.id, 'hevy-aa-1');
  assert.deepEqual([w.id, w.source, w.routineId], [`hevy-${s.hid}`, 'hevy', null]);
  assert.equal(w.exercises[1].sup, 'hvaa-1-0');
  assert.equal('sup' in w.exercises[0], false);
  assert.equal(Clash.own(w), false);
  const twice = H.toWorkout(s, () => 'x');
  assert.equal(twice.exercises.length, 1);
  assert.equal(twice.exercises[0].sets.length, 3);
});

test('readEvents: borrados y cambios, solo lo último de cada entreno', () => {
  const r = H.readEvents([{ type: 'deleted', id: 'z', deleted_at: 'x' }, { type: 'updated', workout: api() }, { type: 'updated', workout: api({ title: 'Antes' }) }, { type: 'updated', workout: api({ id: 'z' }) }]);
  assert.deepEqual(r.deleted, ['z']);
  assert.deepEqual(r.sessions.map(s => s.title), ['Pierna']);
});

test('cleanKey, url y problem', () => {
  assert.equal(H.cleanKey(' 0000-1111\n-2222-333344445555 '), '0000-1111-2222-333344445555');
  assert.equal(H.cleanKey('corta'), '');
  assert.equal(H.cleanKey('clave con <raro> 1234567890'), '');
  assert.match(H.url.events(2, Date.UTC(2026, 0, 1)), /page=2&pageSize=10&since=2026-01-01T00%3A00%3A00\.000Z$/);
  assert.equal(H.problem(200), '');
  assert.match(H.problem(401), /Pro/);
  assert.match(H.problem(500), /500/);
});
