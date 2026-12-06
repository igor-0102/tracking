// Tests de Health Connect (health-import.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const H = createRequire(import.meta.url)('../health-import.js');
const at = (date, h) => new Date(`${date}T${String(h).padStart(2, '0')}:00:00`).getTime();

test('newWeights: uno por día, el último, y sin pisar los que ya tienes', () => {
  const out = H.newWeights([{ date: '2026-03-02', kg: 80 }], [
    { time: at('2026-03-01', 8), kg: 81.04 }, { time: at('2026-03-01', 20), kg: 81.66 },
    { time: at('2026-03-02', 8), kg: 79 }, { time: at('2026-03-03', 8), kg: 5 },
  ]);
  assert.deepEqual(out, [{ date: '2026-03-01', kg: 81.7 }]);
});

test('newSessions: solo las de recorrido, sin duplicar ±5 min', () => {
  const route = [[43.26, -2.93, 10, at('2026-03-01', 9)], [43.27, -2.93, null, at('2026-03-01', 9) + 60000]];
  const t = at('2026-03-01', 9);
  const out = H.newSessions([{ start: at('2026-03-02', 9) + 4 * 60000 }], [
    { start: t, type: 56, title: ' Carrera ', route },
    { start: t + 2 * 60000, type: 56, route },                   // mismo lote, ±5 min
    { start: at('2026-03-02', 9), type: 79, route },             // ya está en la app
    { start: at('2026-03-03', 9), type: 8 },                     // sin recorrido
    { start: at('2026-03-04', 9), type: 70 },                    // otro deporte
  ]);
  assert.equal(out.add.length, 1);
  assert.deepEqual([out.add[0].type, out.add[0].name, out.add[0].points.length, 'ele' in out.add[0].points[1]], ['run', 'Carrera', 2, false]);
  assert.deepEqual([out.noRoute, out.other], [1, 1]);
});

test('stepsOn suma los pasos del día', () => {
  assert.equal(H.stepsOn([{ date: '2026-03-01', count: 100 }, { date: '2026-03-01', count: 50 }, { date: '2026-03-02', count: 9 }], '2026-03-01'), 150);
});

test('summary en español con singular y plural', () => {
  assert.equal(H.summary({ weight: 3, run: 2, walk: 1 }), '3 pesos, 2 carreras, 1 caminata');
  assert.equal(H.summary({}), 'Nada nuevo');
});
