// Tests de escribir en Health Connect (health-write.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const H = createRequire(import.meta.url)('../health-write.js');
const NOW = Date.UTC(2026, 11, 7, 12);
const on = H.turnOn(null, NOW, '2026-12-07');
const entries = [{ date: '2026-12-01', kg: 80 }, { date: '2026-12-07', kg: 79.5 }, { date: '2026-12-08', kg: 79.2 }];
const gym = (id, start, extra = {}) => ({ id, start, end: start + 3600e3, title: 'Pierna', ...extra });

test('apagado no manda nada; datos antiguos sin S.healthWrite', () => {
  assert.ok(H.isEmpty(H.plan(undefined, entries, [gym('a', NOW + 1)])));
  assert.equal(H.state(undefined).on, false);
});

test('al activarlo solo manda lo de hoy en adelante', () => {
  const p = H.plan(on, entries, [gym('viejo', NOW - 86400e3), gym('nuevo', NOW + 1000)]);
  assert.deepEqual(p.weights.map(w => w.date), ['2026-12-07', '2026-12-08']);
  assert.deepEqual(p.sessions.map(s => s.id), ['nuevo']);
  assert.equal(p.sessions[0].title, 'Pierna');
  assert.equal(new Date(p.weights[0].time).getHours(), 9);
});

test('no manda carreras con GPS, actividades traídas de Health Connect ni entrenos sin fin', () => {
  const list = [gym('run', NOW + 1), gym('hc', NOW + 2, { source: 'health' }), { id: 'x', start: NOW + 3, end: null }, gym('ok', NOW + 4)];
  const p = H.plan(on, [], list, id => id === 'run');
  assert.deepEqual(p.sessions.map(s => s.id), ['ok']);
});

test('lo mandado no se repite; si cambia se vuelve a mandar; si se borra se borra allí', () => {
  const ws = [gym('g1', NOW + 1)];
  const p1 = H.plan(on, entries, ws);
  const s1 = H.applied(on, p1, ws);
  assert.ok(H.isEmpty(H.plan(s1, entries, ws)));
  const changed = [{ date: '2026-12-07', kg: 79 }];
  const p2 = H.plan(s1, changed, [{ ...ws[0], title: 'Pierna y glúteo' }]);
  assert.deepEqual(p2.weights.map(w => w.kg), [79]);
  assert.deepEqual(p2.delWeights, ['2026-12-08']);
  assert.deepEqual(p2.sessions.map(s => s.id), ['g1']);
  const s2 = H.applied(s1, p2, [{ ...ws[0], title: 'Pierna y glúteo' }]);
  const p3 = H.plan(s2, changed, []);
  assert.deepEqual(p3.delSessions, ['g1']);
  assert.deepEqual(H.applied(s2, p3, []).g, {});
});

test('«Mandar el historial» incluye lo antiguo; apagar olvida lo mandado', () => {
  const all = H.allHistory(on);
  assert.equal(H.plan(all, entries, [gym('viejo', NOW - 86400e3)]).weights.length, 3);
  assert.equal(H.plan(all, entries, [gym('viejo', NOW - 86400e3)]).sessions.length, 1);
  assert.deepEqual(H.turnOff(), { on: false, since: 0, sinceDay: '', w: {}, g: {} });
});

test('resumen en español', () => {
  assert.equal(H.summary({ weights: [1], sessions: [1, 2] }), 'Mandado a Health Connect: 1 peso y 2 entrenos');
  assert.equal(H.summary({ weights: [], sessions: [] }), '');
});
