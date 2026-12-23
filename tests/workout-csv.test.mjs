import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const W = createRequire(import.meta.url)('../workout-csv.js');

// Archivos inventados con las columnas que exportan estas apps.
const STRONG = `Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE
2026-03-02 18:05:00,"Pierna, fuerte",1h 5m,Squat (Barbell),W,40,10,0,0,"","Buen día",
2026-03-02 18:05:00,"Pierna, fuerte",1h 5m,Squat (Barbell),1,100,5,0,0,"Ojo ""rodilla""","",8
2026-03-02 18:05:00,"Pierna, fuerte",1h 5m,Squat (Barbell),Rest Timer,0,0,0,90,"","",
2026-03-02 18:05:00,"Pierna, fuerte",1h 5m,Running,1,0,0,5.2,1800,"","",
2026-03-04 07:00:00,Pecho,45m,Bench Press (Barbell),D,60,8,0,0,"","",
`;
const NEW_STRONG = `Workout #;Date;Workout Name;Duration (sec);Exercise Name;Set Order;Weight (kg);Reps;RPE;Distance (meters);Seconds;Notes;Workout Notes
1;2026-03-02 18:05:00;Pierna;3900;Squat;1;82,5;5;;1200;0;;
`;
const FIT = `Date,Exercise,Category,Weight,Weight Unit,Reps,Distance,Distance Unit,Time,Comment
2026-03-02,Flat Barbell Bench Press,Chest,100,lbs,5,,,,
2026-03-02,Rope Push Down,Triceps,20,kgs,12,,,,último
2026-03-03,Treadmill,Cardio,,,,3,km,0:20:30,
`;

test('detect: reconoce cada app y no confunde Hevy ni una lista de pesos', () => {
  assert.equal(W.detect(STRONG), 'strong');
  assert.equal(W.detect(NEW_STRONG), 'strong');
  assert.equal(W.detect('\ufeff' + FIT), 'fitnotes');
  assert.equal(W.detect('title,start_time,end_time,description,exercise_title,set_index,reps'), null);
  assert.equal(W.detect('01/02/2026 80,5\n02/02/2026 80,1'), null);
  assert.equal(W.detect(''), null);
});

test('Strong: series, calentamiento, notas, duración y sin los descansos', () => {
  const r = W.read(STRONG), [a, b] = r.list;
  assert.equal(r.list.length, 2);
  assert.equal(r.bad, 0);
  assert.equal(a.title, 'Pierna, fuerte');
  assert.equal(a.start, new Date(2026, 2, 2, 18, 5).getTime());
  assert.equal(a.end - a.start, 65 * 60000);
  assert.equal(a.notes, 'Buen día');
  const sq = a.ex.get('Squat (Barbell)');
  assert.deepEqual(sq.sets, [{ i: 0, type: 'warmup', kg: 40, reps: 10 }, { i: 1, type: 'normal', kg: 100, reps: 5 }]);
  assert.equal(sq.notes, 'Ojo "rodilla"');
  assert.deepEqual(a.ex.get('Running').sets, [{ i: 0, type: 'normal', kg: 0, reps: 0, km: 5.2, sec: 1800 }]);
  assert.equal(b.ex.get('Bench Press (Barbell)').sets[0].type, 'dropset');
  assert.notEqual(a.id, b.id);
  assert.equal(r.nameCount.get('Squat (Barbell)'), 2);
});

test('Strong: pregunta la unidad solo si el archivo no la dice', () => {
  assert.equal(W.needsUnit(STRONG), true);
  assert.equal(W.needsUnit(NEW_STRONG), false);
  assert.equal(W.needsUnit(FIT), false);
  assert.equal(W.read(STRONG, { unit: 'lb' }).list[0].ex.get('Squat (Barbell)').sets[1].kg, 45.36);
});

test('Strong nuevo: «;», coma decimal, segundos y metros', () => {
  const [s] = W.read(NEW_STRONG).list;
  assert.equal(s.end - s.start, 3900000);
  assert.deepEqual(s.ex.get('Squat').sets, [{ i: 0, type: 'normal', kg: 82.5, reps: 5, km: 1.2 }]);
});

test('FitNotes: un entreno por día con nombre por grupos y libras a kilos', () => {
  const r = W.read(FIT), [a, b] = r.list;
  assert.equal(a.title, 'Pecho y Tríceps');
  assert.equal(new Date(a.start).getHours(), 12);
  assert.equal(a.ex.get('Flat Barbell Bench Press').sets[0].kg, 45.36);
  assert.equal(a.ex.get('Rope Push Down').notes, 'último');
  assert.deepEqual(b.ex.get('Treadmill').sets, [{ i: 0, type: 'normal', kg: 0, reps: 0, km: 3, sec: 1230 }]);
  assert.equal(W.read(FIT).list[0].id, a.id, 'el mismo día da siempre el mismo id');
});

test('seconds y filas que no se entienden', () => {
  assert.deepEqual(['1h 5m', '45m', '50s', '1:05:00', '20:30', '90', ''].map(W.seconds), [3900, 2700, 50, 3900, 1230, 90, 0]);
  const r = W.read(STRONG + 'mala,fila\n2026-03-05 10:00:00,X,1m,,1,1,1,,,,,\n');
  assert.equal(r.bad, 1);
});
