import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const source = await readFile(new URL('../exercise-guide.js', import.meta.url), 'utf8');
const catalogSource = await readFile(new URL('../exercise-catalog.js', import.meta.url), 'utf8');
const bodyMapSource = await readFile(new URL('../body-map.js', import.meta.url), 'utf8');
function guideWindow() {
  const window = {};
  vm.runInNewContext(bodyMapSource, { window, globalThis: window });
  vm.runInNewContext(source, { window });
  return window;
}
function render(exercise, editable = false) {
  const window = guideWindow();
  return window.exerciseGuideHTML(exercise, editable);
}

test('la guía propia ofrece editar y favorito, la ficha temporal del catálogo no', () => {
  const exercise = { id: 'owned-1', name: 'Press banca', muscle: 'Pecho', fav: true, catalogId: 'catalog-1' };
  const own = render(exercise, true);
  assert.match(own, /data-guide-edit[^>]*>Editar mi guía/);
  assert.match(own, /data-ex-favorite[^>]*aria-pressed="true">★ Favorito/);
  assert.doesNotMatch(render(exercise), /data-guide-edit|data-ex-favorite/);
});

test('la guía resalta el grupo de un ejercicio conocido', () => {
  const html = render({ name: 'Press banca', muscle: 'Pecho' });
  assert.match(html, /class="mu on" d="[^"]+" data-region="pecho"/);
  assert.match(html, /Cómo hacerlo/);
  assert.match(html, /sin rebotar/);
});

test('la guía escapa el grupo muscular importado', () => {
  const html = render({ name: 'Ejercicio importado', muscle: '<img src=x onerror=alert(1)>' });
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img/);
});

test('espalda, tríceps y glúteos se muestran en la vista de espaldas (no se ilumina el pecho)', () => {
  const html = render({ name: 'Remo sentado con cable', muscle: 'Espalda' });
  assert.match(html, /class="mu on" d="[^"]+" data-region="dorsales"/);
  assert.match(html, /vista de espaldas/);
  assert.doesNotMatch(html, /class="mu on" d="[^"]+" data-region="pecho"/);
  assert.match(render({ name: 'Press banca', muscle: 'Pecho' }), /class="mu on" d="[^"]+" data-region="pecho"/);
});

test('un grupo muscular con un nombre raro (de una copia importada) no rompe la guía', () => {
  for (const muscle of ['constructor', 'toString', '__proto__', '(', '[']) {
    const html = render({ name: 'Ejercicio raro', muscle });
    assert.match(html, /Cómo hacerlo/);
  }
});

test('el catálogo local da instrucciones específicas y grupos secundarios para más de 35 ejercicios', () => {
  const window = guideWindow();
  assert.ok(window.GymExerciseGuide.count >= 35);
  for (const name of ['Remo sentado con cable', 'Jalón al pecho', 'Sentadilla', 'Peso muerto rumano', 'Curl femoral', 'Extensión de pierna', 'Aducción de cadera', 'Elevaciones laterales', 'Press de hombros', 'Tríceps en polea']) {
    const guide = window.GymExerciseGuide.find(name);
    assert.ok(guide && guide.setup && guide.move && guide.error, `falta explicación propia: ${name}`);
  }
});

test('cada ejercicio del catálogo local tiene instrucciones específicas completas', () => {
  const context = vm.createContext({ module: { exports: {} } });
  vm.runInContext(catalogSource, context);
  const window = guideWindow();
  const missing = context.module.exports.exercises.filter(exercise => {
    const guide = window.GymExerciseGuide.find(exercise.name);
    return !guide || !guide.setup || !guide.move || !guide.error;
  }).map(exercise => exercise.name);
  assert.equal(missing.length, 0, missing.join(', '));
});

test('la guía distingue el músculo secundario en el mapa y escapa los campos propios', () => {
  const html = render({ id: 'mine', name: 'Press banca', muscle: 'Pecho', guide: { primary: true, setup: '<script>x</script>', secondaryMuscles: ['Tríceps'] } });
  assert.match(html, /class="mu sec" d="[^"]+" data-region="triceps"/);
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});
