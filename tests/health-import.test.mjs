// Tests de Health Connect (health-import.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const H = createRequire(import.meta.url)('../health-import.js');
const at = (date, h = 12) => new Date(`${date}T${String(h).padStart(2, '0')}:00:00`).getTime();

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

test('si Android corta por pedir mucho: esa sesión no se guarda a medias y la próxima lectura empieza en ella', () => {
  const DAY = 864e5, now = at('2026-03-10', 20), cut = 'API call quota exceeded, availableQuota: 0', gym = (day, extra) => ({ type: 70, start: at(day, 18), end: at(day, 19), ...extra });
  const list = [gym('2025-01-10', { avgHr: 120 }), gym('2025-02-10', { aggError: cut }), gym('2025-03-10', { aggError: cut }), gym('2025-04-10', { aggError: 'SecurityException' })];
  assert.deepEqual(H.plainSessions([], list).map(p => p.start), [list[0].start, list[3].start]);
  assert.equal(H.cutAt(list), list[1].start - 1000);
  assert.equal(H.cutAt([list[0], list[3]]), null);
  assert.equal(H.cutAt(undefined), null);
  assert.equal(H.readSince({ last: at('2026-03-10', 9), from: list[1].start }, now), list[1].start);
  assert.equal(H.readSince({ last: at('2026-03-10', 9), from: null }, now), at('2026-03-10', 9) - 2 * DAY);
});

test('isLimit: distingue «has pedido demasiado» de otros fallos', () => {
  assert.equal(H.isLimit(new Error('API call quota exceeded')), true);
  assert.equal(H.isLimit('Rate limited'), true);
  assert.equal(H.isLimit(new Error('sin permiso')), false);
  assert.equal(H.isLimit(undefined), false);
});

test('seenSpan y unseen: al repetir el historial no vuelve lo que borraste', () => {
  const cfg = { fullDone: at('2026-02-01'), last: at('2026-03-10', 9) }, span = H.seenSpan(cfg), DAY = 864e5;
  assert.deepEqual(span, [cfg.fullDone - 30 * DAY, cfg.last - 30 * DAY]);
  const r = { weights: [{ time: at('2025-06-01'), kg: 80 }, { time: at('2026-01-20'), kg: 79 }, { time: at('2026-03-10', 8), kg: 78 }],
    sessions: [{ start: at('2025-12-01') }, { start: at('2026-01-20') }, { start: at('2026-02-20') }], steps: [{ date: '2026-01-20', count: 5000 }] };
  const out = H.unseen(r, span);
  assert.deepEqual(out.weights.map(w => w.kg), [80, 78]);
  assert.deepEqual(out.sessions.map(s => s.start), [at('2025-12-01'), at('2026-02-20')]);
  assert.deepEqual(out.steps, r.steps);                              // los pasos no se borran: se actualizan
  assert.deepEqual(H.unseen({}, span), { weights: [], sessions: [] });
  assert.equal(H.unseen(r, null), r);
  assert.equal(H.seenSpan({ fullDone: 5, last: 5 }), null);          // solo se leyó una vez: no hay nada que saltarse
});

test('lo que borras en Tracking no vuelve: pesos', () => {
  const at = (d, h) => new Date(2026, 2, d, h).getTime(), read = [{ time: at(1, 8), kg: 80 }, { time: at(2, 8), kg: 81 }, { time: at(3, 8), kg: 82 }];
  const gone = H.forgetDay(null, '2026-03-02', at(2, 12));
  assert.deepEqual(H.newWeights([], read, gone).map(w => w.date), ['2026-03-01', '2026-03-03'], 'el borrado no entra; los demás sí');
  assert.deepEqual(H.newWeights([], [...read, { time: at(2, 20), kg: 79.5 }], gone).find(w => w.date === '2026-03-02'), { date: '2026-03-02', kg: 79.5 }, 'si te pesas otra vez ese día, el nuevo sí');
  assert.deepEqual(H.newWeights([], read), H.newWeights([], read, {}), 'sin nada borrado, igual que siempre');
});

test('lo que borras en Tracking no vuelve: actividades sin mapa', () => {
  const t0 = new Date(2026, 2, 1, 10).getTime(), DAY = 864e5, s = n => ({ type: 83, start: t0 + n * DAY, end: t0 + n * DAY + 36e5 });
  const gone = H.forgetStart([], s(1).start);
  assert.deepEqual(H.plainSessions([], [s(0), s(1), s(2)], gone).map(p => p.start), [s(0).start, s(2).start]);
  assert.deepEqual(H.plainSessions([], [{ ...s(1), start: s(1).start + 60e3 }], gone), [], 'aunque la otra app corrija la hora un poco');
});

test('la lista de borrados no crece sin fin, no repite y descuenta lo que has vuelto a apuntar', () => {
  let days = {}, starts = [];
  for (let i = 0; i < 600; i++) { days = H.forgetDay(days, H.localDate(new Date(2024, 0, 1 + i).getTime()), i + 1); starts = H.forgetStart(starts, i); }
  assert.equal(Object.keys(days).length, 500);
  assert.equal(starts.length, 500);
  assert.ok(!('2024-01-01' in days) && starts.at(-1) === 599, 'se queda con los últimos');
  assert.deepEqual(H.forgetStart([1, 2, 3], 2), [1, 3, 2]);
  assert.equal(H.goneCount({ goneDays: { '2026-03-01': 1, '2026-03-02': 1 }, goneStarts: [5, 6] }, [{ date: '2026-03-01' }], [{ start: 6 }]), 2);
  assert.equal(H.goneCount({}, [], []), 0);
});
