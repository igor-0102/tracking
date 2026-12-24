// Tests de la v3.19.0 (workout-compare.js): cada ejercicio frente a la última vez, récords juntos y lo que has movido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const C = createRequire(import.meta.url)('../workout-compare.js');
const s = (kg, reps, type = 'normal') => ({ type, kg, reps });

test('la mejor serie: la de más 1RM estimado, sin contar el calentamiento', () => {
  const sets = [s(100, 10, 'warmup'), s(60, 10), s(65, 8), s(70, 3)];
  assert.deepEqual(C.best(sets), s(65, 8));
  assert.deepEqual(C.best([s(0, 8), s(0, 12), s(0, 10)]), s(0, 12), 'sin peso, la de más repeticiones');
  assert.deepEqual(C.best([s(40, 10, 'warmup')]), s(40, 10, 'warmup'), 'si solo hay calentamiento, esa');
  assert.deepEqual(C.best([]), { kg: 0, reps: 0 });
  assert.deepEqual(C.best(undefined), { kg: 0, reps: 0 });
});

test('mejor, igual o peor que la última vez, y por qué', () => {
  assert.deepEqual(C.against([s(62.5, 10)], [s(60, 10)]), { way: 1, kg: 2.5, reps: null });
  assert.deepEqual(C.against([s(60, 12)], [s(60, 10)]), { way: 1, kg: null, reps: 2 });
  assert.deepEqual(C.against([s(60, 10)], [s(60, 10)]), { way: 0, kg: null, reps: null });
  assert.deepEqual(C.against([s(55, 10)], [s(60, 10)]), { way: -1, kg: 5, reps: null });
  assert.deepEqual(C.against([s(0, 12)], [s(0, 10)]), { way: 1, kg: null, reps: 2 });
});

test('si los kilos suben y las repeticiones bajan, no se dice algo que confunda', () => {
  const worse = C.against([s(65, 3)], [s(60, 10)]);
  assert.equal(worse.way, -1);
  assert.equal(worse.kg, null, '«5 kg menos» sería mentira');
  assert.equal(worse.reps, null);
});

test('sin nada con que comparar, o si es cardio, no compara', () => {
  assert.equal(C.against([s(60, 10)], []), null);
  assert.equal(C.against([s(60, 10, 'warmup')], [s(60, 10)]), null);
  assert.equal(C.against([{ km: 5, sec: 1500 }], [{ km: 4, sec: 1500 }]), null);
  assert.equal(C.against([s(60, 10)], undefined), null);
});

test('un ejercicio con varios récords sale en una sola línea', () => {
  const list = [{ exId: 'a', label: 'Peso máximo', value: '60 kg' }, { exId: 'b', label: '1RM estimado', value: '80 kg' }, { exId: 'a', label: '1RM estimado', value: '75 kg' }];
  assert.deepEqual(C.records(list), [{ exId: 'a', labels: 'Peso máximo y 1RM estimado', value: '60 kg' }, { exId: 'b', labels: '1RM estimado', value: '80 kg' }]);
  assert.deepEqual(C.records(undefined), []);
});

test('lo que has movido, con algo que se entiende', () => {
  assert.equal(C.lifted(300), '');
  assert.match(C.lifted(500), /^lo que pesa un caballo/);
  assert.match(C.lifted(1300), /^lo que pesa un coche/);
  assert.match(C.lifted(4525), /^lo que pesan 4 coches/);
  assert.match(C.lifted(20000), /^lo que pesan 4 elefantes/);
  assert.match(C.lifted(1646000), /^lo que pesan 11 ballenas/);
});
