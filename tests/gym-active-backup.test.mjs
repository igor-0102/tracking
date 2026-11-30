import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const source = await readFile(new URL('../gym-active-backup.js', import.meta.url), 'utf8');
const activeWorkout = { id: 'active-1', title: 'Rutina A', start: 1000, exercises: [{ exId: 'ex-1', sets: [{ kg: 20, reps: 8 }] }] };

function setup(initialActive = null) {
  const writes = [], bars = [], syncs = [];
  const context = vm.createContext({
    window: {}, G: { active: initialActive, exercises: [{ id: 'ex-1' }] },
    DB: { putKey: async (...args) => writes.push(args) },
    renderActiveBar: () => bars.push(true),
    nativeWorkoutSync: () => syncs.push(true),
  });
  vm.runInContext(source, context);
  return { api: context.window.GymActiveBackup, context, writes, bars, syncs };
}

test('capture guarda una copia aislada del entreno activo', () => {
  const { api } = setup();
  const backup = api.capture(activeWorkout);
  assert.deepEqual(JSON.parse(JSON.stringify(backup)), activeWorkout);
  assert.notEqual(backup, activeWorkout);
});

test('restore abre un entreno válido y lo guarda si no hay otro activo', async () => {
  const state = setup();
  assert.equal(await state.api.restore(activeWorkout), true);
  assert.equal(state.context.G.active.id, 'active-1');
  assert.equal(state.writes[0][0], 'active');
  assert.equal(state.bars.length, 1);
  assert.equal(state.syncs.length, 1);
});

test('restore conserva el entreno local si ya hay otro activo', async () => {
  const local = { ...activeWorkout, id: 'local-2' };
  const state = setup(local);
  assert.equal(await state.api.restore(activeWorkout), false);
  assert.equal(state.context.G.active.id, 'local-2');
  assert.equal(state.writes.length, 0);
});

test('restore rechaza sesiones mal formadas o ejercicios desconocidos', async () => {
  const state = setup();
  assert.equal(await state.api.restore({ id: 5 }), false);
  const unknown = { ...activeWorkout, exercises: [{ exId: 'missing', sets: [] }] };
  assert.equal(await state.api.restore(unknown), false);
  assert.equal(state.context.G.active, null);
  assert.equal(state.writes.length, 0);
});
