// Tests de la v3.19.0 (muscle-map.js): qué músculos has trabajado y hace cuánto. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const M = require('../muscle-map.js'), BodyMap = require('../body-map.js');
const REGIONS = {
  banca: { primary: ['pecho'], secondary: ['deltoides', 'triceps'] },
  remo: { primary: ['dorsales'], secondary: ['biceps'] },
  sentadilla: { primary: ['cuadriceps', 'gluteos'], secondary: ['isquios'] },
};
const regionsOf = id => REGIONS[id] || { primary: [], secondary: [] };
const sets = (n, warm = 0) => [...Array(warm).fill({ type: 'warmup', kg: 20, reps: 10 }), ...Array(n).fill({ kg: 60, reps: 8 })];
const at = (day, h = 18) => new Date(2026, 11, day, h).getTime();
const w = (day, ...list) => ({ start: at(day), exercises: list.map(([exId, n, warm]) => ({ exId, sets: sets(n, warm) })) });

test('cada serie suma 1 a lo principal y medio a lo que ayuda; los calentamientos, nada', () => {
  const { zones, groups } = M.count([w(21, ['banca', 4, 2])], regionsOf);
  assert.deepEqual(zones, { pecho: 4, deltoides: 2, triceps: 2 });
  assert.deepEqual(groups, { Pecho: 4, Hombros: 2, Tríceps: 2 });
  assert.deepEqual(M.count([w(21, ['banca', 0, 3], ['raro', 5])], regionsOf), { zones: {}, groups: {} });
  assert.deepEqual(M.count(undefined, regionsOf), { zones: {}, groups: {} });
});

test('un grupo no suma dos veces la misma serie aunque trabaje varias de sus zonas', () => {
  const { groups } = M.count([w(21, ['sentadilla', 5])], regionsOf);
  assert.equal(groups.Piernas, 5, 'cuádriceps e isquios son los dos de Piernas');
  assert.equal(groups.Glúteos, 5);
});

test('las zonas de los grupos existen en el dibujo', () => {
  for (const g of M.GROUPS) assert.ok(BodyMap.regionsFor(g).length, g);
  assert.deepEqual(M.groupsOf(['pecho']), ['Pecho']);
  assert.deepEqual(M.groupsOf([]), []);
});

test('colores: más series, más fuerte; sin tocar no sale', () => {
  assert.deepEqual(M.paint({ pecho: 10, dorsales: 5, biceps: 0.5, triceps: 0 }), { pecho: 3, dorsales: 2, biceps: 1 });
  assert.deepEqual(M.paint({ pecho: 3 }, M.STEPS.one), { pecho: 2 });
  assert.deepEqual(M.paint({ pecho: 19 }, M.STEPS.month), { pecho: 1 });
});

test('la última vez es la de lo principal, no la de lo que ayuda', () => {
  const last = M.last([w(23, ['banca', 3]), w(20, ['remo', 3]), w(18, ['banca', 3])], regionsOf);
  assert.equal(last.Pecho, at(23)); assert.equal(last.Espalda, at(20)); assert.equal(last.Tríceps, undefined);
  assert.deepEqual(M.last([w(23, ['banca', 0, 2])], regionsOf), {}, 'solo calentar no cuenta');
});

test('la lista: primero lo que lleva más días; lo que nunca, al final', () => {
  const last = { Pecho: at(23), Espalda: at(18), Piernas: at(21) }, rows = M.rows({ Pecho: 6.5 }, last, at(24, 9));
  assert.deepEqual(rows.slice(0, 3).map(r => [r.name, r.days, r.sets]), [['Espalda', 6, 0], ['Piernas', 3, 0], ['Pecho', 1, 7]]);
  assert.equal(rows.length, M.GROUPS.length);
  assert.ok(rows.slice(3).every(r => r.last === null && r.days === null));
});

test('lo que llevas más días sin entrenar sale de lo que sí entrenas', () => {
  const now = at(24, 9), months = new Date(2026, 6, 1).getTime();
  assert.deepEqual(M.longest({ Pecho: at(23), Espalda: at(19), Bíceps: at(19, 20), Core: months }, now), { names: ['Espalda', 'Bíceps'], days: 5, last: at(19, 20), all: false });
  assert.equal(M.longest({ Pecho: at(23), Hombros: at(23) }, now).all, true, 'si es todo lo que entrenas, se sabe');
  assert.equal(M.longest({ Core: months }, now), null);
  assert.equal(M.longest({}, now), null);
});

test('nombres en una frase', () => {
  assert.equal(M.names(['Espalda']), 'Espalda');
  assert.equal(M.names(['Espalda', 'Bíceps']), 'Espalda y bíceps');
  assert.equal(M.names(['Piernas', 'Glúteos', 'Core']), 'Piernas, glúteos y 1 más');
  assert.equal(M.names(['Pecho', 'Hombros', 'Tríceps'], 3), 'Pecho, hombros y tríceps');
  assert.equal(M.names([]), '');
});

test('entrenos desde un día y de los últimos 30', () => {
  const list = [{ start: at(23) }, { start: at(20) }, { start: new Date(2026, 10, 10).getTime() }];
  assert.equal(M.since(list, at(21)).length, 1);
  assert.equal(M.lastDays(list, at(24)).length, 2);
  assert.deepEqual(M.lastDays(undefined, at(24)), []);
});
