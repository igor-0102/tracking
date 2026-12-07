// Tests de text.js: escapar texto antes de meterlo en innerHTML (C61). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { esc } = createRequire(import.meta.url)('../text.js');

test('escapa los cinco caracteres peligrosos', () => {
  assert.equal(esc(`<b>"Tom" & 'Jerry'</b>`), '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
});
test('acepta números, null y undefined', () => {
  assert.equal(esc(5), '5');
  assert.equal(esc(0), '0');
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(''), '');
});
test('un nombre de ejercicio con <img onerror> no se ejecuta', () => {
  const out = esc(`Press <img src=x onerror='alert(1)'>`);
  assert.doesNotMatch(out, /[<>'"]/);
  assert.equal(out, 'Press &lt;img src=x onerror=&#39;alert(1)&#39;&gt;');
});
test('texto normal y tildes no cambian', () => {
  assert.equal(esc('Curl de bíceps · 3×10'), 'Curl de bíceps · 3×10');
});
