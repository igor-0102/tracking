// Tests de las zapatillas (C38). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Sh = createRequire(import.meta.url)('../shoes.js');
const shoes = [Sh.create({ id: 'a', name: 'Rojas', startKm: 100 }), Sh.create({ id: 'b', name: 'Viejas', alertKm: 300 })];
const tr = (id, km, shoeId, type = 'run') => ({ id, type, shoeId, summary: { km } });

test('km por par: iniciales + actividades que existen', () => {
  const km = Sh.kmByShoe(shoes, [tr('1', 10.04, 'a'), tr('2', 5, 'a'), tr('3', 7, 'b'), tr('4', 50, 'zz'), tr('5', 3)]);
  assert.equal(km.get('a'), 115);
  assert.equal(km.get('b'), 7);
  assert.equal(km.has('zz'), false);
});
test('aviso al pasar del 95 % (sin las retiradas)', () => {
  const w = Sh.warnings(shoes, [tr('1', 290, 'b'), tr('2', 500, 'a')]);
  assert.deepEqual(w.map(x => [x.shoe.id, x.km]), [['b', 290]]);
  assert.deepEqual(Sh.warnings([{ ...shoes[1], retired: true }], [tr('1', 290, 'b')]), []);
  assert.equal(Sh.warnings([shoes[0]], [tr('1', 565, 'a')]).length, 1);   // 665 ≥ 700 × 0,95
});
test('par por defecto: solo uno, no retirado, y solo para correr o caminar', () => {
  const list = Sh.setDefault(shoes, 'b');
  assert.deepEqual(list.map(s => s.isDefault), [false, true]);
  assert.equal(Sh.defaultFor(list, 'run'), 'b');
  assert.equal(Sh.defaultFor(list, 'ride'), null);
  assert.equal(Sh.defaultFor(list.map(s => ({ ...s, retired: true })), 'walk'), null);
});
test('borrar un par deja las actividades sin par, no las borra', () => {
  const tracks = [tr('1', 5, 'a'), tr('2', 6, 'b')];
  assert.deepEqual(Sh.remove(shoes, 'a').map(s => s.id), ['b']);
  const changed = Sh.tracksWithout(tracks, 'a');
  assert.deepEqual(changed, [{ id: '1', type: 'run', summary: { km: 5 } }]);
  assert.equal(tracks[0].shoeId, 'a');
});
