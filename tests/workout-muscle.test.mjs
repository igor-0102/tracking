// Tests del grupo principal de cada día (workout-muscle.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const WM = createRequire(import.meta.url)('../workout-muscle.js');
const M = { bench: 'Pecho', tri: 'Tríceps', squat: 'Piernas', row: 'Espalda' };
const muscleOf = id => M[id];
const dateOf = ms => new Date(ms).toISOString().slice(0, 10);
const sets = (n, type = 'normal') => Array.from({ length: n }, () => ({ type, kg: 50, reps: 8 }));
const day = d => Date.parse(`${d}T10:00:00Z`);

test('main: el grupo con más series de trabajo (sin calentamientos)', () => {
  const w = { start: day('2026-12-01'), exercises: [{ exId: 'bench', sets: [...sets(3), ...sets(5, 'warmup')] }, { exId: 'tri', sets: sets(4) }] };
  assert.equal(WM.main([w], muscleOf), 'Tríceps');
  assert.deepEqual(WM.setsByMuscle([w], muscleOf), { Pecho: 3, 'Tríceps': 4 });
  assert.equal(WM.main([], muscleOf), 'Otro');
  assert.equal(WM.main([{ exercises: [{ exId: 'x', sets: sets(2) }] }], muscleOf), 'Otro');
});

test('main: empate → el primero', () => {
  const w = { exercises: [{ exId: 'row', sets: sets(3) }, { exId: 'squat', sets: sets(3) }] };
  assert.equal(WM.main([w], muscleOf), 'Espalda');
});

test('byDay y legend: un color por día y leyenda del mes', () => {
  const ws = [
    { start: day('2026-12-01'), exercises: [{ exId: 'bench', sets: sets(4) }] },
    { start: day('2026-12-01'), exercises: [{ exId: 'squat', sets: sets(6) }] },
    { start: day('2026-12-03'), exercises: [{ exId: 'squat', sets: sets(3) }, { exId: 'row', sets: sets(1) }] },
    { start: day('2026-11-28'), exercises: [{ exId: 'row', sets: sets(3) }] },
  ];
  const d = WM.byDay(ws, muscleOf, dateOf);
  assert.deepEqual(d.get('2026-12-01'), { muscle: 'Piernas', count: 2, muscles: ['Piernas', 'Pecho'] });
  assert.equal(d.get('2026-12-03').muscle, 'Piernas');
  assert.deepEqual(WM.legend(d, '2026-12'), [{ muscle: 'Piernas', days: 2 }]);
  assert.deepEqual(WM.legend(d, '2026-11'), [{ muscle: 'Espalda', days: 1 }]);
});
