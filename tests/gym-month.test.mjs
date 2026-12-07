// Tests de C75 (gym-month.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../gym-month.js');
const at = (m, d, h = 10) => new Date(2026, m, d, h).getTime();
const w = (m, d, min, sets, exId = 'press') => ({ start: at(m, d), end: at(m, d) + min * 60000, exercises: [{ exId, sets }] });

test('mes vacío', () => {
  const s = M.summary([], 2026, 11);
  assert.deepEqual([s.workouts, s.hours, s.sets, s.volume, s.records.length], [0, 0, 0, 0, 0]);
});

test('totales del mes, calentamientos fuera y comparación con el anterior', () => {
  const list = [
    w(10, 20, 60, [{ kg: 50, reps: 10 }]),
    w(11, 2, 60, [{ type: 'warmup', kg: 20, reps: 10 }, { kg: 60, reps: 5 }, { kg: 60, reps: 5 }]),
    w(11, 9, 600, [{ kg: 70, reps: 3 }]),            // olvido de «Terminar»: cuenta 4 h
  ];
  const s = M.summary(list, 2026, 11);
  assert.equal(s.workouts, 2); assert.equal(s.sets, 3); assert.equal(s.volume, 810); assert.equal(s.hours, 5);
  assert.equal(s.prev.workouts, 1);
  assert.equal(M.delta(2, 1), '+1'); assert.equal(M.delta(1, 2.5), '−1,5'); assert.equal(M.delta(3, 3), '=');
});

test('récords del mes, sin primeras marcas', () => {
  const list = [w(10, 20, 60, [{ kg: 50, reps: 5 }]), w(11, 3, 60, [{ kg: 55, reps: 5 }]), w(11, 4, 60, [{ kg: 40, reps: 5 }], 'remo')];
  const s = M.summary(list, 2026, 11);
  assert.deepEqual(s.records.map(r => `${r.exId}:${r.kind}`).sort(), ['press:e1rm', 'press:kg']);
  const text = M.shareText(s, 'Diciembre 2026', id => (id === 'press' ? 'Press banca' : id), v => `${v} kg`);
  assert.match(text, /Press banca: 55 kg/);
  assert.doesNotMatch(text, /nota/);
});
