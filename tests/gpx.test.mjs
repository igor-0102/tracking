// Tests de lectura y escritura de GPX/TCX. Archivos de ejemplo inventados. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Gpx = createRequire(import.meta.url)('../gpx.js');

const GPX = `<?xml version="1.0"?>
<gpx version="1.1" creator="Inventado" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>Metadatos</name></metadata>
  <trk><name>Rodaje &amp; cuestas</name><type>running</type><trkseg>
    <trkpt lat="43.2630" lon="-2.9350"><ele>10.0</ele><time>2026-11-01T08:00:00Z</time></trkpt>
    <trkpt lat="43.2640" lon="-2.9350"><ele>12.5</ele><time>2026-11-01T08:00:30Z</time></trkpt>
    <trkpt lat='43.2650' lon='-2.9350'/>
    <trkpt lat="99" lon="0"><time>2026-11-01T08:01:00Z</time></trkpt>
  </trkseg></trk>
</gpx>`;
const TCX = `<?xml version="1.0"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
 <Activities><Activity Sport="Biking"><Id>2026-11-02T09:00:00Z</Id><Lap><Track>
  <Trackpoint><Time>2026-11-02T09:00:00Z</Time><Position><LatitudeDegrees>40.4</LatitudeDegrees><LongitudeDegrees>-3.7</LongitudeDegrees></Position><AltitudeMeters>650</AltitudeMeters></Trackpoint>
  <Trackpoint><Time>2026-11-02T09:00:10Z</Time></Trackpoint>
  <Trackpoint><Time>2026-11-02T09:00:20Z</Time><Position><LatitudeDegrees>40.401</LatitudeDegrees><LongitudeDegrees>-3.7</LongitudeDegrees></Position></Trackpoint>
 </Track></Lap></Activity></Activities>
</TrainingCenterDatabase>`;

test('GPX: puntos con y sin altitud/tiempo, nombre y tipo; descarta puntos imposibles', () => {
  const r = Gpx.parseTrackFile(GPX);
  assert.equal(r.name, 'Rodaje & cuestas');
  assert.equal(r.type, 'run');
  assert.equal(r.points.length, 3);
  assert.deepEqual(r.points[0], { lat: 43.263, lon: -2.935, ele: 10, t: Date.parse('2026-11-01T08:00:00Z') });
  assert.deepEqual(r.points[2], { lat: 43.265, lon: -2.935 });
});
test('TCX: deporte Biking → bici; puntos sin posición se ignoran', () => {
  const r = Gpx.parseTrackFile(TCX);
  assert.equal(r.type, 'ride');
  assert.equal(r.points.length, 2);
  assert.equal(r.points[0].ele, 650);
  assert.equal(r.points[1].ele, undefined);
});
test('archivo sin recorrido → error claro', () => {
  assert.throws(() => Gpx.parseTrackFile('<gpx></gpx>'), /recorrido/);
  assert.throws(() => Gpx.parseTrackFile('hola'), /recorrido/);
});
test('tipos: inglés y español', () => {
  assert.equal(Gpx.guessType('cycling'), 'ride');
  assert.equal(Gpx.guessType('Senderismo'), 'hike');
  assert.equal(Gpx.guessType('walking'), 'walk');
  assert.equal(Gpx.guessType(''), 'run');
});
test('exportar a GPX y volver a leerlo da los mismos puntos', () => {
  const points = Gpx.parseTrackFile(GPX).points;
  const xml = Gpx.toGpx({ name: 'Mi <carrera>', type: 'hike', points });
  assert.match(xml, /<name>Mi &lt;carrera&gt;<\/name>/);
  const back = Gpx.parseTrackFile(xml);
  assert.equal(back.type, 'hike');
  assert.equal(back.name, 'Mi <carrera>');
  assert.deepEqual(back.points, points);
});
test('guardado compacto: pack/unpack', () => {
  const points = [{ lat: 43.12345678, lon: -2.1, ele: 10.04, t: 1000 }, { lat: 43.2, lon: -2.2 }];
  assert.deepEqual(Gpx.pack(points), [[43.123457, -2.1, 10, 1000], [43.2, -2.2, null, null]]);
  assert.deepEqual(Gpx.unpack(Gpx.pack(points)), [{ lat: 43.123457, lon: -2.1, ele: 10, t: 1000 }, { lat: 43.2, lon: -2.2 }]);
  assert.deepEqual(Gpx.unpack(null), []);
});

test('GPX y TCX con pulso y cadencia (v3.14.0)', () => {
  const xml = GPX.replace('<time>2026-11-01T08:00:00Z</time>', '<time>2026-11-01T08:00:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>141</gpxtpx:hr><gpxtpx:cad>82</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions>');
  const r = Gpx.parseTrackFile(xml), t = Date.parse('2026-11-01T08:00:00Z');
  assert.deepEqual(r.samples, { hr: [[t, 141]], cad: [[t, 164]] });
  const tcx = Gpx.parseTrackFile(TCX.replace('<Trackpoint><Time>2026-11-02T09:00:10Z</Time>', '<Trackpoint><Time>2026-11-02T09:00:10Z</Time><HeartRateBpm><Value>133</Value></HeartRateBpm><Cadence>85</Cadence>'));
  assert.deepEqual(tcx.samples, { hr: [[Date.parse('2026-11-02T09:00:10Z'), 133]], cad: [[Date.parse('2026-11-02T09:00:10Z'), 85]] });
  assert.equal(Gpx.parseTrackFile(GPX).samples, undefined);
});
test('exportar con pulso y cadencia y volver a leerlo', () => {
  const t = Date.parse('2026-11-01T08:00:00Z');
  const xml = Gpx.toGpx({ name: 'x', type: 'run', points: [{ lat: 1, lon: 2, t, hr: 150, cad: 170 }, { lat: 1.001, lon: 2, t: t + 5000 }] });
  assert.match(xml, /xmlns:gpxtpx=/);
  assert.deepEqual(Gpx.parseTrackFile(xml).samples, { hr: [[t, 150]], cad: [[t, 170]] });
});
