// Tests del entreno por intervalos (C35). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const I = createRequire(import.meta.url)('../intervals.js');
const plan = { warmSec: 60, reps: 3, work: { m: 400 }, rest: { sec: 30 }, coolSec: 60 };

test('fases: calentamiento, trabajo/descanso sin descanso final y vuelta a la calma', () => {
  const p = I.phases(plan);
  assert.deepEqual(p.map(x => x.kind), ['warm', 'work', 'rest', 'work', 'rest', 'work', 'cool']);
  assert.equal(I.title(p[3]), 'Rápido 2/3');
  assert.equal(I.title(p[0]), 'Calentamiento');
  assert.deepEqual(I.phases({ reps: 2, work: { sec: 60 }, rest: { sec: 60 } }).map(x => x.kind), ['work', 'rest', 'work']);
});
test('fase actual por tiempo y por distancia, con lo que queda', () => {
  const p = I.phases(plan);
  // 3 m/s: a los 40 s sigue calentando
  const at = t => Array.from({ length: t + 1 }, (_, s) => ({ t: s, d: s * 3 }));
  let r = I.progress(p, at(40));
  assert.equal(r.index, 0); assert.deepEqual(r.remaining, { sec: 20 });
  r = I.progress(p, at(100));          // trabajo empezó a los 60 s (180 m) → lleva 120 m
  assert.equal(r.phase.kind, 'work'); assert.deepEqual(r.remaining, { m: 280 });
  r = I.progress(p, at(200));          // trabajo terminó a 400 m más (t≈194) → descanso
  assert.equal(r.phase.kind, 'rest'); assert.equal(r.phase.rep, 1);
});
test('fin del entreno', () => {
  const p = I.phases({ reps: 1, work: { sec: 10 } });
  const r = I.progress(p, Array.from({ length: 12 }, (_, s) => ({ t: s, d: s })));
  assert.equal(r.finished, true); assert.equal(r.phase, null);
  assert.equal(I.progress(p, []).index, 0);
});
test('ritmo de cada fase a partir de los puntos', () => {
  const p = I.phases({ reps: 2, work: { sec: 100 }, rest: { sec: 50 } });
  const pts = Array.from({ length: 251 }, (_, s) => ({ t: s * 1000, x: s < 100 ? s * 4 : s < 150 ? 400 + (s - 100) * 2 : 500 + (s - 150) * 5 }));
  const dist = (a, b) => Math.abs(b.x - a.x);
  const st = I.phaseStats(p, [{ i: 0, at: 0 }, { i: 1, at: 100000 }, { i: 2, at: 150000 }], pts, 250000, dist);
  assert.deepEqual(st.map(s => [s.kind, s.m, s.sec, s.paceSecPerKm]), [['work', 400, 100, 250], ['rest', 100, 50, 500], ['work', 500, 100, 200]]);
});
