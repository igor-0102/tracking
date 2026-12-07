// Tests de C83 y C79 (weight-trend.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const T = createRequire(import.meta.url)('../weight-trend.js');
const series = (days, start, perDay) => ({ idx: days.map(d => 1000 + d), kg: days.map(d => start + perDay * d) });
const every2 = Array.from({ length: 15 }, (_, i) => i * 2);     // 0…28

test('pace: bajando, subiendo, estable y sin datos', () => {
  const down = series(every2, 90, -0.05), p = T.pace(down.idx, down.kg);
  assert.ok(Math.abs(p.perWeek + 0.35) < 1e-9);
  const up = series(every2, 60, 0.03);
  assert.ok(T.pace(up.idx, up.kg).perWeek > 0.2);
  const flat = series(every2, 70, 0);
  assert.equal(T.pace(flat.idx, flat.kg).perWeek, 0);
  assert.equal(T.pace([], []), null);
  assert.equal(T.pace([1, 2, 3, 4], [1, 1, 1, 1]), null);       // menos de 10 días
});

test('projection: alcanzado, fecha, más de 3 años, estable y alejándose', () => {
  const down = series(every2, 90, -0.05), p = T.pace(down.idx, down.kg);
  assert.equal(T.projection(p, 80, 0.05, 10).kind, 'reached');
  assert.equal(T.projection(p, 80, -0.5, 10).kind, 'reached');                    // ya por debajo
  const r = T.projection(p, 80, 8.6, 10);
  assert.equal(r.kind, 'date'); assert.equal(r.idx, Math.round(p.last + (80 - p.current) / p.slope));
  const slow = series(every2, 90, -0.003), ps = T.pace(slow.idx, slow.kg);
  assert.equal(T.projection(ps, 50, 40, 40).kind, 'far');
  const flat = series(every2, 70, 0);
  assert.equal(T.projection(T.pace(flat.idx, flat.kg), 60, 10, 10).kind, 'stable');
  const up = series(every2, 70, 0.05);
  assert.equal(T.projection(T.pace(up.idx, up.kg), 60, 11, 10).kind, 'away');
  assert.equal(T.projection(null, 60, 11, 10).kind, 'wait');
  const upGoal = series(every2, 60, 0.05);                                           // objetivo de subir
  assert.equal(T.projection(T.pace(upGoal.idx, upGoal.kg), 70, -8.6, -10).kind, 'date');
});

test('C79 · semana: esta contra la anterior; con menos de 3 pesos no cuenta', () => {
  const weekday = idx => ((idx + 4) % 7 + 7) % 7;
  const mon = 20437;                                   // un lunes en índice de días (weekday 1)
  assert.equal(weekday(mon), 1);
  const idx = [mon - 7, mon - 5, mon - 2, mon, mon + 1, mon + 2], kg = [80, 80.2, 79.8, 79.6, 79.8, 79.4];
  const r = T.week(idx, kg, mon + 2, weekday);
  assert.deepEqual(r, { cur: 79.6, prev: 80, diff: -0.4, n: 3 });
  assert.equal(T.week(idx.slice(0, 5), kg.slice(0, 5), mon + 2, weekday), null);
  assert.equal(T.week([], [], mon, weekday), null);
});
