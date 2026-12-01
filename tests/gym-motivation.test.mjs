import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadMotivation(value, ready = true) {
  const listeners = {};
  const control = {
    checked: true,
    disabled: true,
    addEventListener(type, callback) { listeners[type] = callback; },
  };
  const notices = [];
  let saves = 0;
  const window = {};
  const context = {
    window,
    document: { querySelector: selector => selector === '#set-motivation' ? control : null },
    S: { motivation: value },
    dbReady: ready,
    saveSettings: async () => { saves++; },
    toast: message => notices.push(message),
  };
  vm.runInNewContext(readFileSync(new URL('../gym-motivation.js', import.meta.url), 'utf8'), context);
  return { control, context, listeners, notices, window, get saves() { return saves; } };
}

test('avisos activados por defecto para ajustes guardados antes de esta opción', () => {
  const app = loadMotivation(undefined);
  app.window.GymMotivation.sync();
  assert.equal(app.window.GymMotivation.enabled(), true);
  assert.equal(app.control.checked, true);
  assert.equal(app.control.disabled, false);
});

test('la opción desactivada se conserva al sincronizar el control', () => {
  const app = loadMotivation(false);
  app.window.GymMotivation.sync();
  assert.equal(app.window.GymMotivation.enabled(), false);
  assert.equal(app.control.checked, false);
});

test('el control no se activa hasta cargar los ajustes', () => {
  const app = loadMotivation(false, false);
  app.window.GymMotivation.sync();
  assert.equal(app.control.disabled, true);
  app.context.dbReady = true;
  app.window.GymMotivation.sync();
  assert.equal(app.control.disabled, false);
  assert.equal(app.control.checked, false);
});

test('cambiar la opción guarda el valor y confirma el resultado', async () => {
  const app = loadMotivation(undefined);
  app.control.checked = false;
  await app.listeners.change();
  assert.equal(app.context.S.motivation, false);
  assert.equal(app.saves, 1);
  assert.deepEqual(app.notices, ['Avisos de progreso desactivados']);
});
