import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Num = createRequire(import.meta.url)('../num.js');

const source = await readFile(new URL('../weight-xlsx.js', import.meta.url), 'utf8');
function load() {
  const window = { Num };
  vm.runInNewContext(source, { window, Blob, TextEncoder, Date });
  return window;
}
async function workbook(entries) {
  return new Uint8Array(await load().createWeightWorkbook(entries).arrayBuffer());
}

test('genera un XLSX con hoja de pesos y gráfico', async () => {
  const bytes = await workbook([{ date: '2026-01-01', kg: 80.5 }, { date: '2026-01-02', kg: 80 }]);
  const zipText = new TextDecoder().decode(bytes);
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  assert.match(zipText, /xl\/charts\/chart1\.xml/);
  assert.match(zipText, /docProps\/core\.xml/);
  assert.match(zipText, /<v>80\.5<\/v>/);
  assert.match(zipText, /Progreso de peso/);
  assert.match(zipText, /Media 7 días/);
  assert.match(zipText, /<c:numCache>/);
});

test('las fechas son fechas reales de Excel', () => {
  const { excelDate } = load().WeightXlsx;
  assert.equal(excelDate('1900-03-01'), 61);
  assert.equal(excelDate('2026-01-01'), 46023);
});

test('ordena por fecha, calcula la media de 7 días naturales y el cambio', () => {
  const rows = load().WeightXlsx.weightRows([
    { date: '2026-01-09', kg: 78 }, { date: '2026-01-01', kg: 80 }, { date: '2026-01-02', kg: 79 },
    { date: 'mal', kg: 70 }, { date: '2026-01-03', kg: 'x' },
  ]);
  assert.deepEqual(rows.map(r => r.date), ['2026-01-01', '2026-01-02', '2026-01-09']);
  assert.deepEqual(rows.map(r => r.avg), [80, 79.5, 78]);
  assert.deepEqual(rows.map(r => r.change), [null, -1, -1]);
});

test('el XML de cada parte es válido aunque no haya datos raros', () => {
  const files = load().WeightXlsx.packageFiles([{ date: '2026-01-01', kg: 70 }]);
  for (const [name, content] of Object.entries(files)) {
    assert.ok(content.startsWith('<?xml'), `${name} sin cabecera XML`);
    assert.ok(!/undefined|NaN/.test(content), `${name} contiene undefined o NaN`);
  }
});
