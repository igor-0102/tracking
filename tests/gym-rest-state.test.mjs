import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const window = {};
vm.runInNewContext(readFileSync(new URL('../gym-rest-state.js', import.meta.url), 'utf8'), { window });
const Rest = window.GymRest;

test('temporizador: pausa conserva el tiempo y reanuda desde ese punto', () => {
  const active = {};
  Rest.start(active, 60, 1000, false);
  Rest.pause(active, 21000, false);
  assert.equal(active.restEnd, 0);
  assert.equal(active.restRemaining, 40);
  assert.equal(active.restPaused, true);
  const paused = Rest.read(active, 50000, false);
  assert.equal(paused.seconds, 40);
  assert.equal(paused.fraction, 40 / 60);
  Rest.resume(active, 50000, false);
  assert.equal(active.restEnd, 90000);
  assert.equal(active.restPaused, false);
});

test('temporizador: reiniciar durante una pausa empieza de nuevo el tiempo completo', () => {
  const active = {};
  Rest.start(active, 90, 0, false);
  Rest.pause(active, 30000, false);
  Rest.reset(active, 40000, false);
  assert.equal(active.restEnd, 130000);
  assert.equal(active.restRemaining, 0);
  assert.equal(active.restPaused, false);
});

test('temporizador: ajustar cambia el tiempo tanto en marcha como en pausa', () => {
  const active = {};
  Rest.start(active, 60, 1000, false);
  Rest.adjust(active, 15, 1000);
  assert.equal(active.restEnd, 76000);
  Rest.pause(active, 16000, false);
  Rest.adjust(active, -15, 20000);
  assert.equal(active.restRemaining, 45);
  assert.equal(active.restTotal, 60);
});

test('cronómetro: conserva el tiempo acumulado al pausar y reanudar', () => {
  const active = {};
  Rest.start(active, 0, 1000, true);
  Rest.pause(active, 11000, true);
  assert.equal(active.restElapsed, 10);
  assert.equal(Rest.read(active, 50000, true).seconds, 10);
  Rest.resume(active, 50000, true);
  assert.equal(Rest.read(active, 57000, true).seconds, 17);
  Rest.reset(active, 60000, true);
  assert.equal(Rest.read(active, 63000, true).seconds, 3);
});

test('el modo de descanso no cambia si se modifica el ajuste durante la pausa', () => {
  const active = {};
  Rest.start(active, 0, 1000, true);
  Rest.pause(active, 11000, true);
  Rest.resume(active, 20000, false);
  assert.equal(Rest.isStopwatch(active, false), true);
  assert.equal(Rest.read(active, 27000, false).seconds, 17);
});

test('detener limpia los datos temporales del descanso', () => {
  const active = {};
  Rest.start(active, 40, 1000, false);
  Rest.pause(active, 5000, false);
  Rest.stop(active);
  assert.equal(active.restPaused, false);
  assert.equal(active.restRemaining, 0);
  assert.equal(active.restEnd, 0);
  assert.equal(active.restStart, 0);
});
