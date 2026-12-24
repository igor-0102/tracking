// Tests de la v3.19.0 (run-thumb.js): el dibujo pequeño de cada carrera. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const T = require('../run-thumb.js'), Gpx = require('../gpx.js'), TrackPack = require('../track-pack.js');
const nums = d => d.split(/[ML]/).filter(Boolean).map(p => p.split(' ').map(Number));
const line = Array.from({ length: 200 }, (_, i) => ({ lat: 43 + i * 1e-4, lon: -2 + Math.sin(i / 20) * 1e-3, t: i * 1000 }));

test('el recorrido cabe en su cuadro, con pocos puntos y con el primero y el último', () => {
  const r = T.route(line), pts = nums(r.d);
  assert.ok(pts.length <= 70 && pts.length > 20, `${pts.length} puntos`);
  for (const [x, y] of pts) assert.ok(x >= 0 && x <= T.W && y >= 0 && y <= T.H, `${x} ${y} se sale`);
  assert.ok(Math.abs(pts[0][0] - r.start[0]) < 0.02 && Math.abs(pts.at(-1)[1] - r.end[1]) < 0.02);
  assert.ok(r.end[1] < r.start[1], 'si va hacia el norte, sube');
  assert.equal(nums(T.route(line, 150).d).length, 150, 'para la imagen grande, más puntos');
});

test('no deforma: un cuadrado de verdad sale cuadrado', () => {
  const lat = 43, k = 1 / Math.cos((lat * Math.PI) / 180), side = 1e-3;
  const pts = nums(T.route([{ lat, lon: 0 }, { lat, lon: side * k }, { lat: lat + side, lon: side * k }, { lat: lat + side, lon: 0 }]).d);
  const w = Math.abs(pts[1][0] - pts[0][0]), h = Math.abs(pts[2][1] - pts[1][1]);
  assert.ok(Math.abs(w - h) < 0.1, `${w} × ${h}`);
});

test('sin recorrido no hay dibujo, y no falla con datos raros', () => {
  assert.equal(T.route([]), null); assert.equal(T.route(undefined), null);
  assert.equal(T.route([{ lat: 43, lon: -2 }]), null);
  assert.equal(T.route([{ lat: 43, lon: -2 }, { lat: 43, lon: -2 }]), null, 'dos veces el mismo punto');
  assert.ok(T.route([{ lat: 43, lon: -2 }, { lat: NaN, lon: 1 }, null, { lat: 43, lon: -1.99 }]), 'una línea recta sí vale');
});

test('la curva del pulso: cabe, y un pulso estable no parece una montaña', () => {
  const rows = Array.from({ length: 300 }, (_, i) => [i * 10, 150 + Math.round(20 * Math.sin(i / 20))]), pts = nums(T.pulse(rows));
  for (const [x, y] of pts) assert.ok(x >= 0 && x <= T.W && y >= 0 && y <= T.H);
  const flat = nums(T.pulse(rows.map(([t], i) => [t, 150 + (i % 2)]))), ys = flat.map(p => p[1]);
  assert.ok(Math.max(...ys) - Math.min(...ys) < 3, 'casi plana');
  assert.equal(T.pulse([[0, 150], [1, 151]]), ''); assert.equal(T.pulse(undefined), '');
  assert.equal(T.pulse([[0, 0], [1, null], [2, 0], [3, 0], [4, 0]]), '', 'los ceros no son pulso');
});

test('lo que se pinta en la lista: recorrido, si no pulso, y si no un dibujo del deporte', () => {
  assert.match(T.html({ type: 'run', points: Gpx.pack(line) }), /rn-line/);
  const hr = TrackPack.pack(Array.from({ length: 60 }, (_, i) => [i * 10, 140 + i / 4]));
  assert.match(T.html({ type: 'run', points: [], series: { hr } }), /rn-hr/);
  assert.equal(T.html({ type: 'ride', points: [] }), '🚴');
  assert.equal(T.html({ type: 'nadar' }), '🏃');
  assert.equal(T.html(null), '🏃');
});
