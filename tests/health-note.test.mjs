// Tests de la nota de las actividades de Health Connect (health-note.js, C43). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const N = require('../health-note.js');
const HI = require('../health-import.js');

test('parse: pulso y kcal de la nota guardada', () => {
  assert.deepEqual(N.parse('Health Connect · 132 ppm de media · 400 kcal'), { hr: 132, kcal: 400, rest: '' });
  assert.deepEqual(N.parse('Health Connect · 400 kcal'), { hr: null, kcal: 400, rest: '' });
  assert.deepEqual(N.parse('Health Connect'), { hr: null, kcal: null, rest: '' });
  assert.deepEqual(N.parse(''), { hr: null, kcal: null, rest: '' });
  assert.deepEqual(N.parse('Health Connect · 98,6 ppm de media · me dolía la rodilla'), { hr: 99, kcal: null, rest: 'me dolía la rodilla' });
});

test('parse lee lo que escribe health-import (mismo formato)', () => {
  const [p] = HI.plainSessions([], [{ type: 74, start: 1, end: 3600001, avgHr: 121.4, kcal: 380.2 }]);
  assert.deepEqual(N.parse(p.note), { hr: 121, kcal: 380, rest: '' });
});

test('detailHTML: solo para entrenos de Health Connect', () => {
  assert.equal(N.detailHTML({ source: 'hevy', notes: '132 ppm' }), '');
  const html = N.detailHTML({ source: 'health', notes: 'Health Connect · 132 ppm de media · 400 kcal' });
  assert.match(html, /Pulso medio/); assert.match(html, /132/); assert.match(html, /400/);
  assert.equal(N.isHealth(null), false);
});
