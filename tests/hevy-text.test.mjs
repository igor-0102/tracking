// Hevy sin Hevy Pro: leer el texto de «Compartir → Copiar texto». Todos los entrenos son inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const HevyText = require('../hevy-text.js'), HevyApi = require('../hevy-api.js'), HevyClash = require('../hevy-clash.js');
const at = (y, mo, d, h, mi) => new Date(y, mo - 1, d, h, mi).getTime();
const set = (kg, reps, type = 'normal') => ({ type, kg, reps });
const value = text => { const r = HevyText.readSet(`Serie 1: ${text}`); return r && (r.bad ? 'bad' : r.set); };

const PIERNA = `Pierna
lunes, 5 de oct de 2026 a las 18:30

Sentadilla (Barra)
Serie 1: 80.5 kg x 8
Serie 2: 90 kg x 5

Extensión de Cuádriceps (Máquina)
Serie 1: 40 kg x 12

@hevyapp
https://hevy.com/workout/AbC123xyz`;

test('texto de Hevy en español: título, fecha, ejercicios, series y enlace', () => {
  const r = HevyText.parse(PIERNA);
  assert.equal(r.s.title, 'Pierna');
  assert.equal(r.s.start, at(2026, 10, 5, 18, 30));
  assert.equal(r.link, 'AbC123xyz');
  assert.deepEqual([r.unread, r.more, r.s.notes], [[], 0, '']);
  assert.deepEqual(r.s.exercises.map(e => [e.name, e.tid, e.notes, e.sets]), [
    ['Sentadilla (Barra)', 'name:sentadilla (barra)', '', [set(80.5, 8), set(90, 5)]],
    ['Extensión de Cuádriceps (Máquina)', 'name:extension de cuadriceps (maquina)', '', [set(40, 12)]],
  ]);
});

test('texto de Hevy en inglés: hora de 12 h, libras, tipos de serie y RPE', () => {
  const r = HevyText.parse(`Leg Day\nWednesday, Oct 7, 2026 at 7:42pm\n\nSquat (Barbell)\nSet 1: 100 lbs x 10 [Warm-up]\nSet 2: 225 lbs x 5 @ 8.5 rpe\nSet 3: 225 lbs x 4 [Failure]\nSet 4: 135 lbs x 12 (Drop set)\n\n@hevyapp\n\nhttps://hevy.com/workout/zzz`);
  assert.equal(r.s.start, at(2026, 10, 7, 19, 42));
  assert.deepEqual(r.s.exercises[0].sets, [set(45.36, 10, 'warmup'), set(102.06, 5), set(102.06, 4, 'failure'), set(61.23, 12, 'dropset')]);
  assert.equal(r.link, 'zzz');
  assert.equal(r.s.notes, '');
});

test('fechas: varios idiomas y formas; «martes» no es marzo', () => {
  const d = HevyText.readDate, ok = at(2026, 12, 1, 9, 5);
  for (const t of ['martes, 1 de dic de 2026 a las 9:05', 'mar, 1 dic. 2026 09:05', 'Martes 1 de diciembre de 2026, 9:05', 'Tuesday, Dec 1, 2026 at 9:05am', 'December 1st, 2026, 9:05 AM',
    'mardi 1 déc. 2026 à 09:05', 'Dienstag, 1. Dez. 2026 um 09:05', 'terça-feira, 1 de dez. de 2026 às 09:05', 'martedì 1 dic 2026 alle ore 09:05', '2026-12-01 09:05', '1/12/2026 9:05', '1 dic 2026 9:05 a. m.']) assert.equal(d(t), ok, t);
  assert.equal(d('Tuesday, Dec 1, 2026 at 12:00am'), at(2026, 12, 1, 0, 0));
  assert.equal(d('Tuesday, Dec 1, 2026 at 12:30 PM'), at(2026, 12, 1, 12, 30));
  assert.equal(d('jeudi 4 juin 2026 à 08:00'), at(2026, 6, 4, 8, 0));
  assert.equal(d('samedi 4 juil. 2026 à 08:00'), at(2026, 7, 4, 8, 0));
  for (const t of ['Pierna', '', 'Press de Banca (Barra)', '31 de feb de 2026 a las 10:00', '5 de oct de 2026', '5 de oct de 2026 a las 25:00', 'Serie 1: 80 kg x 8']) assert.equal(d(t), null, t);
});

test('series: peso, repeticiones, tiempo, distancia, lastre y ayuda', () => {
  assert.deepEqual(value('62,5 kg x 7'), set(62.5, 7));
  assert.deepEqual(value('1,250 lbs × 2'), set(566.99, 2));
  assert.deepEqual(value('12 repeticiones'), set(0, 12));
  assert.deepEqual(value('12 reps'), set(0, 12));
  assert.deepEqual(value('+10 kg x 8'), set(10, 8));
  assert.deepEqual(value('-20 kg x 6 reps'), set(20, 6));
  assert.deepEqual(value('45s'), { ...set(0, 0), sec: 45 });
  assert.deepEqual(value('2min 33s'), { ...set(0, 0), sec: 153 });
  assert.deepEqual(value('2m 33s'), { ...set(0, 0), sec: 153 });
  assert.deepEqual(value('1h 5min'), { ...set(0, 0), sec: 3900 });
  assert.deepEqual(value('1:05'), { ...set(0, 0), sec: 65 });
  assert.deepEqual(value('1:02:03'), { ...set(0, 0), sec: 3723 });
  assert.deepEqual(value('5.25 km - 25min 30s'), { ...set(0, 0), sec: 1530, km: 5.25 });
  assert.deepEqual(value('5,125 km · 30:00'), { ...set(0, 0), sec: 1800, km: 5.125 });
  assert.deepEqual(value('3 mi - 24min'), { ...set(0, 0), sec: 1440, km: 4.828 });
  assert.deepEqual(value('24 kg - 40 m'), { ...set(24, 0), km: 0.04 });
  assert.deepEqual(value('20 kg - 45s'), { ...set(20, 0), sec: 45 });
  assert.deepEqual(value('60 kg x 10 @ 9 rpe'), set(60, 10));
  assert.deepEqual(value('60 kg x 10 al fallo'), set(60, 10, 'failure'));
});

test('series que no se entienden: avisa, no inventa', () => {
  for (const t of ['tres cuartos', '80 x 8', '80 kg x 8 y luego 5 más', '-']) assert.equal(value(t), 'bad', t);
  assert.equal(HevyText.readSet('Nota: subir a 5 reps'), null);
  for (const t of ['Zona 2: suave', 'Día 2: 45 min', 'Semana 3: 10 km', '1: 45 min', 'https://hevy.com/workout/x']) assert.equal(HevyText.readSet(t), null, t);
  assert.equal(HevyText.parse('Día 2: 45 min\n5 de oct de 2026 a las 18:30\n\nRemo\nSet 1: 50 kg x 5').s.title, 'Día 2: 45 min');
  assert.deepEqual(HevyText.readSet('Calentamiento 1: 20 kg x 10'), { n: 1, set: set(20, 10, 'warmup') });
  assert.deepEqual(HevyText.readSet('Serie de calentamiento 2: 20 kg x 10'), { n: 2, set: set(20, 10, 'warmup') });
  assert.deepEqual(HevyText.readSet('W: 20 kg x 10'), { n: 0, set: set(20, 10, 'warmup') });
  assert.deepEqual(HevyText.readSet('Serie 3 (Drop): 20 kg x 10'), { n: 3, set: set(20, 10, 'dropset') });
});

test('notas y líneas raras: nada se pierde', () => {
  const r = HevyText.parse(`Pecho\nlunes, 5 de oct de 2026 a las 18:30\nBuen día\n\nSuperserie 1\nPress (Barra)\nCodos cerrados\nSerie 1: 60 kg x 8\nSerie 2: ???\nCansado\n\nFondos\nSerie 1: 10 reps\nvoy bien\nSerie 2: 8 reps\n\nHasta el jueves\n\n@hevyapp`);
  assert.equal(r.s.title, 'Pecho');
  assert.equal(r.s.notes, 'Buen día\nHasta el jueves');
  assert.deepEqual(r.s.exercises.map(e => [e.name, e.sets.length, e.notes]), [['Press (Barra)', 1, 'Codos cerrados\nSerie 2: ???\nCansado'], ['Fondos', 2, 'voy bien']]);
  assert.deepEqual(r.unread, ['Serie 2: ???']);
  assert.equal(r.link, '');
});

test('un ejercicio sin ninguna serie que se entienda queda en las notas del entreno', () => {
  const r = HevyText.parse(`A\n5 de oct de 2026 a las 18:30\n\nRaro\nSerie 1: ???\n\nRemo\nSerie 1: 50 kg x 5`);
  assert.deepEqual(r.s.exercises.map(e => e.name), ['Remo']);
  assert.equal(r.s.notes, 'Raro\nSerie 1: ???');
  assert.deepEqual(r.unread, ['Serie 1: ???']);
});

test('sin líneas en blanco, con el doble, con espacios raros o con saltos de Windows sale lo mismo', () => {
  const good = HevyText.parse(PIERNA).s;
  assert.deepEqual(HevyText.parse(PIERNA.replace(/\n\n/g, '\n')).s, good);
  assert.deepEqual(HevyText.parse(PIERNA.replace(/\n/g, '\n\n')).s, good);
  assert.deepEqual(HevyText.parse(PIERNA.replace(/\n/g, '\r\n')).s, good);
  assert.deepEqual(HevyText.parse(`\n\n  ${PIERNA.replace(/ kg/g, '\u00a0kg').replace(/\n/g, '  \n')}\u200b\n\n`).s, good);
});

test('sin título o sin fecha: se lee lo demás', () => {
  const noDate = HevyText.parse(PIERNA.replace(/^lunes.*\n/m, ''));
  assert.deepEqual([noDate.s.title, noDate.s.start, noDate.s.exercises.length], ['Pierna', null, 2]);
  const noTitle = HevyText.parse(PIERNA.replace(/^Pierna\n/, ''));
  assert.deepEqual([noTitle.s.title, noTitle.s.start], ['Entreno', at(2026, 10, 5, 18, 30)]);
  const dated = HevyText.parse(PIERNA.replace(/^Pierna\n/, '1 de oct de 2026 a las 10:00\n'));
  assert.deepEqual([dated.s.title, dated.s.start], ['1 de oct de 2026 a las 10:00', at(2026, 10, 5, 18, 30)]);
});

test('varios entrenos pegados: se lee el primero y se dice cuántos faltan', () => {
  const r = HevyText.parse(`${PIERNA}\n\n${PIERNA.replace('Pierna', 'Otro')}`);
  assert.deepEqual([r.s.title, r.more, r.s.exercises.length], ['Pierna', 1, 2]);
});

test('lo que no es un entreno: null; y se reconoce si han copiado el enlace', () => {
  for (const t of ['', null, 'hola', 'https://hevy.com/workout/AbC', 'Lista:\n- pan\n- leche', 'Nota 1: comprar pan']) assert.equal(HevyText.parse(t), null, String(t));
  assert.equal(HevyText.isLink(' https://hevy.com/workout/AbC \n'), true);
  assert.equal(HevyText.isLink('https://www.hevy.com/user/prueba'), true);
  assert.equal(HevyText.isLink(PIERNA), false);
});

test('se guarda como un entreno de Hevy, con el mismo id que daría su CSV', () => {
  const s = HevyText.timed(HevyText.parse(PIERNA).s, at(2026, 10, 5, 18, 30), 65);
  const w = HevyText.toWorkout(s, e => `ex-${e.name}`, { link: 'AbC', guess: true });
  assert.equal(w.id, `hevy-${HevyText.hash(`Pierna|${at(2026, 10, 5, 18, 30)}`)}`);
  assert.deepEqual([w.source, w.routineId, w.end - w.start, w.exercises.length, w.hevyLink, w.hevyEst], ['hevy', null, 65 * 60000, 2, 'AbC', true]);
  assert.deepEqual(Object.keys(w).filter(k => ['hevyId', 'hevyAt', 'hevySig'].includes(k)), ['hevySig']);
  assert.equal(HevyClash.own(w), false);
  // Si después conecta Hevy Pro, la API lo enlaza en vez de repetirlo.
  const api = { ...s, hid: 'uuid-de-la-api', start: s.start + 20000 };
  assert.deepEqual(HevyApi.plan([api], [w]).link.map(x => x.w.id), [w.id]);
});

test('actualizar uno que ya estaba: conserva id, rutina, notas y las marcas de la API', () => {
  const s = HevyText.timed(HevyText.parse(PIERNA).s, at(2026, 10, 5, 18, 45), 50);
  const old = { id: 'mio', routineId: 'r9', title: 'Pierna', start: 1, end: 2, notes: 'mía', hevyId: 'h', hevyAt: 5, hevySig: 'z', hevyEst: true, exercises: [] };
  const w = HevyClash.settle('hevy', HevyText.toWorkout(s, e => e.name), [old]).save;
  assert.deepEqual([w.id, w.routineId, w.notes, w.hevyId, w.hevyAt, w.source, w.exercises.length, 'hevyEst' in w], ['mio', 'r9', 'mía', 'h', 5, 'hevy', 2, false]);
  assert.deepEqual([w.start, w.end, HevyClash.own(w)], [s.start, s.end, false]);
});

test('ya lo tienes: por su enlace o por la hora de inicio, venga de donde venga, y comparando las series', () => {
  const s = HevyText.timed(HevyText.parse(PIERNA).s, at(2026, 10, 5, 18, 30), 60);
  const w = { id: 'api', hevyId: 'otro', title: 'Pierna', start: s.start + 20000, end: s.end, exercises: [{ exId: 'a', sets: [set(90, 5), set(80.5, 8, 'warmup')] }, { exId: 'b', sets: [set(40, 12)] }] };
  assert.equal(HevyText.already(s, [{ id: 'x', start: s.start - 600000 }, w]), w);
  assert.equal(HevyText.same(w, s), true);
  assert.equal(HevyText.same({ ...w, exercises: w.exercises.slice(1) }, s), false);
  assert.equal(HevyText.same({ ...w, title: 'Otro' }, s), false);
  // Health Connect: una carrera a la misma hora no es este entreno; uno al que le pusiste tú las series, sí.
  const run = { ...w, source: 'health', exercises: [{ exId: 'c', sets: [{ kg: 0, reps: 0, km: 5, sec: 1800 }] }] }, byHand = { ...w, source: 'health' };
  assert.equal(HevyText.already(s, [run]), null);
  assert.equal(HevyText.already(s, [run, byHand]), byHand);
  // Le cambiaste la hora en Hevy: se reconoce por el enlace y no es igual.
  const moved = { ...w, start: s.start - 3 * 3600000, hevyLink: 'AbC' };
  assert.equal(HevyText.already(s, [moved], 'AbC'), moved);
  assert.equal(HevyText.already(s, [moved]), null);
  assert.equal(HevyText.same(moved, s), false);
  // Vino del CSV (sin enlace) y le cambiaste la hora aquí: lleva el mismo id. Si no se reconociera, se guardaría encima sin avisar.
  const csv = { ...w, id: HevyText.toWorkout(s, e => e.name).id, start: s.start - 3 * 3600000 };
  assert.equal(HevyText.already(s, [csv], 'AbC'), csv);
});

test('mineOf: el que ya estaba y los tuyos de ese rato, pero no otro entreno de Hevy', () => {
  const s = HevyText.timed(HevyText.parse(PIERNA).s, at(2026, 10, 5, 18, 30), 60), done = [{ exId: 'a', sets: [set(50, 5)] }];
  const w = (id, from, to, o = {}) => ({ id, title: id, start: s.start + from * 60000, end: s.start + to * 60000, exercises: done, ...o });
  const old = w('mismo minuto', 0, 60), near = w('casi a la vez', 10, 70), other = w('otro de Hevy', 15, 75, { hevyLink: 'Otro' }), far = w('más tarde', 50, 110);
  assert.deepEqual(HevyText.mineOf(s, [far, other, near, old], 'AbC').map(x => x.id), ['mismo minuto', 'casi a la vez']);
  assert.deepEqual(HevyText.mineOf(s, [far, other], 'AbC'), []);
  // El mismo de Hevy, con la hora cambiada allí: sigue siendo él, aunque ya no coincida.
  assert.deepEqual(HevyText.mineOf(s, [near, { ...far, hevyLink: 'AbC' }], 'AbC').map(x => x.id), ['más tarde', 'casi a la vez']);
});

const stub = (start, min, patch = {}) => ({ id: `h${start}`, source: 'health', title: 'Pesas', start, end: start + min * 60000, exercises: [{ exId: 'f', sets: [{ type: 'normal', kg: 0, reps: 0, sec: min * 60 }] }], ...patch });

test('el entreno sin series de Health Connect del mismo rato se sustituye; otros no', () => {
  const s = { start: at(2026, 10, 5, 18, 30) }, near = stub(s.start + 20000, 70), watch = stub(s.start - 5 * 60000, 80), short = stub(s.start - 5 * 60000, 12), before = stub(s.start - 90 * 60000, 80);
  assert.equal(HevyText.stubFor(s, [watch, near]), near);
  assert.equal(HevyText.stubFor(s, [short, before, watch]), watch);
  assert.equal(HevyText.stubFor(s, [short, before]), null);
  assert.equal(HevyText.stubFor(s, [{ ...near, source: 'hevy' }]), null);
  assert.equal(HevyText.stubFor(s, [stub(s.start, 70, { exercises: [{ exId: 'f', sets: [{ kg: 0, reps: 0, km: 5 }] }] })]), null);
});

test('Health Connect: avisa de los que esperan sus series y corrige la duración aproximada', () => {
  const now = at(2026, 10, 6, 9, 0), t = at(2026, 10, 5, 18, 30), h = (start, min, app = 'com.hevy') => ({ app, start, end: start + min * 60000 });
  const wait = HevyText.fromHealth([h(t, 70)], [stub(t, 70)], now, 7);
  assert.deepEqual(wait.map(w => [w.id, w.hevyWait]), [[`h${t}`, true]]);
  // El reloj grabó el mismo rato y llegó antes: el aviso va en ese.
  assert.equal(HevyText.fromHealth([h(t + 120000, 65)], [stub(t, 70)], now, 7).length, 1);
  // Ya avisado o cerrado, de otra app, viejo o con series: nada.
  assert.deepEqual(HevyText.fromHealth([h(t, 70)], [stub(t, 70, { hevyWait: false })], now, 7), []);
  assert.deepEqual(HevyText.fromHealth([h(t, 70)], [stub(t, 70, { hevyWait: true })], now, 7), []);
  assert.deepEqual(HevyText.fromHealth([h(t, 70, 'com.otra')], [stub(t, 70)], now, 7), []);
  assert.deepEqual(HevyText.fromHealth([h(t, 70)], [stub(t, 70)], now + 10 * 864e5, 7), []);
  // Pegado antes de que llegara Health Connect: se corrige la duración, se añade el pulso y se quita la marca.
  const pasted = { id: 'p', source: 'hevy', start: t, end: t + 3600000, notes: 'Bien', hevyEst: true, exercises: [] };
  const [fixed] = HevyText.fromHealth([{ ...h(t + 5000, 82), avgHr: 121.6, kcal: 390 }], [pasted], now, 7);
  assert.deepEqual(fixed, { id: 'p', source: 'hevy', start: t, end: t + 82 * 60000 + 5000, notes: 'Bien\nHealth Connect · 122 ppm de media · 390 kcal', exercises: [] });
  assert.equal(HevyText.fromHealth([h(t, 82)], [pasted], now, 7)[0].notes, 'Bien');
  assert.deepEqual(HevyText.fromHealth(undefined, [pasted], now, 7), []);
  // Que se corrija sola la duración no cuenta como cambiarlo tú.
  const signed = { ...pasted, hevySig: HevyClash.sig(pasted) };
  assert.equal(HevyClash.own(HevyText.fromHealth([h(t, 82)], [signed], now, 7)[0]), false);
  assert.equal(HevyClash.own(HevyText.fromHealth([h(t, 82)], [{ ...signed, notes: 'cambiado aquí' }], now, 7)[0]), true);
});
