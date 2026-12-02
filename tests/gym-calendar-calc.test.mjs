// Tests de los cálculos del calendario anual. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const C = createRequire(import.meta.url)('../gym-calendar-calc.js');

test('incluye todos los años entrenados y el actual aunque esté vacío', () => {
  assert.deepEqual(C.yearsWithWorkouts(['2024-12-30', '2026-01-02', 'mala fecha'], 2025), [2024, 2025, 2026]);
});
test('calcula los días y marcas de un febrero bisiesto', () => {
  const view = C.monthView(2024, 1, ['2024-02-02', '2024-02-29', '2024-03-01'], '2024-02-29');
  assert.equal(view.offset, 3);
  assert.equal(view.dayCount, 29);
  assert.deepEqual([...view.markedDays], [2, 29]);
  assert.equal(view.todayDay, 29);
});
test('cuenta entrenos, días, semanas y mejor racha del año', () => {
  const dates = ['2026-01-05', '2026-01-06', '2026-01-12', '2026-01-26', '2025-12-29'];
  assert.deepEqual(C.yearSummary(dates, 2026), { workouts: 4, days: 4, weeks: 3, bestStreak: 2 });
});
test('devuelve cero cuando el año no tiene sesiones', () => {
  assert.deepEqual(C.yearSummary(['2025-12-31'], 2026), { workouts: 0, days: 0, weeks: 0, bestStreak: 0 });
});
