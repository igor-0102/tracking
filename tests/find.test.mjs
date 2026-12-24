// La lupa: qué encuentra con cada palabra y que cada resultado lleva a un sitio que existe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Find = require('../find.js'), DATA = require('../find-data.js');
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const html = read('index.html');
const scripts = readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.js') && !/^(sw|foods-db|foods-usda|exercise-bank)\.js$/.test(f)).map(read);

const first = text => Find.search(DATA, text)[0]?.t;
const names = text => Find.search(DATA, text).map(x => x.t);

test('lo que más cuesta encontrar sale lo primero', () => {
  assert.equal(first('hevy'), 'Vincular Hevy');
  assert.equal(first('Health Connect'), 'Vincular Health Connect');
  for (const text of ['samsung', 'reloj', 'galaxy watch', 'báscula', 'google fit', 'healthconnect']) assert.equal(first(text), 'Vincular Health Connect', text);
  assert.equal(first('strong'), 'Strong, FitNotes y otras apps');
});

test('cada cosa se encuentra por su nombre o por otra palabra', () => {
  const cases = { peso: 'Apuntar tu peso', pasos: 'Pasos', zapatillas: 'Mis zapatillas', zapatos: 'Mis zapatillas', excel: 'Sacar datos a Excel o CSV', exportar: 'Guardar una copia',
    copia: 'Guardar una copia', restaurar: 'Recuperar una copia', altura: 'Edad, altura y actividad', edad: 'Edad, altura y actividad', cintura: 'Medidas del cuerpo', fotos: 'Fotos de progreso',
    oscuro: 'Tema claro u oscuro', descanso: 'Descanso entre series', libras: 'Kilos o libras', compra: 'Lista de la compra', calorias: 'Objetivo de calorías', agua: 'Agua', imc: 'Más datos de tu peso',
    pecho: 'Buscar por músculo', diamante: 'Tu nivel de fuerza', fuerza: 'Tu nivel de fuerza', año: 'El resumen de tu año', imagen: 'Compartir un entreno', maraton: 'Mejores marcas y ritmos', actualizar: 'Buscar actualizaciones', rutina: 'Rutinas', recordatorio: 'Recordatorio para pesarte' };
  for (const [text, want] of Object.entries(cases)) assert.ok(names(text).slice(0, 2).includes(want), `«${text}» → ${names(text).slice(0, 3).join(' / ')} (esperaba ${want})`);
});

test('acentos, mayúsculas, plurales y palabras de relleno dan igual', () => {
  assert.equal(first('CÓMO VINCULAR HEVY'), 'Vincular Hevy');
  assert.equal(first('¿dónde están las zapatillas?'), 'Mis zapatillas');
  assert.equal(first('zapatilla'), 'Mis zapatillas');
  assert.equal(first('musculos'), 'Tus músculos');
  assert.ok(names('músculo').slice(0, 2).includes('Buscar por músculo'));
  assert.deepEqual(Find.words('Quiero ver mis pasos'), ['pasos']);
  assert.deepEqual(Find.words('de la'), ['de', 'la'], 'si todo es relleno, se busca tal cual');
});

test('con una letra mal también lo encuentra, y las palabras cortas no se confunden', () => {
  for (const [text, want] of [['zapatilas', 'Mis zapatillas'], ['helth conect', 'Vincular Health Connect'], ['hevi', 'Vincular Hevy'], ['zaptaillas', 'Mis zapatillas'], ['descnaso', 'Descanso entre series']]) assert.equal(first(text), want, text);
  assert.ok(!names('peso').includes('Pasos'), '«peso» no es «paso» mal escrito si ya hay aciertos');
  assert.deepEqual(names('xqz'), []);
});

test('escrito como suena también lo encuentra', () => {
  const cases = { zapatiyas: 'Mis zapatillas', kopia: 'Guardar una copia', bincular: 'Vincular Health Connect', rrutinas: 'Rutinas', hebi: 'Vincular Hevy' };
  for (const [text, want] of Object.entries(cases)) assert.equal(first(text), want, text);
  assert.ok(names('obgetibo').every(n => /objetivo/i.test(n)), names('obgetibo').join(' / '));
});

test('si ningún sitio tiene todas las palabras, vale lo que acierte más', () => {
  assert.equal(first('cambiar mi altura'), 'Edad, altura y actividad');
  assert.deepEqual(Find.search([{ t: 'Press banca' }, { t: 'Curl' }], 'banca inclinado', { strict: true }), []);
  assert.equal(Find.search([{ t: 'Press banca' }, { t: 'Curl' }], 'press ban', { strict: true }).length, 1, 'el principio de la palabra vale mientras escribes');
});

test('nombres sin repetir, con su sitio, y pocos accesos rápidos (Health Connect y Hevy, los primeros)', () => {
  assert.equal(new Set(DATA.map(x => x.t)).size, DATA.length);
  for (const x of DATA) assert.ok(x.t && x.w && x.k && x.go, x.t);
  const top = DATA.filter(x => x.top).map(x => x.t);
  assert.ok(top.length <= 9, `${top.length} accesos rápidos`);
  assert.deepEqual(top.slice(0, 2), ['Vincular Health Connect', 'Vincular Hevy']);
});

test('cada resultado lleva a una pestaña, vista o ajuste que existe', () => {
  for (const { t, go } of DATA) {
    const [path, id] = go.split('#'), [place, block] = path.split(':'), [tab, view] = place.split('/');
    assert.ok(html.includes(`id="tab-${tab}"`), `${t}: no hay pestaña ${tab}`);
    if (view) assert.ok(html.includes(`id="${tab === 'peso' ? 'peso' : 'gym'}-${view}"`), `${t}: no hay vista ${view}`);
    if (block) assert.ok(html.includes(`class="settings-block" id="settings-${block}"`), `${t}: no hay ajustes ${block}`);
    if (id) assert.ok([html, ...scripts].some(s => s.includes(`id="${id}"`)), `${t}: no existe #${id}`);
  }
});

test('cada página o menú que abre existe', () => {
  for (const { t, open } of DATA.filter(x => x.open)) {
    const [module, name] = open.split(':')[0].split('.');
    if (!name) { assert.ok(scripts.some(s => s.includes(`function ${module}(`)), `${t}: no existe ${module}()`); continue; }
    const file = scripts.find(s => s.includes(`window.${module} = `));
    assert.ok(file, `${t}: no existe ${module}`);
    assert.match(file, new RegExp(`\\b${name}\\b`), `${t}: ${module} no tiene ${name}`);
  }
});
