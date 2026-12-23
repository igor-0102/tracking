// La página con los scripts dentro que prepara el service worker al instalarse (sw.js, v3.14.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const self = { addEventListener() {}, clients: {}, ExerciseImages: { files: () => [] }, ExerciseBank: { files: () => [] } };
const context = vm.createContext({ self, importScripts() {}, caches: {}, location: { origin: '' }, URL, console });
vm.runInContext(`${read('sw.js')}\n;globalThis.join = joinScripts;`, context);

const html = read('index.html'), names = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);

test('todos los scripts quedan dentro, enteros y en el mismo orden', async () => {
  const out = await context.join(html, async url => read(url.slice(2)));
  assert.equal(/<script src=/.test(out), false);
  const inside = [...out.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).slice(-names.length);
  assert.equal(inside.length, names.length);
  inside.forEach((code, i) => { assert.equal(code, read(names[i]), names[i]); new vm.Script(code, { filename: names[i] }); });
});

test('si falta un archivo, se queda su etiqueta normal', async () => {
  const out = await context.join('<p>a</p><script src="x.js"></script><script src="y.js"></script>', async url => (url === './x.js' ? 'const s = "</script>";' : ''));
  assert.equal(out, '<p>a</p><script>const s = "<\\/script>";</script><script src="y.js"></script>');
});

test('ningún script lleva «<!--» ni «</script»: romperían la página al ir dentro', () => {
  assert.deepEqual(names.filter(f => /<!--|<\/script/i.test(read(f))), []);
});
