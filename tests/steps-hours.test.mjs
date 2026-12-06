// Tests de pasos por horas y apps de origen (steps-hours.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const H = createRequire(import.meta.url)('../steps-hours.js');

test('appName y origins: nombres conocidos, desconocidos y sin repetir', () => {
  assert.equal(H.appName('com.sec.android.app.shealth'), 'Samsung Health');
  assert.equal(H.appName('com.ejemplo.pasos'), 'pasos');
  assert.equal(H.appName(''), 'otra app');
  assert.deepEqual(H.origins(['com.sec.android.app.shealth', 'com.sec.android.app.shealth', 'com.google.android.apps.fitness']), ['Samsung Health', 'Google Fit']);
  assert.deepEqual(H.origins(null), []);
});

test('summary: total, hora punta, horas activas y primera/última hora', () => {
  const hours = Array(24).fill(0); hours[8] = 900; hours[13] = 2400; hours[19] = 200; hours[20] = 300.4;
  const s = H.summary(hours);
  assert.equal(s.total, 3800); assert.equal(s.peak, 13); assert.equal(s.peakCount, 2400);
  assert.equal(s.active, 3); assert.equal(s.first, 8); assert.equal(s.last, 20);
  const empty = H.summary([]);
  assert.equal(empty.peak, null); assert.equal(empty.first, null); assert.equal(empty.hours.length, 24);
  assert.equal(H.clean([-5, 'x', 3.6])[0], 0); assert.equal(H.clean([-5, 'x', 3.6])[2], 4);
});

test('upTo: pasos acumulados hasta una hora', () => {
  const hours = Array(24).fill(100);
  assert.equal(H.upTo(hours, 0), 100); assert.equal(H.upTo(hours, 9), 1000); assert.equal(H.upTo(hours, 40), 2400);
});
