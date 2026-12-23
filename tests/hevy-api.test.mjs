import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('../hevy-api.js');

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
  const csv = { id: 'hevy-abc', start: Date.parse('2026-11-02T17:00:00Z'), end: T + 1, exercises: [] };
  assert.equal(H.plan([s], [csv]).link[0].w, csv);
  const w = H.toWorkout(s, e => e.tid);
  assert.deepEqual(H.plan([s], [w]), { add: [], link: [], change: [], mine: 0, gone: 0 });
  const later = { ...s, at: s.at + 1000 };
  assert.equal(H.plan([later], [w]).change.length, 1);
  assert.equal(H.plan([later], [{ ...w, title: 'Mi pierna' }]).mine, 1);
  const p = H.plan([later], [], { since: T + 48 * 3600e3 });
  assert.deepEqual([p.gone, p.add.length], [1, 0]);
  const soon = H.plan([s], [], { since: s.created + 1000, seen: [s.hid] });
  assert.deepEqual([soon.gone, soon.add.length], [1, 0], 'borrado aquí al poco de llegar: tampoco vuelve');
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

test('toWorkout: conserva id y rutina al actualizar y agrupa las superseries', () => {
  const s = H.toSession(api()), w = H.toWorkout(s, e => e.tid, null, 'r1');
  assert.equal(w.id, 'hevy-aa-1');
  assert.equal(w.routineId, 'r1');
  assert.equal(w.exercises[1].sup, 'hvaa-1-0');
  assert.equal('sup' in w.exercises[0], false);
  assert.equal(w.hevySig, H.sig(w));
  const again = H.toWorkout({ ...s, title: 'Otra' }, e => e.tid, { ...w, id: 'viejo', source: undefined });
  assert.deepEqual([again.id, again.routineId, again.title], ['viejo', 'r1', 'Otra']);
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
