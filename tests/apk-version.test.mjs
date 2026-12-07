// Tests del aviso de APK nuevo (apk-version.js). Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const A = createRequire(import.meta.url)('../apk-version.js');

test('compare ordena versiones por números, no por texto', () => {
  assert.equal(A.compare('3.10.0', '3.5.0'), 1);
  assert.equal(A.compare('2.5.2', '3.5.0'), -1);
  assert.equal(A.compare('3.5', '3.5.0'), 0);
});

test('needsUpdate: solo si el APK es más viejo y no cerraste el aviso', () => {
  assert.equal(A.needsUpdate('3.4.0', null, '3.5.0'), true);
  assert.equal(A.needsUpdate('3.5.0', null, '3.5.0'), false);
  assert.equal(A.needsUpdate('3.4.0', '3.5.0', '3.5.0'), false);
  assert.equal(A.needsUpdate('3.4.0', '3.4.0', '3.5.0'), true);
  assert.equal(A.needsUpdate(null, null, '3.5.0'), false);
});

const REL = { tag_name: 'apk-v3.11.0-36', assets: [{ name: 'Tracking.apk', size: 12400000, browser_download_url: 'https://github.com/igor-0102/tracking/releases/download/apk-v3.11.0-36/Tracking.apk' }] };

test('parseRelease saca versión, dirección y tamaño del APK', () => {
  assert.deepEqual(A.parseRelease(REL), { version: '3.11.0', url: REL.assets[0].browser_download_url, size: 12400000 });
});

test('parseRelease rechaza etiquetas raras, sin APK o de otro sitio', () => {
  assert.equal(A.parseRelease(null), null);
  assert.equal(A.parseRelease({ ...REL, tag_name: 'v3.11.0' }), null);
  assert.equal(A.parseRelease({ ...REL, assets: [] }), null);
  assert.equal(A.parseRelease({ ...REL, assets: [{ name: 'Tracking.apk', browser_download_url: 'https://otro.example/Tracking.apk' }] }), null);
});

test('dueCheck: una vez al día (y si el reloj va hacia atrás)', () => {
  const now = Date.UTC(2026, 11, 7, 12);
  assert.equal(A.dueCheck(null, now), true);
  assert.equal(A.dueCheck(now - 3600e3, now), false);
  assert.equal(A.dueCheck(now - 25 * 3600e3, now), true);
  assert.equal(A.dueCheck(now + 3600e3, now), true);
});

test('notice: ofrece la última publicada o la mínima, y respeta «Ahora no»', () => {
  const latest = { version: '3.11.0' };
  assert.deepEqual(A.notice('3.10.0', latest, null, '3.10.0'), { version: '3.11.0', required: false });
  assert.deepEqual(A.notice('3.9.0', latest, null, '3.10.0'), { version: '3.11.0', required: true });
  assert.deepEqual(A.notice('3.9.0', null, null, '3.10.0'), { version: '3.10.0', required: true });
  assert.equal(A.notice('3.11.0', latest, null, '3.10.0'), null);
  assert.equal(A.notice('3.10.0', latest, '3.11.0', '3.10.0'), null);
  assert.deepEqual(A.notice('3.10.0', { version: '3.12.0' }, '3.11.0', '3.10.0'), { version: '3.12.0', required: false });
  assert.equal(A.notice(null, latest, null, '3.10.0'), null);
});

test('mb escribe el tamaño en megas con coma', () => {
  assert.equal(A.mb(12400000), '11,8 MB');
  assert.equal(A.mb(0), '0,0 MB');
});
