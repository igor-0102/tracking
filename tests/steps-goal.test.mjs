// Tests de C51 (steps-goal.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const G = createRequire(import.meta.url)('../steps-goal.js');
const logOf = (today, list) => { const log = {}; list.forEach((n, i) => { const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - 1 - i); log[d.toISOString().slice(0, 10)] = n; }); return log; };

test('hint: 10 de 14 días cumplidos → subir 500', () => {
  const log = logOf('2026-12-07', [...Array(10).fill(11000), ...Array(4).fill(6000)]);
  assert.deepEqual(G.hint(log, 10000, '2026-12-07', null), { dir: 'up', to: 10500, hits: 10, days: 14 });
});

test('hint: menos de 3 cumplidos → bajar 1.000, nunca de 3.000', () => {
  const log = logOf('2026-12-07', [...Array(2).fill(9000), ...Array(12).fill(2000)]);
  assert.deepEqual(G.hint(log, 8000, '2026-12-07', null), { dir: 'down', to: 7000, hits: 2, days: 14 });
  assert.equal(G.hint(log, 3500, '2026-12-07', null).to, 3000);
  assert.equal(G.hint(logOf('2026-12-07', Array(14).fill(100)), 3000, '2026-12-07', null), null);
});

test('hint: entre medias, pocos datos o «Ahora no» hace menos de 14 días → nada', () => {
  const mid = logOf('2026-12-07', [...Array(6).fill(11000), ...Array(8).fill(5000)]);
  assert.equal(G.hint(mid, 10000, '2026-12-07', null), null);
  assert.equal(G.hint(logOf('2026-12-07', Array(9).fill(20000)), 10000, '2026-12-07', null), null);
  const up = logOf('2026-12-07', Array(14).fill(20000));
  assert.equal(G.hint(up, 10000, '2026-12-07', '2026-11-30'), null);
  assert.equal(G.hint(up, 10000, '2026-12-07', '2026-11-23').dir, 'up');
});
