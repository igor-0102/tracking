import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const BodyMap = require('../body-map.js');

test('cada grupo muscular de la app tiene zonas que existen en el dibujo', () => {
  const drawn = new Set([...BodyMap.SHAPES.front, ...BodyMap.SHAPES.back].map(([region]) => region));
  for (const group of ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Piernas', 'Glúteos', 'Core', 'Cardio']) {
    const regions = BodyMap.regionsFor(group);
    assert.ok(regions.length, `${group} sin zonas`);
    for (const region of regions) assert.ok(drawn.has(region), `${group}: la zona ${region} no está dibujada`);
  }
  for (const region of drawn) assert.ok(BodyMap.REGIONS[region], `la zona ${region} no tiene nombre`);
});

test('un grupo desconocido o con nombre raro no ilumina nada', () => {
  for (const group of ['Otro', 'constructor', '__proto__', 'xyz']) assert.deepEqual(BodyMap.regionsFor(group), []);
});

test('pinta principal en rojo (on) y secundario en naranja (sec), en las dos mitades del cuerpo', () => {
  const svg = BodyMap.svg('front', { primary: ['pecho'], secondary: ['deltoides', 'pecho'] });
  assert.equal(svg.match(/class="mu on"[^>]*data-region="pecho"/g).length, 2);
  assert.equal(svg.match(/class="mu sec"[^>]*data-region="deltoides"/g).length, 2);
  assert.doesNotMatch(svg, /class="mu sec"[^>]*data-region="pecho"/);
});

test('las zonas tocables son accesibles y la etiqueta no deja pasar HTML', () => {
  const svg = BodyMap.svg('back', { tappable: true, label: '<img onerror=x>' });
  assert.match(svg, /role="button" tabindex="0" aria-label="Glúteos"/);
  assert.doesNotMatch(svg, /<img/);
});
