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

test('próximo cambio: el reloj cambia cada segundo justo, y la cuenta atrás en el suyo', () => {
  const active = { start: 1000 };
  assert.equal(Rest.nextTick(active, 1000, false), 1010);
  assert.equal(Rest.nextTick(active, 1700, false), 310);
  Rest.start(active, 60, 1700, false);                     // acaba en 61 700: cambia en los …700
  assert.equal(Rest.nextTick(active, 1750, false), 260);   // antes, el reloj (en 2000)
  assert.equal(Rest.nextTick(active, 2100, false), 610);   // antes, el descanso (en 2700)
  assert.equal(Rest.nextTick(active, 61700, false), 10, 'terminado: se mira ya');
});

test('próximo cambio con cronómetro y en pausa', () => {
  const active = { start: 0 };
  Rest.start(active, 60, 400, true);
  assert.equal(Rest.nextTick(active, 1100, false), 310);
  Rest.pause(active, 1500, true);
  assert.equal(Rest.nextTick(active, 1900, false), 110, 'en pausa solo corre el reloj del entreno');
});

test('con la app escondida solo se espera al final de la cuenta atrás', () => {
  const active = { start: 0 };
  assert.equal(Rest.nextTick(active, 500, true), null);
  Rest.start(active, 90, 1000, false);
  assert.equal(Rest.nextTick(active, 31000, true), 60010);
  assert.equal(Rest.nextTick(active, 99000, true), 10, 'si ya pasó, enseguida');
  Rest.pause(active, 31000, false);
  assert.equal(Rest.nextTick(active, 32000, true), null);
  Rest.start(active, 90, 1000, true);
  assert.equal(Rest.nextTick(active, 31000, true), null, 'el cronómetro no avisa de nada');
});
