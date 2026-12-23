/* Prueba de humo: abre la app en un navegador de móvil y recorre lo básico.
   Detecta lo que los tests de lógica no ven: app colgada, errores en consola y pantallas más anchas que el móvil.
   Uso: npm run smoke   (necesita Playwright con Chromium; en GitHub Actions se instala solo)
   Datos de entreno inventados: nunca se usan datos reales. */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const BASE = 'http://localhost:8766/';
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp' };
const fails = [];
const fail = msg => { fails.push(msg); console.log(`  ✗ ${msg}`); };
const ok = msg => console.log(`  ✓ ${msg}`);

function hevyCsv() {
  const head = 'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe';
  const plan = { Pierna: ['Sentadilla con barra', 'Curl de pierna sentado'], Pecho: ['Press de banca con barra', 'Tríceps en polea'], Espalda: ['Remo sentado con cable', 'Jalón al pecho en cable'] };
  const rows = [head];
  Object.entries(plan).forEach(([title, exercises], t) => {
    for (let week = 0; week < 3; week++) {
      const day = 1 + week * 7 + t;
      exercises.forEach((name, e) => {
        for (let s = 0; s < 3; s++) rows.push([title, `${day} jun 2026, 18:05`, `${day} jun 2026, 19:01`, '', name, '', '', s, 'normal', 40 + e * 10 + week * 2.5, 10 - s, '', '', ''].map(v => `"${v}"`).join(','));
      });
    }
  });
  return rows.join('\n');
}

// Un cuadrado gris en lugar de cada trozo de mapa: la prueba no gasta el servidor de OpenStreetMap ni depende de internet.
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mM8c+bMfwAGgAL+K0oCUgAAAABJRU5ErkJggg==', 'base64');
async function serve(ctx) {
  await ctx.route('https://tile.openstreetmap.org/**', route => route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: TILE }));
  await ctx.route(`${BASE}**`, route => {
    const file = new URL(route.request().url()).pathname.slice(1) || 'index.html';
    const full = path.join(ROOT, file);
    if (file.includes('..') || !fs.existsSync(full) || fs.statSync(full).isDirectory()) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[file.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(full) });
  });
}

async function alive(page) {
  const answer = await Promise.race([page.evaluate(() => 'ok'), new Promise(r => setTimeout(() => r('colgada'), 5000))]);
  return answer === 'ok';
}

// v3.8.1: botones o textos que se salen de la pantalla aunque la página no se haga más ancha (antes no se veía).
// No cuenta lo que está dentro de una fila que se desliza de lado (overflow-x auto o scroll), que es a propósito.
function cutOff(page) {
  return page.evaluate(W => [...document.querySelectorAll('button, a, input, .seg, h1, h2, h3')].filter(el => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.right <= W + 1 || r.left >= W) return false;
    if (getComputedStyle(el).visibility === 'hidden' || el.closest('[hidden], .sheet:not(.open), .page:not(.open)')) return false;
    for (let p = el.parentElement; p; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) return false;
    return true;
  }).slice(0, 3).map(el => `${el.tagName.toLowerCase()} «${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}»`), page.viewportSize().width);
}

async function checkWidth(page, where) {
  // Ancho de la pantalla según Playwright: en móvil innerWidth crece si algo se sale (la página «se aleja»).
  const screen = page.viewportSize().width, doc = await page.evaluate(() => document.documentElement.scrollWidth);
  if (doc > screen) return fail(`${where}: la página mide ${doc}px y la pantalla ${screen}px (se sale por la derecha)`);
  const cut = await cutOff(page);
  if (cut.length) fail(`${where}: se corta por la derecha: ${cut.join(' · ')}`);
  else ok(`${where}: cabe en la pantalla`);
}

async function importHevy(page, csvPath) {
  await page.setInputFiles('#file-input', csvPath);
  await page.click('[data-h="go"]', { timeout: 5000 });
  await page.waitForFunction(() => typeof G !== 'undefined' && G.workouts.length > 0, null, { timeout: 8000 });
  await page.waitForTimeout(600);
  const stuck = await page.locator('[data-h="go"]:visible').count();
  if (stuck) fail('importar Hevy: la pantalla de importación se queda abierta');
  else ok(`importar Hevy: ${await page.evaluate(() => G.workouts.length)} entrenos`);
}

// Accesibilidad (C28): todo botón visible debe tener nombre (texto, aria-label o title).
async function unnamedButtons(page, where) {
  const bad = await page.evaluate(() => [...document.querySelectorAll('button, [role="button"]')].filter(b => {
    const r = b.getBoundingClientRect();
    return r.width && r.height && !(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim();
  }).map(b => b.id || b.className || b.outerHTML.slice(0, 40)));
  if (bad.length) fail(`${where}: ${bad.length} botón(es) sin nombre: ${bad.slice(0, 3).join(', ')}`);
}

async function visitTabs(page) {
  for (const tab of ['peso', 'entreno', 'dieta', 'ajustes']) {
    await page.click(`[data-tab="${tab}"]`, { timeout: 5000 });
    await page.waitForTimeout(300);
    await checkWidth(page, `pestaña ${tab}`);
    await unnamedButtons(page, `pestaña ${tab}`);
  }
  await page.evaluate(() => document.querySelectorAll('#tab-ajustes details').forEach(d => { d.open = true; }));
  await page.waitForTimeout(300);
  await checkWidth(page, 'Ajustes con todo desplegado');
}

async function workoutFlow(page) {
  await page.click('[data-tab="entreno"]');
  await page.click('#gym-seg [data-view="historial"]', { timeout: 5000 });
  await page.fill('#hist-search', 'sin resultados xyz');
  await page.waitForTimeout(300);
  if (!(await page.locator('#gym-hist-list [data-wid]:visible').count())) ok('historial: el buscador filtra los entrenos');
  else fail('historial: el buscador no filtra');
  await page.fill('#hist-search', '');
  await page.waitForTimeout(300);
  await page.click('.wk-item >> nth=0', { timeout: 5000 });
  await page.waitForTimeout(500);
  await checkWidth(page, 'detalle de un entreno');
  await unnamedButtons(page, 'detalle de un entreno');
  await page.click('.page.open [data-d="back"]', { timeout: 5000 });
  await page.click('#gym-seg [data-view="rutinas"]', { timeout: 5000 });
  await page.click('.routine [data-g="start"] >> nth=0', { timeout: 5000 });
  await page.waitForTimeout(500);
  await page.click('.ex-card >> nth=0 >> .set-chk >> nth=0', { timeout: 5000 });
  await page.waitForTimeout(500);
  const done = await page.locator('.set-row.done').count();
  if (done < 1) fail('entreno: no se pudo marcar la primera serie');
  else ok('entreno: rutina empezada y primera serie marcada');
  await checkWidth(page, 'entreno en curso');
  await unnamedButtons(page, 'entreno en curso');
}

async function routinePageFlow(page) {
  await page.click('[data-tab="entreno"]');
  await page.click('#gym-seg [data-view="rutinas"]', { timeout: 5000 });
  await page.click('.routine h3 >> nth=0', { timeout: 5000 });
  await page.waitForTimeout(500);
  const sets = await page.locator('.page.open .det-set').count();
  if (!(await page.locator('.page.open [data-rp="start"]').count())) fail('rutina: al tocarla no se abre su página');
  else ok(`rutina: página abierta con ${sets} series de la última vez`);
  await checkWidth(page, 'página de una rutina');
  await page.click('.page.open [data-rp="back"]', { timeout: 5000 });
  await page.waitForTimeout(400);
}

async function exercisePickerFlow(page) {
  await page.click('[data-tab="entreno"]');
  await page.click('#gym-seg [data-view="ejercicios"]', { timeout: 5000 });
  await page.click('[data-newex]', { timeout: 5000 });
  await page.fill('#pk-q', 'triceps');
  await page.waitForTimeout(300);
  const rows = await page.locator('#pk-list .pick-item').count();
  if (rows < 2) fail(`buscador de ejercicios: «triceps» solo da ${rows} resultados`);
  else ok(`buscador de ejercicios: «triceps» da ${rows} resultados`);
  await checkWidth(page, 'buscador de ejercicios');
  await page.keyboard.press('Escape');
  await page.evaluate(() => typeof closeSheet === 'function' && closeSheet());
  await page.waitForTimeout(400);
}

async function duplicateIds(page) {
  const dups = await page.evaluate(() => {
    const seen = new Map();
    document.querySelectorAll('[id]').forEach(el => seen.set(el.id, (seen.get(el.id) || 0) + 1));
    return [...seen].filter(([, n]) => n > 1).map(([id]) => id);
  });
  if (dups.length) fail(`identificadores repetidos en la página: ${dups.join(', ')}`);
  else ok('sin identificadores repetidos');
}

async function muscleSearchFlow(page) {
  await page.click('[data-tab="entreno"]');
  await page.click('#gym-seg [data-view="buscar"]', { timeout: 5000 });
  await page.locator('#gym-buscar [data-region]:visible').first().click({ timeout: 5000 });
  await page.waitForTimeout(300);
  const rows = await page.locator('#muscle-search-results .muscle-exercise-row').count();
  if (rows < 2) fail(`buscar por músculo: al tocar una zona solo salen ${rows} ejercicios`);
  else ok(`buscar por músculo: al tocar una zona salen ${rows} ejercicios`);
  if (!(await page.locator('#muscle-selected [data-chip-region]').count())) fail('buscar por músculo: la zona elegida no sale como chip');
  else ok('buscar por músculo: la zona elegida sale como chip');
  await checkWidth(page, 'buscar por músculo');
}

function gpxSample() {
  const pts = Array.from({ length: 120 }, (_, i) => `<trkpt lat="${(43.26 + i * 0.0002).toFixed(5)}" lon="-2.93"><ele>${10 + (i % 20)}</ele><time>${new Date(Date.UTC(2026, 10, 1, 8, 0, i * 5)).toISOString()}</time></trkpt>`);
  return `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Prueba</name><type>running</type><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
}

async function photosAndRunFlow(page, gpxPath) {
  for (let i = 0; i < 3 && (await page.locator('.page.open').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(400); }
  await page.click('[data-tab="peso"]');
  await page.click('#peso-seg [data-view="fotos"]', { timeout: 5000 });
  await page.waitForTimeout(400);
  if (!(await page.locator('#photos-calendar .cal-grid').count())) fail('fotos: no sale el calendario');
  else ok('fotos: calendario visible');
  await checkWidth(page, 'pestaña Fotos');
  await page.click('[data-tab="entreno"]');
  await page.click('#gym-seg [data-view="correr"]', { timeout: 5000 });
  await page.setInputFiles('#run-file', gpxPath);
  await page.waitForSelector('.page.open .run-route', { timeout: 8000 });
  ok('correr: GPX importado y pantalla de la actividad abierta');
  await checkWidth(page, 'actividad con recorrido');
  await unnamedButtons(page, 'actividad con recorrido');
  await page.click('.page.open [data-ra="back"]');
  await page.waitForTimeout(400);
  await checkWidth(page, 'Entreno → Correr');
}

async function step(page, name, fn) {
  try { await fn(); }
  catch (e) { fail(`${name}: ${String(e.message || e).split('\n')[0]}`); }
  if (!(await alive(page))) throw new Error(`la app se ha colgado durante «${name}»`);
}

async function run() {
  const csvPath = path.join(require('os').tmpdir(), `tracking-smoke-${process.pid}.csv`);
  fs.writeFileSync(csvPath, hevyCsv());
  const gpxPath = csvPath.replace(/\.csv$/, '.gpx');
  fs.writeFileSync(gpxPath, gpxSample());
  const browser = await chromium.launch();
  // v3.8.1: a 360 px, el móvil estrecho más común: si cabe aquí, cabe en los más anchos.
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, locale: 'es-ES', timezoneId: 'Europe/Madrid' });
  await serve(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => fail(`error en la página: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') fail(`error en consola: ${m.text()}`); });
  console.log(`Prueba de humo sobre ${ROOT}`);
  try {
    await page.goto(BASE);
    await page.waitForTimeout(1000);
    if (!(await alive(page))) throw new Error('la app se cuelga al abrirla');
    ok('la app abre y responde');
    await step(page, 'identificadores', () => duplicateIds(page));
    await step(page, 'importar Hevy', () => importHevy(page, csvPath));
    await step(page, 'pestañas', () => visitTabs(page));
    await step(page, 'página de rutina', () => routinePageFlow(page));
    await step(page, 'buscador de ejercicios', () => exercisePickerFlow(page));
    await step(page, 'buscar por músculo', () => muscleSearchFlow(page));
    await step(page, 'entreno', () => workoutFlow(page));
    await step(page, 'fotos y correr', () => photosAndRunFlow(page, gpxPath));
    const screens = require('./smoke-screens.cjs')({ ok, fail, checkWidth });
    await step(page, 'entreno: plantillas y calentamiento', () => screens.trainingExtrasFlow(page));
    await step(page, 'peso', () => screens.weightFlow(page));
    await step(page, 'dieta', () => screens.dietFlow(page));
    const dr = require('./smoke-diet-routines.cjs')({ ok, fail, checkWidth });
    await step(page, 'dieta: cantidades, tipo de día y borrar', () => dr.dietMore(page));
    await step(page, 'editor de rutinas', () => dr.routineEditor(page));
    await step(page, 'carpeta de fotos y Health Connect', () => screens.nativeSimFlow(page));
    const home = require('./smoke-home.cjs')({ ok, fail, checkWidth, unnamedButtons });
    await step(page, 'Inicio y pasos', () => home.homeFlow(page));
    await step(page, 'fotos de ejercicios', () => home.exercisePhotosFlow(page));
    const links = require('./smoke-links.cjs')({ ok, fail, checkWidth, unnamedButtons });
    await step(page, 'carreras de Health Connect', () => links.healthRunsFlow(page));
    await step(page, 'Hevy', () => links.hevyFlow(page));
    await step(page, 'Hevy sin Pro', () => links.hevyTextFlow(page));
    await step(page, 'Strong', () => links.strongFlow(page));
    const acts = require('./smoke-actions.cjs')({ ok, fail, checkWidth });
    await step(page, 'terminar entreno', () => acts.finishFlow(page));
    await step(page, 'editar y borrar peso', () => acts.editWeightFlow(page));
    await step(page, 'historial de peso largo', () => acts.historyMoreFlow(page));
    await step(page, 'tema', () => acts.themeFlow(page));
    const data = require('./smoke-data.cjs')({ ok, fail });
    await step(page, 'copias de seguridad', () => data.dataFlow(page));
  } catch (e) {
    fail(e.message);
  } finally {
    await browser.close();
    fs.rmSync(csvPath, { force: true });
    fs.rmSync(gpxPath, { force: true });
  }
  console.log(fails.length ? `\n✗ ${fails.length} problema(s)` : '\n✓ Todo bien');
  process.exit(fails.length ? 1 : 0);
}

run();
