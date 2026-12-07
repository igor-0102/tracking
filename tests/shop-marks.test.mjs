// Tests de C69 (shop-marks.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../shop-marks.js');

test('toggle marca y desmarca; sin marcas se quita la dieta', () => {
  const s = M.sig(7, ['a', 'b']);
  let st = M.toggle({}, 'd1', s, 'k1');
  assert.deepEqual(M.marked(st, 'd1', s), ['k1']);
  st = M.toggle(st, 'd1', s, 'k1');
  assert.deepEqual(st, {});
});

test('si cambian los días o las opciones, las marcas no valen', () => {
  const st = M.toggle({}, 'd1', M.sig(7, ['a', 'b']), 'k1');
  assert.deepEqual(M.marked(st, 'd1', M.sig(6, ['a', 'b'])), []);
  assert.deepEqual(M.marked(st, 'd1', M.sig(7, ['a', 'c'])), []);
  assert.deepEqual(M.marked(st, 'd2', M.sig(7, ['a', 'b'])), []);
  assert.equal(M.sig(3, ['a', null]), '3|a,-');
});

test('order: lo marcado va al final', () => {
  const lines = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
  assert.deepEqual(M.order(lines, ['a']).map(l => `${l.key}${l.done ? '✓' : ''}`), ['b', 'c', 'a✓']);
  assert.deepEqual(M.order(lines, []).map(l => l.key), ['a', 'b', 'c']);
});
