/* Prueba de humo: abre la app en un navegador de móvil y recorre lo básico.
   Detecta lo que los tests de lógica no ven: app colgada, errores en consola y pantallas más anchas que el móvil.
   Uso: npm run smoke   (necesita Playwright con Chromium; en GitHub Actions se instala solo)
   v3.16.0: se reparte en grupos que van a la vez, cada uno con su navegador limpio, y se prueba la página que se abre en el
   móvil (la que prepara sw.js, con los scripts juntos). `node tools/smoke.cjs . entreno` pasa solo ese grupo.
   Datos de entreno inventados: nunca se usan datos reales. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium, devices } = require('playwright');
const { startServer } = require('./smoke-server.cjs');
const { samples } = require('./smoke-base.cjs');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mM8c+bMfwAGgAL+K0oCUgAAAABJRU5ErkJggg==', 'base64');

/* Resultados de un grupo: se escriben juntos al acabar, para que no se mezclen con los de los demás. */
function reporter() {
  const lines = [], fails = [];
  return { lines, fails, ok: msg => lines.push(`  ✓ ${msg}`), fail: msg => { fails.push(msg); lines.push(`  ✗ ${msg}`); } };
}

const PHONE = { ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, locale: 'es-ES', timezoneId: 'Europe/Madrid' };   // a 360 px, el móvil estrecho más común

/* Todos los recorridos, con los mensajes del grupo que los pasa. Cada archivo puede usar lo de los anteriores; dos con el mismo
   nombre, no: uno taparía al otro y dejaría de probarse. */
function flows(report) {
  const all = { ...report, ...require('./smoke-base.cjs')(report) };
  for (const name of ['screens', 'diet-routines', 'home', 'links', 'actions', 'data', 'install', 'simple', 'hevy', 'progress']) {
    const more = require(`./smoke-${name}.cjs`)(all), twice = Object.keys(more).filter(k => k in all);
    if (twice.length) throw new Error(`smoke-${name}.cjs repite ${twice.join(', ')}`);
    Object.assign(all, more);
  }
  return all;
}

/* Grupos: el orden dentro de cada uno importa (unos pasos dejan datos para los siguientes). */
const GROUPS = {
  entreno: (f, files) => [
    ['identificadores', f.duplicateIds], ['importar Hevy', p => f.importHevy(p, files.csv)], ['pestañas', f.visitTabs], ['página de rutina', f.routinePageFlow],
    ['buscador de ejercicios', f.exercisePickerFlow], ['buscar por músculo', f.muscleSearchFlow], ['entreno', f.workoutFlow],
    ['plantillas y calentamiento', f.trainingExtrasFlow], ['terminar entreno', f.finishFlow], ['editor de rutinas', f.routineEditor],
  ],
  peso: (f, files) => [
    ['importar Hevy', p => f.importHevy(p, files.csv)], ['peso', f.weightFlow], ['dieta', f.dietFlow], ['dieta: cantidades, tipo de día y borrar', f.dietMore],
    ['editar y borrar peso', f.editWeightFlow], ['historial de peso largo', f.historyMoreFlow], ['tema', f.themeFlow],
  ],
  vincular: (f, files) => [
    ['importar Hevy', p => f.importHevy(p, files.csv)], ['fotos y correr', p => f.photosAndRunFlow(p, files.gpx)], ['ver más datos', f.moreFlow], ['carpeta de fotos y Health Connect', f.nativeSimFlow],
    ['carreras de Health Connect', f.healthRunsFlow], ['borrar lo de Health Connect', f.goneFlow], ['Hevy', f.hevyFlow], ['Hevy sin Pro', f.hevyTextFlow], ['Strong', f.strongFlow],
    ['Hevy: coincide con uno tuyo', f.clashFlow], ['rutina que falta', f.routineFlow], ['duración y ejercicios unidos', f.detailsFlow], ['terminar uno repetido', f.finishTwiceFlow], ['archivo que coincide', f.csvClashFlow], ['clave que coincide', f.keyClashFlow],
    ['menús de las copias', f.backupMenusFlow], ['copias de seguridad', f.dataFlow],
  ],
  inicio: (f, files) => [
    ['importar Hevy', p => f.importHevy(p, files.csv)], ['Inicio y pasos', f.homeFlow], ['un aviso a la vez', f.noticesFlow], ['fotos de ejercicios', f.exercisePhotosFlow], ['lupa', f.findFlow],
  ],
  progreso: (f, files) => [
    ['importar Hevy', p => f.importHevy(p, files.csv)], ['mientras entrenas', f.trainingScreenFlow], ['página de un entreno', f.workoutPageFlow], ['tus músculos', f.musclesFlow], ['un día en Inicio', f.homeDayFlow],
    ['carrera de prueba', p => f.photosAndRunFlow(p, files.gpx)], ['lista de Correr', f.runRowsFlow], ['tu año', f.yearFlow],
  ],
  instalada: f => [['instalada y sin conexión', f.installFlow]],
  android: f => [['pegar de Hevy en Android', f.nativePasteFlow], ['barras del móvil', f.barsFlow], ['copia automática', f.autoBackupFlow], ['copiar y abrir', f.copyOpenFlow]],
};

async function step(page, name, fn, { alive, fail }) {
  try { await fn(page); }
  catch (e) { fail(`${name}: ${String(e.message || e).split('\n')[0]}`); }
  if (!(await alive(page))) throw new Error(`la app se ha colgado durante «${name}»`);
}

async function runGroup(name, { browser, base, hits, files }) {
  const report = { ...reporter(), hits }, { ok, fail } = report, f = flows(report), t0 = Date.now(), installed = name === 'instalada';
  const ctx = await browser.newContext({ ...PHONE, serviceWorkers: installed ? 'allow' : 'block' });
  if (name === 'android') await ctx.addInitScript(f.androidMock);
  // Un cuadrado gris en lugar de cada trozo de mapa: la prueba no gasta el servidor de OpenStreetMap ni depende de internet.
  await ctx.route('https://tile.openstreetmap.org/**', route => route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: TILE }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => { if (!/a propósito/.test(e.message)) fail(`error en la página: ${e.message}`); });
  page.on('console', m => { if (m.type() === 'error') fail(`error en consola: ${m.text()}`); });
  try {
    await page.goto(installed ? `${base}suelta/` : base);
    await page.waitForFunction(() => typeof dbReady !== 'undefined' && dbReady, null, { timeout: 8000 }).catch(() => { throw new Error('la app se cuelga al abrirla'); });
    ok('la app abre y responde');
    for (const [title, fn] of GROUPS[name](f, files)) await step(page, title, fn, { ...f, fail });
  } catch (e) { fail(e.message); }
  await ctx.close();
  console.log(`\n${name} (${Math.round((Date.now() - t0) / 1000)} s)\n${report.lines.join('\n')}`);
  return report.fails;
}

async function run() {
  const only = process.argv[3] ? process.argv[3].split(',') : Object.keys(GROUPS);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tracking-smoke-')), files = { csv: path.join(tmp, 'hevy.csv'), gpx: path.join(tmp, 'ruta.gpx') };
  fs.writeFileSync(files.csv, samples.hevyCsv());
  fs.writeFileSync(files.gpx, samples.gpxSample());
  const server = await startServer(ROOT), browser = await chromium.launch();
  console.log(`Prueba de humo sobre ${ROOT}`);
  let fails = [];
  try { fails = (await Promise.all(only.map(name => runGroup(name, { browser, base: server.base, hits: server.hits, files })))).flat(); }
  finally { await browser.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(fails.length ? `\n✗ ${fails.length} problema(s)` : '\n✓ Todo bien');
  process.exit(fails.length ? 1 : 0);
}

run().catch(e => { console.error('✗', e.message); process.exit(1); });
