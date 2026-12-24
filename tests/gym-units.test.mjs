import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const source = await readFile(new URL('../gym-units.js', import.meta.url), 'utf8');
const context = vm.createContext({ window: {}, document: { querySelector: () => null, querySelectorAll: () => [], addEventListener() {} }, S: {}, fmtN: n => String(Math.round(n * 100) / 100),
  exById: new Map([['run', { name: 'Correr', muscle: 'Cardio' }], ['press', { name: 'Press de banca', muscle: 'Pecho' }]]), saveSettings() {}, gymRenderAll() {}, toast() {}, fmtInt: n => Math.round(n).toLocaleString('es-ES') });
vm.runInContext(source, context);
const { GymUnits } = context.window;

test('kg y lb convierten sin cambiar la unidad canónica y redondean sugerencias a media libra', () => {
  context.S.gymWeightUnit = 'lb';
  assert.equal(GymUnits.formatWeight(35), '77.16');
  assert.ok(Math.abs(GymUnits.parseWeight('77,16') - 35) < 0.01);
  assert.equal(GymUnits.formatSuggestion(35), '77');
  assert.ok(Math.abs(GymUnits.suggestionKg(35) * 2.2046226218 - 77) < 0.001);
});

test('el volumen va sin decimales y con punto en los miles', () => {
  context.S.gymWeightUnit = 'kg';
  assert.equal(GymUnits.formatVolume(11035.4), '11.035');
  assert.equal(GymUnits.formatVolume(0), '0');
  context.S.gymWeightUnit = 'lb';
  assert.equal(GymUnits.formatVolume(10000), '22.046');
});

test('no borra cargas de tres decimales ni acepta repeticiones decimales', () => {
  const set = { kg: 40, reps: 8 };
  GymUnits.updateSet(set, 'kg', '40,125');
  GymUnits.updateSet(set, 'reps', '8.5');
  assert.deepEqual(set, { kg: 40, reps: 8 });
  assert.ok(Number.isNaN(GymUnits.parseWeight('40,125')));
});

test('km y millas, minutos y segundos se convierten al editar y se presentan con unidad', () => {
  context.S.gymDistanceUnit = 'mi';
  assert.equal(GymUnits.formatDistance(5), '3.11');
  assert.ok(Math.abs(GymUnits.parseDistance('3,11') - 5) < 0.02);
  assert.equal(GymUnits.parseDuration('1,5'), 90);
  assert.equal(GymUnits.fmtSet({ km: 5, sec: 90 }), '3.11 mi · 1 min 30 s');
  assert.deepEqual([45, 65, 1800, 3900].map(sec => GymUnits.fmtSet({ kg: 0, reps: 0, sec })), ['45 s', '1 min 5 s', '30 min', '1 h 5 min']);
});

test('los ejercicios de cardio usan distancia y duración en vez de peso y repeticiones', () => {
  const html = GymUnits.setInputs({ exId: 'run' }, { km: 5, sec: 600, ph: {} });
  assert.match(html, /data-f="distance"/);
  assert.match(html, /data-f="duration"/);
  assert.match(GymUnits.setHeadings('run'), /MI/);
  assert.equal(GymUnits.isDistanceExercise('press'), false);
});
