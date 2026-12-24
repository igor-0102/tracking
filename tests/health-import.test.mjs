// Tests de Health Connect (health-import.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const H = createRequire(import.meta.url)('../health-import.js');
const at = (date, h) => new Date(`${date}T${String(h).padStart(2, '0')}:00:00`).getTime();

test('newWeights: uno por día, el último, y sin pisar los que ya tienes', () => {
  const out = H.newWeights([{ date: '2026-03-02', kg: 80 }], [
    { time: at('2026-03-01', 8), kg: 81.04 }, { time: at('2026-03-01', 20), kg: 81.66 },
    { time: at('2026-03-02', 8), kg: 79 }, { time: at('2026-03-03', 8), kg: 5 },
  ]);
  assert.deepEqual(out, [{ date: '2026-03-01', kg: 81.7 }]);
});

test('newSessions: solo las de recorrido, sin duplicar ±5 min', () => {
  const route = [[43.26, -2.93, 10, at('2026-03-01', 9)], [43.27, -2.93, null, at('2026-03-01', 9) + 60000]];
  const t = at('2026-03-01', 9);
  const out = H.newSessions([{ start: at('2026-03-02', 9) + 4 * 60000 }], [
    { start: t, type: 56, title: ' Carrera ', route },
    { start: t + 2 * 60000, type: 56, route },                   // mismo lote, ±5 min
    { start: at('2026-03-02', 9), type: 79, route },             // ya está en la app
    { start: at('2026-03-03', 9), type: 8 },                     // sin recorrido
    { start: at('2026-03-04', 9), type: 70 },                    // otro deporte
  ]);
  assert.equal(out.add.length, 1);
  assert.deepEqual([out.add[0].type, out.add[0].name, out.add[0].points.length, 'ele' in out.add[0].points[1]], ['run', 'Carrera', 2, false]);
  assert.deepEqual([out.noRoute, out.other], [1, 1]);
});

test('stepsOn suma los pasos del día', () => {
  assert.equal(H.stepsOn([{ date: '2026-03-01', count: 100 }, { date: '2026-03-01', count: 50 }, { date: '2026-03-02', count: 9 }], '2026-03-01'), 150);
});

test('summary en español con singular y plural', () => {
  assert.equal(H.summary({ weight: 3, run: 2, walk: 1 }), '3 pesos, 2 carreras, 1 caminata');
  assert.equal(H.summary({}), 'Nada nuevo');
});

test('plainSessions: actividades sin recorrido como entreno, sin solaparse con lo que ya tienes', () => {
  const gym = { start: at('2026-03-01', 18), end: at('2026-03-01', 19) };
  const out = H.plainSessions([gym], [
    { type: 74, start: at('2026-03-02', 7), end: at('2026-03-02', 8), distanceM: 1500, avgHr: 131.6, kcal: 400.2 },
    { type: 70, start: at('2026-03-01', 18) + 10 * 60000, end: at('2026-03-01', 19) + 10 * 60000 },   // se solapa con el gimnasio
    { type: 999, title: ' Mi clase ', start: at('2026-03-03', 9), end: at('2026-03-03', 10) },
    { type: 9, start: at('2026-03-03', 9) + 30 * 60000, end: at('2026-03-03', 11) },                 // se solapa con la anterior
    { type: 56, start: at('2026-03-04', 9), end: at('2026-03-04', 9) },                               // sin duración
    { type: 79, start: at('2026-03-05', 9), end: at('2026-03-05', 10) },                              // ya guardada con recorrido
  ], [at('2026-03-05', 9)]);
  assert.deepEqual(out.map(o => [o.title, o.exercise, o.km, o.sec]), [['Natación', 'Natación', 1.5, 3600], ['Mi clase', 'Otra actividad', 0, 3600]]);
  assert.equal(out[0].note, 'Health Connect · 132 ppm de media · 400 kcal');
});

test('mergeSteps: un número por día, se actualiza y no borra los anteriores', () => {
  const log = H.mergeSteps({ '2026-03-01': 5000 }, [{ date: '2026-03-02', count: 7000.4 }, { date: '2026-03-01', count: 5200 }, { date: 'mal', count: 3 }, { date: '2026-03-03', count: 0 }]);
  assert.deepEqual(log, { '2026-03-01': 5200, '2026-03-02': 7000 });
  assert.deepEqual(H.mergeSteps(null, null), {});
  assert.equal(H.summary({ plain: 2, steps: 1 }), '2 actividades sin recorrido, 1 día de pasos');
});

test('readSince: el primer repaso del día mira 30 días atrás y los demás, 2', () => {
  const DAY = 864e5, now = at('2026-03-10', 18);
  assert.equal(H.readSince({}, now), now - 30 * DAY);
  assert.equal(H.readSince({ last: at('2026-03-09', 23) }, now), at('2026-03-09', 23) - 30 * DAY);
  assert.equal(H.readSince({ last: at('2026-03-10', 9) }, now), at('2026-03-10', 9) - 2 * DAY);
  assert.equal(H.readSince({ last: at('2026-03-10', 9), full: true }, now), Date.UTC(2010, 0, 1));
});

test('redo: lo que se leyó con la fecha mal se repite una sola vez', () => {
  assert.deepEqual(H.redo({ fullDone: 5, richDone: 6 }, true), { full: true, fill: true });
  assert.deepEqual(H.redo({ fullDone: 5, richDone: 6 }, false), { full: false, fill: true });   // sin permiso de historial no hay más que traer
  assert.deepEqual(H.redo({ fullDone: 5, richDone: 6, dates: 1 }, true), { full: false, fill: false });
  assert.deepEqual(H.redo({}, true), { full: false, fill: false });                             // instalación nueva: nada que repetir
});
