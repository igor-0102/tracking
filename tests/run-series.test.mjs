import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../run-series.js'), Gpx = require('../gpx.js'), Geo = require('../geo.js');

const START = Date.UTC(2026, 10, 1, 8, 0, 0), SEC = 1000;
// Carrera inventada con GPS: 1 punto cada 5 s hacia el norte a 3 m/s (2000 s → 6 km), subiendo 1 m por minuto.
const DEG = 1 / 111195;
const gps = (sec = 2000, v = 3) => Array.from({ length: sec / 5 + 1 }, (_, i) => ({ lat: 40 + i * 5 * v * DEG, lon: -3, ele: 600 + i / 12, t: START + i * 5 * SEC }));
const ticks = (sec, step, f) => Array.from({ length: Math.floor(sec / step) + 1 }, (_, i) => [START + i * step * SEC, f(i * step)]);

test('compact: medias por tramo, sin lo que queda fuera de la actividad', () => {
  assert.deepEqual(R.compact([[START - 1, 90], [START, 100], [START + 1500, 120], [START + 99e6, 180]], START, START + 60 * SEC), [[0, 100], [1, 120]]);
  const many = R.compact(ticks(7200, 1, () => 150), START, START + 7200 * SEC);
  assert.ok(many.length <= R.MAX + 1);
  assert.ok(many.every(([, v]) => v === 150));
  assert.deepEqual(R.compact(null, START, START + 1), []);
  assert.deepEqual(R.compact([['x', 1], null, [START, NaN]], START, START + SEC), []);
});

test('cumulative: tramos de distancia a distancia acumulada, con huecos', () => {
  const at = s => START + s * SEC;
  assert.deepEqual(R.cumulative([[at(60), at(120), 200], [at(0), at(60), 150]], START, at(300)), [[0, 0], [60, 150], [120, 350]]);
  assert.deepEqual(R.cumulative([[at(0), at(60), 150], [at(120), at(180), 150]], START, at(300)), [[0, 0], [60, 150], [120, 150], [180, 300]]);
  assert.deepEqual(R.cumulative([], START, at(300)), []);
});

test('stream con GPS: distancia, ritmo y pulso de cada punto', () => {
  const nodes = R.stream({ start: START, points: Gpx.pack(gps()), series: { hr: [[0, 120], [1000, 160]] }, summary: { km: 6 } });
  const last = nodes.at(-1), mid = nodes[200];
  assert.ok(Math.abs(last.d - 6000) < 15, String(last.d));
  assert.equal(last.s, 2000);
  assert.ok(Math.abs(mid.v - 3) < 0.05);
  assert.equal(mid.s, 1000);
  assert.equal(mid.hr, 160);
  assert.equal(nodes[100].hr, undefined, 'a más de 30 s de una lectura no se inventa el pulso');
  assert.ok(last.up > 20);
});

test('stream sin GPS: con la distancia del reloj o con la velocidad, ajustado al total', () => {
  const dist = Array.from({ length: 31 }, (_, i) => [i * 60, i * 170]);
  const a = R.stream({ start: START, points: [], series: { dist }, summary: { km: 5, movingSec: 1800 } });
  assert.equal(Math.round(a.at(-1).d), 5000);
  assert.equal(Math.round(a.at(-1).mv), 1800);
  const b = R.stream({ start: START, points: [], series: { spd: Array.from({ length: 121 }, (_, i) => [i * 10, 2.5]) }, summary: {} });
  assert.equal(Math.round(b.at(-1).d), 3000);
});

test('stream: solo pulso, o nada', () => {
  assert.equal(R.stream({ points: [], series: { hr: [[0, 100], [60, 110]] }, summary: { km: 0 } }).length, 2);
  assert.deepEqual(R.stream({ points: [], summary: { km: 3 } }), []);
  assert.deepEqual(R.stream(null), []);
});

test('splits: kilómetros completos, último a medias y pulso medio', () => {
  const nodes = R.stream({ start: START, points: Gpx.pack(gps(1800)), series: { hr: Array.from({ length: 181 }, (_, i) => [i * 10, 150]) }, summary: { km: 5.4 } });
  const sp = R.splits(nodes);
  assert.equal(sp.length, 6);
  assert.ok(sp.slice(0, 5).every(s => s.complete && Math.abs(s.paceSecPerKm - 1000 / 3) < 2 && s.hr === 150));
  assert.equal(sp[5].complete, false);
  assert.equal(R.splits(nodes, 'mi').length, 4);
  assert.deepEqual(R.splits([]), []);
});

test('zones: tiempo en cada zona según el pulso máximo', () => {
  const rows = [...Array.from({ length: 61 }, (_, i) => [i * 10, 130]), ...Array.from({ length: 60 }, (_, i) => [610 + i * 10, 175])];
  const z = R.zones(rows, 190);
  assert.equal(z.length, 5);
  assert.equal(z[1].sec, 600);
  assert.equal(z[4].sec, 600);
  assert.ok(Math.abs(z.reduce((s, x) => s + x.pct, 0) - 1) < 1e-9);
  assert.deepEqual(R.zones(rows, 0), []);
  assert.deepEqual(R.zones([[0, 120]], 190), []);
});

test('forChart: pocos puntos y siempre el último', () => {
  const nodes = R.stream({ start: START, points: Gpx.pack(gps()), summary: {} }), c = R.forChart(nodes, 100);
  assert.ok(c.length <= 103);
  assert.equal(c.at(-1).d, nodes.at(-1).d);
  assert.deepEqual(R.forChart([]), []);
});

test('summary: manda lo que dice el reloj y se rellena lo que falta', () => {
  const act = { points: gps(), series: { hr: [[0, 140], [600, 160]] }, start: START, end: START + 2000 * SEC, dev: { distanceM: 6040, kcal: 410, avgHr: 151.6, steps: 5200 } };
  const s = R.summary(act, 80);
  assert.equal(s.km, 6.04);
  assert.equal(s.kcal, 410);
  assert.equal(s.avgHr, 152);
  assert.equal(s.maxHr, 160);
  assert.equal(s.steps, 5200);
  assert.equal(s.avgCad, 156);
  assert.ok(s.efforts.some(e => e.label === '5 km'));
  assert.ok(s.maxSpeed > 2.9 && s.maxSpeed < 3.1);
});

test('summary: en cinta no hay mejores marcas', () => {
  const dist = Array.from({ length: 31 }, (_, i) => [i * 60, i * 170]);
  const act = { points: [], series: { dist }, start: START, end: START + 1800 * SEC, dev: { distanceM: 5100 } };
  assert.ok(R.summary(act).efforts.length > 0);
  assert.deepEqual(R.summary({ ...act, indoor: true }).efforts, []);
});

test('merge: añade el pulso sin tocar el recorrido ni los datos que ya había', () => {
  const track = { id: 'a', date: '2026-11-01', type: 'run', name: 'Mía', shoeId: 'z', points: Gpx.pack(gps()), summary: { km: 6, movingSec: 2000, totalSec: 2000, gainM: 30, lossM: 0, kcal: 400, efforts: [{ label: '1 km', ms: 1 }] } };
  const out = R.merge(track, { points: gps(1000), series: { hr: [[0, 150], [30, 152]] }, start: START, end: START + 2000 * SEC, dev: { distanceM: 9999, kcal: 1, maxHr: 170 }, hc: { id: 'h', route: 'consent' } });
  assert.deepEqual(out.points, track.points);
  assert.equal(out.summary.km, 6);
  assert.equal(out.summary.kcal, 400);
  assert.deepEqual(out.summary.efforts, [{ label: '1 km', ms: 1 }]);
  assert.equal(out.summary.maxHr, 170);
  assert.equal(out.shoeId, 'z');
  assert.equal(out.name, 'Mía');
  assert.equal(out.hc.route, 'ok');
  assert.equal(track.series, undefined, 'no cambia el original');
});

test('merge: un recorrido que llega después completa la actividad sin mapa', () => {
  const track = { id: 'a', points: [], series: { hr: [[0, 150], [30, 151]] }, start: START, end: START + 2000 * SEC, summary: { km: 6.1, movingSec: 1990, gainM: 0, efforts: [] }, hc: { id: 'h', route: 'consent' } };
  const out = R.merge(track, { points: gps(), start: START, end: START + 2000 * SEC });
  assert.ok(out.points.length > 100);
  assert.equal(out.summary.km, 6.1);
  assert.ok(out.summary.gainM > 0);
  assert.ok(out.summary.efforts.length > 0);
  assert.equal(out.hc.route, 'ok');
  assert.deepEqual(out.series.hr, track.series.hr);
});

test('merge: lo que solo tenía lo básico se recalcula con el detalle', () => {
  const track = { id: 'a', points: [], start: START, end: START + 2000 * SEC, summary: { km: 6, movingSec: 2000, totalSec: 2000, gainM: 0, lossM: 0, kcal: 1, efforts: [] }, hc: { id: 'h', basic: true, route: 'none' } };
  const out = R.merge(track, { points: [], series: { hr: [[0, 150]] }, start: START, end: START + 2000 * SEC, dev: { movingSec: 1800, kcal: 390 }, hc: { id: 'h', basic: false, route: 'none' } });
  assert.equal(out.summary.movingSec, 1800);
  assert.equal(out.summary.kcal, 390);
  assert.equal(out.summary.km, 6);
  assert.equal(out.hc.basic, false);
});

test('los parciales salen igual que los de siempre (Geo), también con una parada', () => {
  const stop = gps(1000), more = gps(1100).map(p => ({ ...p, lat: p.lat + 3000 * DEG, t: p.t + 1300 * SEC }));
  const pts = [...stop, ...more], old = Geo.analyze(pts).splits, now = R.splits(R.stream({ start: START, points: Gpx.pack(pts), summary: {} }));
  assert.equal(now.length, old.length);
  now.forEach((s, i) => { assert.ok(Math.abs(s.timeMs - old[i].timeMs) < 1500, `${i}: ${s.timeMs} y ${old[i].timeMs}`); assert.equal(s.complete, old[i].complete); });
});
test('profile y fromSamples', () => {
  const p = R.profile({ points: Gpx.pack(gps(300).map(({ t, ...x }) => x)) });
  assert.ok(p.length > 10 && p.at(-1).d > 800 && p[0].ele >= 599);
  assert.deepEqual(R.fromSamples({ hr: [[START, 100]], cad: [] }, START, START + SEC), { hr: [[0, 100]] });
  assert.deepEqual(R.fromSamples(undefined, 0, 1), {});
});

test('los tramos del GPS se ajustan a la distancia del reloj solo si se parecen', () => {
  const last = (km, hc) => R.stream({ start: START, points: Gpx.pack(gps()), summary: { km }, ...(hc ? { hc } : {}) }).at(-1).d;
  assert.equal(Math.round(last(6.1, { id: 'h' })), 6100);
  assert.ok(Math.abs(last(6.1) - 6000) < 15);
  assert.ok(Math.abs(last(9, { id: 'h' }) - 6000) < 15);
});
