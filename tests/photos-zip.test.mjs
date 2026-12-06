// Tests del ZIP de fotos de progreso. Ejecutar con: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const Z = createRequire(import.meta.url)('../photos-zip.js');

test('nombres: una carpeta por año y vuelta atrás', () => {
  assert.equal(Z.zipName({ date: '2026-03-01', posture: 'frente' }), '2026/2026-03-01_frente.jpg');
  assert.deepEqual(Z.parseName('2026/2026-03-01_perfil.jpg'), { date: '2026-03-01', posture: 'perfil', id: '2026-03-01_perfil' });
  assert.deepEqual(Z.parseName('2025-12-31_ESPALDA.JPEG').posture, 'espalda');
  assert.equal(Z.parseName('2026/2026-02-30_frente.jpg'), null, 'fecha imposible');
  assert.equal(Z.parseName('2026/2026-03-01_lado.jpg'), null, 'postura desconocida');
  assert.equal(Z.parseName('foto.jpg'), null);
});
test('duplicados: mismo id y mismo tamaño', () => {
  const have = [{ id: '2026-03-01_frente', size: 100 }];
  assert.equal(Z.isDuplicate(have, { id: '2026-03-01_frente', size: 100 }), true);
  assert.equal(Z.isDuplicate(have, { id: '2026-03-01_frente', size: 120 }), false);
  assert.equal(Z.isDuplicate(have, { id: '2026-03-02_frente', size: 100 }), false);
});
test('CRC-32 conocido', () => {
  assert.equal(Z.crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});
test('crear y leer un ZIP da los mismos archivos', () => {
  const files = [{ name: '2026/2026-03-01_frente.jpg', data: new Uint8Array([1, 2, 3, 255]) }, { name: '2025/2025-01-02_perfil.jpg', data: new Uint8Array(1000).fill(7) }];
  const back = Z.readZip(Z.buildZip(files));
  assert.deepEqual(back.map(f => [f.name, f.method, f.size, [...f.data.slice(0, 4)]]), [
    ['2026/2026-03-01_frente.jpg', 0, 4, [1, 2, 3, 255]], ['2025/2025-01-02_perfil.jpg', 0, 1000, [7, 7, 7, 7]]]);
  assert.throws(() => Z.readZip(new Uint8Array(30)), /ZIP/);
});
test('el ZIP lo abre una herramienta estándar (unzip -t), si está instalada', t => {
  const dir = mkdtempSync(join(tmpdir(), 'ph-zip-'));
  try {
    const f = join(dir, 'f.zip');
    writeFileSync(f, Z.buildZip([{ name: '2026/2026-03-01_frente.jpg', data: new Uint8Array([9, 8, 7]) }]));
    try { execFileSync('unzip', ['-v'], { stdio: 'ignore' }); } catch (error) { t.skip('unzip no está instalado'); return; }
    assert.match(execFileSync('unzip', ['-t', f]).toString(), /No errors/);
    assert.ok(readFileSync(f).length > 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
