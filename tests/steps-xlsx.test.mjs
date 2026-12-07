// Tests del Excel de pasos (steps-xlsx.js, C44). Ejecutar con: npm test
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const Num = createRequire(import.meta.url)('../num.js');

const weight = await readFile(new URL('../weight-xlsx.js', import.meta.url), 'utf8');
const steps = await readFile(new URL('../steps-xlsx.js', import.meta.url), 'utf8');
function load() {
  const window = { Num }, ctx = vm.createContext({ window, Blob, TextEncoder, Date });
  vm.runInContext(weight, ctx); vm.runInContext(steps, ctx);
  return window;
}

test('filas: una por día con pasos, ordenadas, con objetivo y cumplido', () => {
  const rows = load().StepsXlsx.stepsRows({ '2026-01-03': 12000, '2026-01-01': 4000, '2026-01-02': 0, mal: 5 }, 10000);
  assert.equal(JSON.stringify(rows.map(r => [r.date, r.count, r.goal, r.done])), JSON.stringify([["2026-01-01", 4000, 10000, false], ["2026-01-03", 12000, 10000, true]]));
  assert.equal(rows[0].serial, 46023);                  // fecha real de Excel
});

test('hoja y gráfico de barras con los valores dentro', () => {
  const files = load().StepsXlsx.packageFiles({ '2026-01-01': 7342, '2026-01-02': 10000 }, 8000);
  const sheet = files['xl/worksheets/sheet1.xml'], chart = files['xl/charts/chart1.xml'];
  assert.match(sheet, /<t>Pasos<\/t>/); assert.match(sheet, /<t>Cumplido<\/t>/);
  assert.match(sheet, /<v>7342<\/v>/); assert.match(sheet, /<v>8000<\/v>/);
  assert.match(sheet, /<t>Sí<\/t>/); assert.match(sheet, /<t>No<\/t>/);
  assert.match(chart, /<c:barChart>/); assert.match(chart, /Pasos por día/);
  assert.match(files['xl/workbook.xml'], /sheet name="Pasos"/);
  assert.match(files['docProps/core.xml'], /Pasos de Tracking/);
});

test('crea un ZIP válido', async () => {
  const bytes = new Uint8Array(await load().StepsXlsx.create({ '2026-01-01': 5000 }, 10000).arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
});
