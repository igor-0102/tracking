// Tests de la v3.19.0 (strength-levels.js): niveles de fuerza con medallas. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const S = createRequire(import.meta.url)('../strength-levels.js');
const me = (sex, kg, kgAt = () => null) => ({ sex, kg, kgAt });
const set = (kg, reps, type = 'normal') => ({ type, kg, reps });
const session = (...sets) => ({ start: 1, sets });
const kgOf = (name, sex, kg) => S.limits(S.find(name), sex, kg).map(Math.round);

test('banca, sentadilla y peso muerto con el peso de referencia: las tablas tal cual', () => {
  assert.deepEqual(kgOf('Press de banca (Barra)', 'h', 80), [56, 80, 108, 140]);
  assert.deepEqual(kgOf('Sentadilla (Barra)', 'h', 80), [76, 112, 152, 196]);
  assert.deepEqual(kgOf('Peso muerto (Barra)', 'h', 80), [92, 136, 180, 228]);
  assert.deepEqual(kgOf('Bench Press (Barbell)', 'm', 63), [26, 41, 57, 76]);
});

test('Diamante no pasa del 10 % más fuerte de los competidores (van den Hoek y otros, 2024)', () => {
  const top = { h: { banca: 1.95, sentadilla: 2.83, muerto: 3.25 }, m: { banca: 1.35, sentadilla: 2.26, muerto: 2.66 } };
  const names = { banca: 'Press de banca (Barra)', sentadilla: 'Sentadilla (Barra)', muerto: 'Peso muerto (Barra)' };
  for (const [sex, kg] of [['h', 80], ['m', 63]]) for (const [key, name] of Object.entries(names)) {
    const times = S.limits(S.find(name), sex, kg)[3] / kg;
    assert.ok(times < top[sex][key] && times > top[sex][key] * 0.8, `${name} ${sex}: ${times.toFixed(2)}`);
  }
});

test('quien pesa más necesita más kilos, pero menos veces su peso; y las tablas son distintas para ella y para él', () => {
  const [a, b] = [70, 100].map(kg => S.limits(S.find('Press de banca (Barra)'), 'h', kg)[1]);
  assert.ok(b > a && b / 100 < a / 70);
  assert.ok(kgOf('Press de banca (Barra)', 'm', 70)[1] < kgOf('Press de banca (Barra)', 'h', 70)[1]);
});

test('reconoce el ejercicio en español y en inglés, y el material cambia los kilos', () => {
  const same = [['Press de banca (Barra)', 'Bench Press (Barbell)'], ['Peso muerto rumano (Barra)', 'Romanian Deadlift (Barbell)'], ['Curl de bíceps (Mancuerna)', 'Bicep Curl (Dumbbell)'], ['Jalón al pecho (Polea)', 'Lat Pulldown (Cable)']];
  for (const [es, en] of same) assert.deepEqual(kgOf(es, 'h', 80), kgOf(en, 'h', 80), `${es} = ${en}`);
  assert.ok(kgOf('Press de banca (Mancuerna)', 'h', 80)[1] < kgOf('Press de banca (Barra)', 'h', 80)[1], 'cada mancuerna pesa menos que la barra');
  assert.ok(kgOf('Extensión de cuádriceps a una pierna (Máquina)', 'h', 80)[1] < kgOf('Extensión de cuádriceps (Máquina)', 'h', 80)[1]);
});

test('lo que no se puede medir con el peso no lleva medalla', () => {
  for (const name of ['Plancha', 'Correr', 'Curl de muñeca', 'Paseo del granjero', 'Hiperextensión', 'Zumba', 'Rueda abdominal', 'Curl de bíceps con banda', '']) assert.equal(S.find(name), null, name);
});

test('nota: dentro de cada nivel dice cuánto llevas hasta el siguiente', () => {
  const marks = [50, 80, 110, 140];
  assert.equal(S.score(25, marks), 1.5);
  assert.equal(S.score(50, marks), 2);
  assert.equal(S.score(95, marks), 3.5);
  assert.equal(Math.floor(S.score(500, marks)), 5);
});

test('nivel, lo que falta para la siguiente y el 1RM', () => {
  const x = S.ofExercise('Press de banca (Barra)', [session(set(60, 10)), session(set(100, 10, 'warmup'))], me('h', 80));
  assert.equal(x.level, 3); assert.equal(S.NAMES[x.level - 1], 'Oro');
  assert.equal(x.kg, 80); assert.equal(x.need, 28); assert.equal(x.unit, 'kg'); assert.equal(x.part, 0);
  const top = S.ofExercise('Press de banca (Barra)', [session(set(150, 1))], me('h', 80));
  assert.equal(top.level, 5); assert.equal(top.need, null); assert.equal(top.part, 1);
});

test('no baja por dejar un ejercicio, ni por engordar después', () => {
  const old = [session(set(100, 1))], then = me('h', 80, () => 80), later = me('h', 110, () => 80);
  assert.equal(S.ofExercise('Press de banca (Barra)', old, then).level, S.ofExercise('Press de banca (Barra)', old, later).level);
  assert.equal(S.ofExercise('Press de banca (Barra)', [...old, session(set(40, 5))], then).score, S.ofExercise('Press de banca (Barra)', old, then).score);
});

test('dominadas y fondos: tu cuerpo cuenta, y va en repeticiones', () => {
  const x = S.ofExercise('Dominadas', [session(set(0, 8))], me('h', 80));
  assert.equal(x.unit, 'reps'); assert.equal(x.reps, 8); assert.equal(x.level, 3);
  assert.ok(x.need >= 1); assert.equal(x.limits.length, 4);
  const loaded = S.ofExercise('Dominadas (Con lastre)', [session(set(20, 8))], me('h', 80));
  assert.ok(loaded.score > x.score);
  const helped = S.ofExercise('Dominadas asistidas', [session(set(30, 8))], me('h', 80));
  assert.ok(helped.score < x.score); assert.equal(helped.reps, 0);
});

test('sin peso, sin sexo o sin series, no hay nivel (y no falla)', () => {
  const list = [session(set(60, 8))];
  for (const who of [me(null, 80), me('h', null), me('h', 0), null]) assert.equal(S.ofExercise('Press de banca (Barra)', list, who), null);
  assert.equal(S.ofExercise('Press de banca (Barra)', [], me('h', 80)), null);
  assert.equal(S.ofExercise('Press de banca (Barra)', [session(set(0, 8), null)], me('h', 80)), null);
});

test('cada músculo se queda con su mejor ejercicio', () => {
  const list = [{ id: 'a', level: 2, score: 2.4, regions: ['pecho'], groups: ['Pecho'] }, { id: 'b', level: 3, score: 3.1, regions: ['pecho', 'triceps'], groups: ['Pecho', 'Tríceps'] }, { id: 'c', level: 4, score: 4.2, regions: ['dorsal'], groups: ['Espalda'] }];
  const { zones, groups } = S.summary(list);
  assert.deepEqual(zones, { pecho: 3, triceps: 3, dorsal: 4 });
  assert.deepEqual(groups.map(g => [g.name, g.best.id]), [['Espalda', 'c'], ['Pecho', 'b'], ['Tríceps', 'b']]);
  assert.deepEqual(S.summary([]), { zones: {}, groups: [] });
});
