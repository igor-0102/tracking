/* Prueba del APK en un móvil Android virtual, antes de publicarlo (la lanza .github/workflows/android.yml).
   Uso: node tools/prueba-apk.cjs <Tracking.apk> <apk publicado> <carpeta con la web de esa versión>
   1) Recién instalada y sin internet: sale el aviso de «Sin conexión», lo único que lleva dentro el APK.
   2) Con la versión publicada y datos inventados: se actualiza primero la web y luego el APK, y no cambia ni un dato.
   3) Todo lo nativo contesta: avisos, pegar, Health Connect, GPS, archivos, compartir, widget e instalador.
   4) Sin internet abre igual. 5) La copia de Google devuelve los datos en un móvil nuevo.
   Deja las capturas y los registros en prueba-apk/. Datos inventados: nunca se usan datos reales. */
'use strict';
const fs = require('fs'), path = require('path');
const { PKG, adb, shell, tryShell, screenshot, topActivity, kilobytes, wait, eventually, startWeb, prepareDevice, until, open, stop } = require('./prueba-apk-base.cjs');

const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'prueba-apk'), VERSION = require('../package.json').version;
const HEALTH = ['READ_WEIGHT', 'READ_STEPS', 'READ_EXERCISE', 'READ_DISTANCE', 'READ_HEART_RATE', 'READ_TOTAL_CALORIES_BURNED', 'READ_ACTIVE_CALORIES_BURNED', 'READ_SPEED', 'READ_ELEVATION_GAINED',
  'READ_HEALTH_DATA_HISTORY', 'WRITE_WEIGHT', 'WRITE_EXERCISE', 'READ_HEALTH_DATA_IN_BACKGROUND'].map(p => `android.permission.health.${p}`);
const failures = [];
const ok = text => console.log(`✓ ${text}`);
const fail = text => { failures.push(text); console.log(`✗ ${text}`); };
const expect = (cond, good, bad) => (cond ? ok(good) : fail(bad || good));
const photo = name => { try { screenshot(path.join(OUT, `${name}.png`)); } catch (error) { console.log(`  (sin captura ${name}: ${error.message})`); } };
const appReady = app => until(app, "typeof dbReady !== 'undefined' && dbReady && document.querySelector('#home-quick').children.length", 'la app no termina de abrir');
const install = apk => adb('install', '-r', '-g', apk);

/* ---------- Se ejecuta dentro de la página ---------- */
/* Datos inventados: 200 pesos, 60 entrenos, 8 carreras con pulso y recorrido y una foto de progreso. */
async function seed() {
  const DAY = 864e5, now = Date.now(), at = days => now - days * DAY;
  await DB.putEntries(Array.from({ length: 200 }, (_, i) => ({ date: localISO(at(i)), kg: 80 + (i % 9) / 10 })));
  const press = findOrCreateExercise('Press de banca (Barra)').id, run = findOrCreateExercise('Correr'); run.muscle = 'Cardio';
  await DB.put('exercises', run);
  await DB.putMany('workouts', Array.from({ length: 60 }, (_, i) => ({ id: `w${i}`, title: 'Empuje', routineId: null, start: at(i * 3 + 1), end: at(i * 3 + 1) + 36e5, notes: 'Entreno inventado',
    exercises: [{ exId: press, notes: '', sets: [8, 7, 6].map(reps => ({ type: 'normal', kg: 60 + (i % 5) * 2.5, reps })) }] })));
  for (let i = 0; i < 8; i++) {
    const start = at(i * 4 + 2), sec = 1200, hr = [], speed = [], route = [];
    for (let s = 0; s <= sec; s += 2) { route.push([43.26 + s / 40000, -2.93 + Math.sin(s / 90) / 500, 20 + Math.sin(s / 60) * 5, start + s * 1000]); hr.push([start + s * 1000, 140 + (s % 30)]); speed.push([start + s * 1000, 2.8]); }
    const session = { id: `hc${i}`, type: 56, start, end: start + sec * 1000, title: '', app: 'com.sec.android.app.shealth', distanceM: 3360, avgHr: 150, maxHr: 170, kcal: 300, steps: 3000 };
    const act = HealthRuns.toActivity(session, { ...session, hr, speed, cad: [], dist: [], route, routeState: 'none', laps: [] }), s = RunSeries.summary(act, 75);
    await DB.put('workouts', { id: `run${i}`, title: 'Carrera', routineId: null, start, end: session.end, notes: '', source: 'health', exercises: [{ exId: run.id, notes: '', sets: [{ type: 'normal', kg: 0, reps: 0, km: s.km, sec: s.movingSec }] }] });
    await TracksStore.put({ id: `run${i}`, date: localISO(start), type: act.type, name: 'Carrera', start, end: session.end, points: Gpx.pack(act.points), series: act.series, summary: s, hc: act.hc });
  }
  await PhotosStore.put({ id: '2026-01-02-frente', date: '2026-01-02', posture: 'frente', blob: new Blob([new Uint8Array(150000).fill(7)], { type: 'image/jpeg' }), thumb: null, createdAt: 1 });
  Object.assign(S, { goal: 74, height: 178, notifAsked: true, seenVersion: APP_VERSION, stepsLog: { [localISO(now)]: 6543 } });
  await saveSettings();
  return true;
}

/* 30 MB en una foto: con ella la app no cabe en la copia de Google. */
async function hugePhoto() {
  const parts = Array.from({ length: 480 }, () => crypto.getRandomValues(new Uint8Array(65536)));
  await PhotosStore.put({ id: '2026-01-03-frente', date: '2026-01-03', posture: 'frente', blob: new Blob(parts), thumb: null, createdAt: 1 });
  S.goal = 71; await saveSettings();
}
/* Resumen de todo lo guardado: cuántas cosas hay en cada sitio y su huella. Las carreras se comparan sin compactar. */
async function contents() {
  const hash = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('');
  const done = req => new Promise((good, bad) => { req.onsuccess = () => good(req.result); req.onerror = () => bad(req.error); });
  const plain = v => (typeof v === 'string' && v[0] === '~' ? TrackPack.unpack(v) : v);
  const track = ({ pk, ...t }) => ({ ...t, points: plain(t.points), series: Object.fromEntries(Object.entries(t.series || {}).map(([k, v]) => [k, plain(v)])) });
  const out = { objetivo: S.goal, pasos: JSON.stringify(S.stepsLog) };
  for (const { name } of await indexedDB.databases()) {
    const db = await done(indexedDB.open(name));
    for (const store of db.objectStoreNames) {
      if (store === 'settings') continue;
      const all = await done(db.transaction(store).objectStore(store).getAll());
      out[`${name}/${store}`] = `${all.length} · ${await hash(JSON.stringify(store === 'tracks' ? all.map(track) : all, (key, v) => (v instanceof Blob ? v.size : v)))}`;
    }
    db.close();
  }
  return out;
}
const methods = () => Capacitor.PluginHeaders.flatMap(h => h.methods.map(m => `${h.name}.${m.name}`)).sort();
/* Llama a una función nativa; devuelve { value } (null si no contesta nada) o { error }. */
const native = (plugin, method, options) => Capacitor.nativePromise(plugin, method, options || {}).then(value => ({ value: value === undefined ? null : value }), error => ({ error: String((error && error.message) || error) }));

/* ---------- Medidas ---------- */
const SAVED = `/data/data/${PKG}/app_webview/Default/Service Worker`;
const sizes = () => ({ 'APK instalado (KB)': kilobytes(`/data/app/*/${PKG}-*`), 'datos de la app (KB)': kilobytes(`/data/data/${PKG}`), '  la web para abrir sin internet (KB)': kilobytes(`'${SAVED}'`), '  caché del navegador (KB)': kilobytes(`/data/data/${PKG}/cache`) });
/* Las fotos de ejercicios se bajan después de instalar: se espera a tenerlas todas para comparar lo mismo. */
async function photosSaved() {
  if (await caches.has('trk-ex-img-2')) return !!(await (await caches.open('trk-ex-img-2')).match('fotos/completas'));
  return (await caches.has('trk-ex-img-1')) && (await (await caches.open('trk-ex-img-1')).keys()).length >= ExerciseBank.files().length + ExerciseImages.files().length;   // hasta la 3.15.0
}
const allPhotos = app => until(app, photosSaved, 'fotos de ejercicios sin guardar', 90000).then(() => true, error => { console.log(`  (${error.message})`); return false; });
/* Una foto de cada zona de la lista. */
const photosShown = () => {
  const files = [...ExerciseImages.files(), ...ExerciseBank.files()], show = f => new Promise(done => Object.assign(new Image(), { onload() { done(this.naturalWidth > 0); }, onerror: () => done(false), src: f }));
  return Promise.all([0, 200, 700, files.length - 1].map(i => show(files[i]))).then(all => all.every(Boolean));
};
/* Cada caché tiene su carpeta: si hay más carpetas que cachés, quedan restos de otra versión. */
async function leftovers(app) {
  const names = await app.run('caches.keys()'), dirs = shell(`ls -d '${SAVED}'/CacheStorage/*/*/`).split('\n').filter(Boolean);
  expect(dirs.length === names.length, `web guardada: solo ${names.join(' y ')}`, `web guardada: ${names.join(' y ')}, pero hay ${dirs.length} carpetas:\n${shell(`du -k -d 3 '${SAVED}'`)}`);
}
/* Memoria de la app y de su navegador. */
function memory() {
  const list = (tryShell('dumpsys meminfo').split('Total PSS by process:')[1] || '').split('Total PSS by')[0];
  return Math.round([...list.matchAll(/([\d.,]+)K: (?:io\.github\.igor0102\.tracking|com\.google\.android\.webview:sandboxed)/g)].reduce((sum, m) => sum + +m[1].replace(/\D/g, ''), 0) / 1024);
}
const median = list => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
async function speed() {
  const first = [], loaded = [];
  for (let i = 0; i < 5; i++) {
    const app = await open(); await appReady(app); await wait(1500);
    first.push(app.ms); loaded.push(await app.run('Math.round(performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd)'));
    app.close();
  }
  return { 'abrir: ventana (ms)': median(first), 'abrir: página lista (ms)': median(loaded), 'memoria (MB)': memory() };
}

/* ---------- Pasos ---------- */
async function offlineNotice(apk, web) {
  web.online = false;
  install(apk);
  const app = await open();
  const title = await until(app, "(document.querySelector('h1') || {}).textContent", 'sin internet la primera vez');
  photo('1-sin-conexion');
  expect(title === 'Sin conexión', 'recién instalada y sin internet: sale el aviso', `recién instalada y sin internet: «${title}»`);
  web.online = true;
  await app.run("document.querySelector('button').click()");
  await appReady(app); await wait(3000);
  photo('2-recien-instalada');
  ok('al volver internet, «Reintentar» abre la app');
  app.close(); adb('uninstall', PKG);
}

async function published(apk, folder, web) {
  web.root = folder;
  install(apk);
  let app = await open(); await appReady(app);
  await until(app, 'navigator.serviceWorker.ready.then(r => !!r.active)', 'la versión publicada no se guarda en el móvil', 120000);
  await allPhotos(app);
  await app.run(seed); app.close();
  app = await open(); await appReady(app); await wait(8000);
  const before = { version: await app.run('APP_VERSION'), data: await app.run(contents), methods: await app.run(methods) };
  photo('3-publicada'); app.close();
  ok(`versión publicada ${before.version}: ${JSON.stringify(before.data)}`);
  return { ...before, speed: await speed(), sizes: sizes() };
}

/* ¿Lleva algún aviso esa hora (milisegundos)? Es la del reloj del entreno o la del final del descanso. */
const noticeAt = ms => shell('dumpsys notification --noredact').includes(String(ms));

const changed = (a, b) => Object.keys(a).filter(key => a[key] !== b[key]).map(key => `${key}: ${a[key]} → ${b[key]}`);

/* La web nueva llega antes que el APK nuevo: la app instalada tiene que seguir funcionando con ella. */
async function updateWeb(before, web) {
  web.root = ROOT;
  const app = await open(); await appReady(app);
  await app.run('navigator.serviceWorker.getRegistration().then(r => { r.update(); })');
  await until(app, "!document.querySelector('#update-banner').hidden", 'no sale el aviso de versión nueva', 120000);
  await app.run("document.querySelector('#update-btn').click()");
  await until(app, `typeof APP_VERSION !== 'undefined' && APP_VERSION === '${VERSION}' && typeof dbReady !== 'undefined' && dbReady`, `la web no se actualiza a ${VERSION}`);
  await wait(9000);                                            // las carreras se compactan a los 5 s y las fotos, a los 8
  const photos = await allPhotos(app), loose = await app.run("caches.has('trk-ex-img-1')");
  expect(photos && !loose, 'web nueva: las fotos de ejercicios pasan a paquetes', `web nueva: fotos completas ${photos}, siguen sueltas ${loose}`);
  const data = await app.run(contents), diff = changed(before.data, data), start = Date.now() - 6e5;
  await app.run(async ms => { await nativeCall('TrackingNative', 'workoutShow', { title: 'Entreno de prueba', text: '', sub: '', startMs: ms }); }, start);
  expect(noticeAt(start), 'web nueva con el APK publicado: el aviso del entreno lleva su hora');
  await app.run(native, 'TrackingNative', 'workoutClear');
  photo('4-web-nueva'); app.close();
  expect(!diff.length, `web nueva ${VERSION} con el APK publicado: los mismos datos`, `web nueva: han cambiado datos: ${diff.join(' · ')}`);
}

async function updateApk(apk, before) {
  install(apk);
  const app = await open(); await appReady(app); await wait(5000);
  const info = await app.run(native, 'App', 'getInfo'), diff = changed(before.data, await app.run(contents)), now = await app.run(methods);
  const lost = before.methods.filter(name => !now.includes(name));
  await leftovers(app);
  photo('5-apk-nuevo'); app.close();
  expect(info.value && info.value.version === VERSION, `APK actualizado a ${VERSION}`, `APK: ${JSON.stringify(info)}`);
  expect(!diff.length, 'APK nuevo: los mismos datos', `APK nuevo: han cambiado datos: ${diff.join(' · ')}`);
  expect(!lost.length, `${now.length} funciones nativas, ninguna perdida`, `faltan funciones nativas: ${lost.join(', ')}`);
  return { speed: await speed(), sizes: sizes() };
}

/* Lo que lee el widget: Android lo escribe un momento después. */
const saved = (name, text) => eventually(() => text.test(tryShell(`cat /data/data/${PKG}/shared_prefs/${name}.xml`)), 8);
/* Cada función nativa que usa la app, con lo que tiene que contestar. */
async function plugins(app) {
  const now = await app.run('Date.now()'), day = new Date(now).toISOString().slice(0, 10);   // con la hora del móvil
  const check = async (plugin, method, options, test) => {
    const r = await app.run(native, plugin, method, options);
    expect('value' in r && await test(r.value || {}), `${plugin}.${method}`, `${plugin}.${method}: ${JSON.stringify(r).slice(0, 300)}`);
  };
  await check('TrackingNative', 'requestNotifications', {}, r => r.granted === true);
  await check('TrackingNative', 'workoutShow', { title: 'Entreno de prueba', text: 'Serie 1', sub: '', startMs: now - 6e5, canCheck: true }, () => /Entreno de prueba/.test(shell('dumpsys notification --noredact')) && noticeAt(now - 6e5));
  await check('TrackingNative', 'workoutShow', { title: 'Descanso de prueba', text: '', sub: '', startMs: now - 6e5, restEndMs: now + 6e5 }, () => noticeAt(now + 6e5));
  await check('TrackingNative', 'workoutClear', {}, () => true);
  await check('TrackingNative', 'consumePendingChecks', {}, r => r.n === 0);
  await check('TrackingNative', 'consumeSharedFile', {}, () => true);
  await check('TrackingNative', 'openHevy', {}, r => r.opened === false);
  await check('TrackingNative', 'setWidget', { kg: '80,4 kg', sub: 'hoy' }, () => saved('tracking_native', /80,4 kg/));
  await app.run('navigator.clipboard.writeText("texto copiado")');
  await check('TrackingNative', 'readClipboard', {}, r => r.text === 'texto copiado');
  await check('TrackingNative', 'readClipboard', { auto: true }, r => r.text === 'texto copiado' && r.at > now - 6e5 && !r.skip);
  await check('PhotoFolder', 'current', {}, () => true);
  await check('ApkUpdater', 'canInstall', {}, r => typeof r.allowed === 'boolean');
  await check('Filesystem', 'writeFile', { path: 'prueba.txt', data: 'hola', directory: 'DATA', encoding: 'utf8' }, r => /prueba\.txt/.test(r.uri));
  await check('Filesystem', 'readFile', { path: 'prueba.txt', directory: 'DATA', encoding: 'utf8' }, r => r.data === 'hola');
  await check('Filesystem', 'deleteFile', { path: 'prueba.txt', directory: 'DATA' }, () => true);
  await check('LocalNotifications', 'schedule', { notifications: [{ id: 77, title: 'Aviso programado', body: 'Prueba', schedule: { at: new Date(await app.run('Date.now()') + 6000).toISOString(), allowWhileIdle: true } }] }, r => r.notifications.length === 1);
  await check('HealthBridge', 'status', {}, r => r.available && r.all && r.write);
  await check('HealthBridge', 'write', { weights: [{ date: day, kg: 80.4, time: now - 6e4 }], sessions: [{ id: 'x1', start: now - 72e5, end: now - 36e5, title: 'Empuje' }] }, r => r.written === 2);
  await check('HealthBridge', 'write', { delWeights: [day], delSessions: ['x1'] }, r => r.deleted === 2);
  await check('HealthBridge', 'read', { since: now - 30 * 864e5, types: {} }, r => [r.weights, r.steps, r.sessions].every(Array.isArray));
  await check('HealthBridge', 'hours', { date: day }, r => r.hours.length === 24);
  await check('HealthBridge', 'widgetSync', { count: 4321, goal: 9000, kg: 80, days: { [day]: 4321 } }, () => saved('steps_widget', /4321/));
}

/* Lo que necesita esperar o abre otra pantalla: aviso programado, GPS, widget, permisos de Health Connect y compartir. */
async function pluginsWithScreen(app) {
  expect(await eventually(() => /Aviso programado/.test(shell('dumpsys notification --noredact')), 25), 'el aviso programado sale a su hora', `el aviso programado no sale:\n${tryShell(`dumpsys alarm | grep -A3 ${PKG}`).slice(0, 1500)}`);
  tryShell('cmd location set-location-enabled true');
  await app.run(native, 'GpsBridge', 'start', { title: 'Prueba' });
  for (let i = 0; i < 8; i++) { adb('emu', 'geo', 'fix', String(-2.93 + i / 1000), '43.26'); await wait(1000); }
  const gps = await app.run(native, 'GpsBridge', 'points', { since: 0 });
  expect(gps.value && gps.value.running && gps.value.points.length > 0, `GPS: ${gps.value && gps.value.points && gps.value.points.length} puntos`, `GPS: ${JSON.stringify(gps).slice(0, 200)}`);
  const later = await app.run(native, 'GpsBridge', 'points', { since: Date.UTC(2100, 0, 1) });
  expect(later.value && later.value.points.length === 0, 'GPS: solo manda los puntos nuevos', `GPS, puntos nuevos: ${JSON.stringify(later).slice(0, 200)}`);
  await app.run(native, 'GpsBridge', 'stop');
  shell(`am broadcast -n ${PKG}/.StepsWidget -a ${PKG}.STEPS_REFRESH`);
  const work = () => tryShell('logcat -d -s WM-WorkerWrapper');
  expect(await eventually(() => /SUCCESS.*StepsWidgetWorker/.test(work()), 20), 'widget de pasos: el botón ⟳ pone en marcha la lectura en segundo plano', `widget de pasos: no se lee en segundo plano:\n${work().slice(-1500)}`);
  const asked = await Promise.race([app.run(native, 'HealthBridge', 'connectWrite'), wait(20000).then(() => ({ error: 'no vuelve' }))]);
  expect(asked.value && asked.value.write, 'permisos de Health Connect: va y vuelve', `permisos de Health Connect: ${JSON.stringify(asked).slice(0, 200)}`);
  await app.run('exportFile(); true'); await wait(4000);
  expect(/chooser|resolver/i.test(topActivity()), 'exportar la copia abre «Compartir»', `exportar la copia: ${topActivity()}`);
  photo('6-compartir'); shell('input keyevent 4'); await wait(1500);
}

async function installer(app, tag) {
  const bad = await app.run(native, 'ApkUpdater', 'install', { url: 'https://example.com/otra.apk' });
  expect(/no permitida/.test(bad.error), 'el instalador rechaza direcciones que no son de Tracking', `instalador: ${JSON.stringify(bad)}`);
  if (!tag) return;
  tryShell(`appops set ${PKG} REQUEST_INSTALL_PACKAGES allow`);
  const r = await app.run(native, 'ApkUpdater', 'install', { url: `https://github.com/igor-0102/tracking/releases/download/${tag}/Tracking.apk` }); await wait(4000);
  expect(r.value && r.value.started && /install/i.test(topActivity()), '«Actualizar» descarga el APK y abre el instalador', `«Actualizar»: ${JSON.stringify(r)} ${topActivity()}`);
  photo('7-instalador'); shell('input keyevent 4');
}

async function withoutInternet(web, before) {
  web.online = false;
  const app = await open(); await appReady(app); await wait(1500);
  const diff = changed(before.data, await app.run(contents));
  expect(await app.run(photosShown), 'sin internet: se ven las fotos de ejercicios');
  photo('8-sin-internet'); app.close();
  expect(!diff.length, 'sin internet: abre con todos los datos', `sin internet: ${diff.join(' · ')}`);
  web.online = true;
}

/* Copia de Google con el almacén de pruebas de Android: se hace la copia, se borra la app y se instala de nuevo. */
async function backupAndNewPhone(apk, prepare) {
  let app = await open(); await appReady(app); await app.run(prepare); await wait(500);
  shell('input keyevent 3'); await wait(4000); app.close();                       // al salir se escribe la copia automática
  const auto = kilobytes(`/data/data/${PKG}/files/tracking-auto.json`), result = shell(`bmgr backupnow ${PKG}`);
  expect(/with result: Success/.test(result) && auto > 0, `copia de Google hecha (copia automática: ${auto} KB)`, `copia de Google: ${auto} KB · ${result.replace(/\s+/g, ' ')}`);
  adb('uninstall', PKG); await wait(1000); install(apk); await wait(4000);
  app = await open(); await appReady(app); await wait(3000);
  return app;
}
async function googleBackup(apk, before) {
  shell('bmgr enable true'); shell('bmgr transport com.android.localtransport/.LocalTransport');
  shell("settings put secure backup_local_transport_parameters 'is_encrypted=true'");
  const all = await backupAndNewPhone(apk, 'S.goal = 73; saveSettings()'), diff = changed({ ...before.data, objetivo: 73 }, await all.run(contents));
  photo('9-movil-nuevo'); all.close();
  expect(!diff.length, 'móvil nuevo: vuelve todo, también la foto de progreso', `móvil nuevo: ${diff.join(' · ')}`);
  const some = await backupAndNewPhone(apk, hugePhoto);
  photo('10-movil-nuevo-sin-sitio');
  expect(await some.run("document.querySelector('#dialog-ok').offsetParent !== null"), 'si no cabe todo: el móvil nuevo ofrece recuperar los datos');
  await some.run("document.querySelector('#dialog-ok').click()"); await wait(4000);
  const got = await some.run('({ pesos: entries.length, entrenos: G.workouts.length, carreras: TracksStore.all().length, objetivo: S.goal })');
  some.close();
  expect(got.pesos === 200 && got.entrenos === 68 && got.carreras === 8 && got.objetivo === 71, `si no cabe todo: recupera ${JSON.stringify(got)}`);
}

/* Ningún cierre inesperado ni piezas que falten en el APK reducido. */
function crashes() {
  const log = adb('logcat', '-d', '-v', 'threadtime'), crash = tryShell('logcat -b crash -d');
  fs.writeFileSync(path.join(OUT, 'registro.txt'), log);
  const mine = crash.split('\n').filter(line => line.includes(PKG));
  expect(!mine.length, 'sin cierres inesperados', `la app se ha cerrado sola:\n${crash.slice(0, 4000)}`);
  const missing = [...new Set(log.split('\n').filter(line => /(ClassNotFound|NoSuchMethod|NoSuchField|NoClassDefFound|AbstractMethod)(Exception|Error)/.test(line) && /igor0102|capacitor|ionic|health|work/i.test(line)).map(line => line.slice(33, 260)))];
  if (missing.length) console.log(`  (en el registro) ${missing.slice(0, 12).join('\n  ')}`);
}

const table = (before, after) => { console.log('\nAntes → ahora en el móvil virtual:'); for (const part of ['sizes', 'speed']) for (const key of Object.keys(before[part])) console.log(`  ${key}: ${before[part][key]} → ${after[part][key]}`); };

async function main() {
  const [apk, oldApk, oldWeb] = process.argv.slice(2).map(p => path.resolve(p));
  fs.mkdirSync(OUT, { recursive: true });
  const web = await startWeb(ROOT);
  await prepareDevice(web);
  console.log(`Android ${shell('getprop ro.build.version.release')} · WebView ${(tryShell('dumpsys package com.google.android.webview').match(/versionName=(\S+)/) || [])[1]}`);
  await offlineNotice(apk, web);
  const before = await published(oldApk, oldWeb, web);
  await updateWeb(before, web);
  const after = await updateApk(apk, before);
  for (const p of HEALTH) tryShell(`pm grant ${PKG} ${p}`);
  const app = await open(); await appReady(app);
  await plugins(app); await pluginsWithScreen(app); await installer(app, process.env.PUBLICADA); app.close();
  await withoutInternet(web, before);
  await googleBackup(apk, before);
  crashes(); stop(); web.close(); table(before, after);
}

main().catch(error => { fail(error.stack || error.message); photo('fallo'); try { crashes(); } catch (e) { console.log(`  (sin registro: ${e.message})`); } })
  .finally(() => { console.log(failures.length ? `\n✗ ${failures.length} fallo(s)` : '\n✓ El APK funciona'); process.exit(failures.length ? 1 : 0); });
