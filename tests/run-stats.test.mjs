// Tests del resumen de correr. Datos inventados. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const R = createRequire(import.meta.url)('../run-stats.js');
// 2026-12-06 es domingo: la semana va del lunes 30-11 al domingo 06-12.
const ACTS = [
  { id: 'a', date: '2026-12-06', type: 'run', km: 5.2, movingSec: 1700, gainM: 40, efforts: [{ label: '1 km', ms: 300000 }, { label: '5 km', ms: 1600000 }] },
  { id: 'b', date: '2026-11-30', type: 'run', km: 10, movingSec: 3300, gainM: 80.4, efforts: [{ label: '1 km', ms: 290000 }, { label: '5 km', ms: 1620000 }, { label: '10 km', ms: 3300000 }] },
  { id: 'c', date: '2026-11-29', type: 'run', km: 3, movingSec: 1000, gainM: 0, efforts: [{ label: '1 km', ms: 320000 }] },
  { id: 'd', date: '2026-12-02', type: 'ride', km: 30, movingSec: 3600, gainM: 300, efforts: [{ label: '1 km', ms: 100000 }] },
  { id: 'e', date: '2025-06-01', type: 'run', km: 8, movingSec: 2800, gainM: 10, efforts: [] },
  { id: 'x', date: 'mal', type: 'run', km: 5 },
];

test('totales de semana, mes y año (por tipo)', () => {
  const t = R.totals(ACTS, '2026-12-06', 'run');
  assert.deepEqual([t.week.km, t.week.count, t.week.gainM], [15.2, 2, 120]);
  assert.deepEqual([t.month.km, t.month.count], [5.2, 1]);
  assert.deepEqual([t.year.km, t.year.count], [18.2, 3]);
  assert.equal(t.all.count, 4);
  assert.equal(R.totals(ACTS, '2026-12-06').week.km, 45.2, 'sin tipo: todas');
});
test('km por semana: la última es la actual', () => {
  const w = R.weeklyKm(ACTS, '2026-12-06', 3, 'run');
  assert.deepEqual(w, [{ week: '2026-11-16', km: 0 }, { week: '2026-11-23', km: 3 }, { week: '2026-11-30', km: 15.2 }]);
});
test('mejores marcas de siempre, solo del tipo pedido', () => {
  const b = R.bestEfforts(ACTS, 'run');
  assert.deepEqual(b.map(x => [x.label, x.ms, x.id]), [['1 km', 290000, 'b'], ['5 km', 1600000, 'a'], ['10 km', 3300000, 'b']]);
});
test('nuevas marcas de una actividad frente a las anteriores', () => {
  assert.deepEqual(R.newBests(ACTS, ACTS[0]), ['5 km']);
  assert.deepEqual(R.newBests(ACTS, ACTS[2]), ['1 km'], 'la primera siempre es marca');
  assert.deepEqual(R.newBests(ACTS, { id: 'z', date: 'mal' }), []);
});
test('objetivo semanal y formato de tiempo', () => {
  assert.equal(R.goalProgress(15, 20), 0.75);
  assert.equal(R.goalProgress(25, 20), 1);
  assert.equal(R.goalProgress(5, 0), null);
  assert.equal(R.fmtTime(1600000), '26:40');
  assert.equal(R.fmtTime(3725000), '1:02:05');
});
