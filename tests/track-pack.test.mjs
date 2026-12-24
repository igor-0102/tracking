// Carreras compactas (track-pack.js): lo importante es que nunca se pierda ni cambie ningún dato.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const TrackPack = require('../track-pack.js'), Gpx = require('../gpx.js'), RunSeries = require('../run-series.js');

// Números «al azar» pero siempre los mismos.
function random(seed) { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647; }
function route(n, { ele = true, time = true, step = 1000 } = {}) {
  const rnd = random(11), out = [];
  let lat = 40.1, lon = -3.2;
  for (let i = 0; i < n; i++) { lat += (rnd() - 0.4) * 1e-4; lon += (rnd() - 0.6) * 1e-4; out.push({ lat, lon, ele: ele ? 300 + rnd() * 40 : NaN, t: time ? 1790000000123 + i * step : NaN }); }
  return out;
}
const roundTrip = rows => TrackPack.unpack(TrackPack.pack(rows));

test('un recorrido se guarda como texto, mucho más corto, y se recupera idéntico', () => {
  const rows = Gpx.pack(route(1500)), text = TrackPack.pack(rows);
  assert.equal(typeof text, 'string');
  assert.deepEqual(TrackPack.unpack(text), rows);
  assert.ok(JSON.stringify(text).length < JSON.stringify(rows).length / 4, `${JSON.stringify(text).length} de ${JSON.stringify(rows).length}`);
});

test('sin altitud, sin horas, con huecos sueltos y con horas irregulares también', () => {
  assert.deepEqual(roundTrip(Gpx.pack(route(50, { ele: false }))), Gpx.pack(route(50, { ele: false })));
  assert.deepEqual(roundTrip(Gpx.pack(route(50, { time: false }))), Gpx.pack(route(50, { time: false })));
  assert.deepEqual(roundTrip(Gpx.pack(route(50, { step: 977 }))), Gpx.pack(route(50, { step: 977 })));
  const holes = Gpx.pack(route(20)).map((r, i) => (i % 3 ? r : [r[0], r[1], null, i % 2 ? r[3] : null]));
  assert.deepEqual(roundTrip(holes), holes);
});

test('series de pulso, velocidad y distancia: mismos valores, con sus decimales', () => {
  const rnd = random(5), hr = [], spd = [], dist = [];
  for (let s = 0; s < 3000; s += 5) { hr.push([s, 120 + Math.round(rnd() * 60)]); spd.push([s, Math.round(rnd() * 500) / 100]); dist.push([s, Math.round((s * 3 + rnd()) * 10) / 10]); }
  for (const rows of [hr, spd, dist]) { assert.equal(typeof TrackPack.pack(rows), 'string'); assert.deepEqual(roundTrip(rows), rows); }
});

test('números negativos, muy grandes, repetidos y ceros', () => {
  const rows = [[0, -1], [0, 0], [-5.25, 1e12], [1790000000000, -1e12], [3, 31], [3, 32], [4, 1023], [4, 1024]];
  assert.deepEqual(roundTrip(rows), rows);
});

test('si no se puede guardar igual, se queda la lista de siempre', () => {
  for (const rows of [[], [[1, 2]], [[1, 2], [3]], [[1, 'a'], [2, 'b']], [[0.1 + 0.2, 1], [1 / 3, 2]], [[NaN, 1], [2, 3]]]) assert.equal(TrackPack.pack(rows), rows);
  assert.deepEqual(TrackPack.unpack(undefined), []);
  assert.deepEqual(TrackPack.unpack(null), []);
  const old = [[1, 2], [3, 4]];
  assert.equal(TrackPack.unpack(old), old, 'una lista antigua se lee tal cual');
});

test('recorrido entero: se compacta una vez, sin tocar el original ni los demás datos', () => {
  const t = { id: 'a', date: '2026-10-05', type: 'run', name: 'Carrera', points: Gpx.pack(route(30)), series: { hr: [[0, 100], [5, 110]], cad: [] }, summary: { km: 1, efforts: [{ label: '1 km', ms: 1 }] }, shoeId: 'z' }, copy = structuredClone(t);
  const p = TrackPack.track(t);
  assert.deepEqual(t, copy);
  assert.equal(TrackPack.done(t), false);
  assert.equal(TrackPack.done(p), true);
  assert.deepEqual({ ...p, points: TrackPack.unpack(p.points), series: TrackPack.series(p.series), pk: undefined }, { ...copy, pk: undefined });
  assert.deepEqual(TrackPack.track(p), p, 'hacerlo dos veces no cambia nada');
  assert.deepEqual(TrackPack.track({ id: 'b', points: [], summary: {} }), { id: 'b', points: [], summary: {}, pk: 1 });
});

test('las pantallas y los cálculos dan lo mismo con el recorrido compacto que con el de siempre', () => {
  const pts = route(900), start = pts[0].t, end = pts[pts.length - 1].t, hr = [], dist = [];
  for (let s = 0; s < 900; s += 5) { hr.push([s, 130 + (s % 40)]); if (s % 20 === 0) dist.push([s, s * 3]); }
  const withMap = { start, end, points: Gpx.pack(pts), series: { hr }, summary: { km: 2.5, movingSec: 880 } }, watch = { start, end, points: [], series: { hr, dist }, summary: { km: 2.7, movingSec: 895 } };
  for (const t of [withMap, watch]) {
    const p = TrackPack.track(t);
    assert.deepEqual(RunSeries.stream(p), RunSeries.stream(t));
    assert.deepEqual(RunSeries.profile(p), RunSeries.profile(t));
    assert.deepEqual(RunSeries.zones(p.series.hr, 190), RunSeries.zones(t.series.hr, 190));
    assert.equal(RunSeries.empty(p), RunSeries.empty(t));
    const act = { start, end, points: t === watch ? pts : [], series: { cad: [[0, 160], [10, 170]] }, dev: {} };
    const a = RunSeries.merge(p, act, 70), b = RunSeries.merge(t, act, 70);
    assert.deepEqual({ ...TrackPack.track(a), pk: 1 }, { ...TrackPack.track(b), pk: 1 });
  }
});
