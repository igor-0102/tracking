// Tests de la v3.19.0 (year-review.js): «Tu año». Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Y = createRequire(import.meta.url)('../year-review.js');
const w = (date, volume = 1000, exercises = []) => ({ date, start: Date.parse(`${date}T18:00:00`), volume, exercises });
const ex = (exId, ...kgs) => ({ exId, sets: kgs.map(kg => ({ type: 'normal', kg, reps: 8 })) });

test('qué año toca y cuándo avisar', () => {
  assert.equal(Y.yearFor('2026-12-24'), 2026);
  assert.equal(Y.yearFor('2027-01-10'), 2026, 'en enero, el que acaba de terminar');
  assert.equal(Y.yearFor('2027-02-01'), 2027);
  assert.equal(Y.noticeYear('2026-12-14'), null);
  assert.equal(Y.noticeYear('2026-12-15'), 2026);
  assert.equal(Y.noticeYear('2027-01-15', 2025), 2026);
  assert.equal(Y.noticeYear('2027-01-16'), null);
  assert.equal(Y.noticeYear('2026-12-24', 2026), null, 'ya visto o quitado');
  assert.equal(Y.noticeYear('2027-12-20', 2026), 2027, 'el año siguiente vuelve');
});

test('la cuadrícula tiene todos los días, uno por cuadro, y los meses en su sitio', () => {
  for (const [year, days] of [[2026, 365], [2024, 366]]) {
    const g = Y.grid(year);
    assert.equal(g.cells.length, days);
    assert.equal(new Set(g.cells.map(c => `${c.col}-${c.row}`)).size, days, 'dos días no comparten cuadro');
    assert.equal(g.months.length, 12);
    assert.ok(g.cells.every(c => c.row >= 0 && c.row < 7 && c.col < g.cols));
  }
  const g = Y.grid(2026);
  assert.deepEqual(g.cells[0], { date: '2026-01-01', col: 0, row: 3 }, '1-ene-2026 fue jueves');
  assert.equal(g.cells.at(-1).date, '2026-12-31');
});

test('días, mejor mes, racha y kilos solo del año pedido', () => {
  const r = Y.build({ year: 2026, workouts: [w('2025-12-30', 9999), w('2026-03-02', 1000), w('2026-03-02', 500), w('2026-03-09', 1000), w('2026-03-16', 1000), w('2026-07-01', 1000), w('2027-01-02', 9999)] });
  assert.equal(r.days, 4, 'dos entrenos el mismo día son un día');
  assert.equal(r.best, 2); assert.equal(r.streak, 3); assert.equal(r.kg, 4500);
  assert.ok(r.dates.has('2026-07-01') && !r.dates.has('2025-12-30'));
});

test('sin datos no hay nada que enseñar, y no falla', () => {
  const r = Y.build({ year: 2026 });
  assert.deepEqual([r.days, r.best, r.streak, r.kg, r.sport, r.weight, r.steps, r.rises.length], [0, null, 0, 0, null, null, 0, 0]);
});

test('correr manda; si ese año no corriste, el deporte con más km', () => {
  const list = [{ date: '2026-02-01', type: 'ride', km: 80 }, { date: '2026-02-02', type: 'run', km: 5 }, { date: '2026-02-03', type: 'run', km: 7 }, { date: '2025-02-03', type: 'run', km: 70 }];
  assert.deepEqual(Y.build({ year: 2026, activities: list }).sport, { type: 'run', km: 12, times: 2 });
  assert.equal(Y.build({ year: 2026, activities: list.filter(a => a.type === 'ride' || a.date < '2026') }).sport.type, 'ride');
});

test('el peso, del principio al final del año, si hay dos semanas de registros', () => {
  const weights = [{ date: '2025-12-31', trend: 90 }, { date: '2026-01-02', trend: 82 }, { date: '2026-06-01', trend: 80 }, { date: '2026-12-20', trend: 76 }];
  assert.deepEqual(Y.weightChange(weights, 2026), { from: 82, to: 76 });
  assert.equal(Y.weightChange(weights.slice(0, 2), 2026), null);
  assert.equal(Y.weightChange([{ date: '2026-01-02', trend: 82 }, { date: '2026-01-10', trend: 81 }], 2026), null, 'una semana es poco');
});

test('los pasos del año', () => {
  assert.equal(Y.build({ year: 2026, steps: { '2025-12-31': 5000, '2026-01-01': 8000, '2026-05-01': 7000, '2026-05-02': null } }).steps, 15000);
});

test('lo que más has subido parte de lo que ya levantabas antes', () => {
  const list = [w('2025-11-01', 0, [ex('banca', 50)]), w('2026-01-05', 0, [ex('banca', 45), ex('curl', 10)]), w('2026-05-05', 0, [ex('banca', 55), ex('curl', 12)]), w('2026-09-05', 0, [ex('banca', 60), ex('curl', 15), ex('raro', 10)])];
  assert.deepEqual(Y.rises(list, 2026), [{ exId: 'curl', from: 10, to: 15, percent: 50 }, { exId: 'banca', from: 50, to: 60, percent: 20 }]);
  assert.deepEqual(Y.rises([...list].reverse(), 2026), Y.rises(list, 2026), 'da igual el orden');
});

test('lo hecho una o dos veces, lo que baja y los calentamientos no son subidas', () => {
  const few = [w('2026-01-05', 0, [ex('a', 10)]), w('2026-05-05', 0, [ex('a', 30)])];
  assert.deepEqual(Y.rises(few, 2026), []);
  const down = ['01', '02', '03'].map((m, i) => w(`2026-${m}-05`, 0, [ex('a', 30 - i * 5)]));
  assert.deepEqual(Y.rises(down, 2026), []);
  const warm = ['01', '02', '03'].map(m => w(`2026-${m}-05`, 0, [{ exId: 'a', sets: [{ type: 'normal', kg: 20, reps: 8 }, { type: 'warmup', kg: 90, reps: 1 }] }]));
  assert.deepEqual(Y.rises(warm, 2026), []);
});

test('el aviso de Inicio cuenta lo mismo que la página, sin calcular todo el año', () => {
  const workouts = [w('2025-12-30', 100), w('2026-03-02', 100), w('2026-03-02', 100), w('2026-07-01', 100)];
  const activities = [{ date: '2026-02-01', type: 'run', km: 5 }, { date: '2026-03-01', type: 'run', km: 7 }, { date: '2025-03-01', type: 'run', km: 40 }];
  const { days, sport } = Y.build({ year: 2026, workouts, activities });
  assert.deepEqual(Y.brief({ year: 2026, dates: workouts.map(x => x.date), activities }), { days, sport });
  assert.deepEqual(Y.brief({ year: 2026 }), { days: 0, sport: null });
});

test('los km, en maratones', () => {
  assert.equal(Y.marathons(10), ''); assert.equal(Y.marathons(30), 'Más de media maratón');
  assert.equal(Y.marathons(43), '1 maratón'); assert.equal(Y.marathons(64), '1 maratón y media');
  assert.equal(Y.marathons(317), '7 maratones y media'); assert.equal(Y.marathons(340), '8 maratones');
});
