/* Prueba de humo · v3.16.0 · la app como queda en el móvil. La usa tools/smoke.cjs.
   1) Instalada (service worker de verdad): abre con un solo archivo de scripts, sin conexión y con las fotos de ejercicios, y
      si ese archivo se rompe abre con los scripts sueltos. 2) Dentro de la app de Android (simulada): copia automática y pegar de Hevy. Datos inventados. */
'use strict';

module.exports = ({ ok, fail, hits }) => {
  const expect = (cond, good, bad) => (cond ? ok(good) : fail(bad || good));
  const ready = page => page.waitForFunction(() => typeof dbReady !== 'undefined' && dbReady && document.querySelector('#home-quick').children.length, null, { timeout: 8000 });

  /* Guarda las fotos de ejercicios (la app lo pide sola a los 8 s) y espera a que estén todas. Devuelve cuántos archivos son. */
  const savePhotos = page => page.evaluate(async () => {
    navigator.serviceWorker.controller.postMessage('fotos');
    const c = await caches.open('trk-ex-img-2');
    for (let i = 0; i < 150 && !(await c.match('fotos/completas')); i++) await new Promise(done => setTimeout(done, 100));
    return (await c.match('fotos/completas')) ? (await c.keys()).length : 0;
  });
  const photosShown = page => page.evaluate(() => {
    const files = [...ExerciseImages.files(), ...ExerciseBank.files()], show = f => new Promise(done => Object.assign(new Image(), { onload() { done(this.naturalWidth > 0); }, onerror: () => done(false), src: f }));
    return Promise.all([0, 200, 700, files.length - 1].map(i => show(files[i]))).then(all => all.every(Boolean));
  });

  // Lo que pide la app al servidor. No cuentan las fotos ni lo que mira el navegador por su cuenta, a los pocos segundos, para ver
  // si hay versión nueva (sw.js y los dos archivos que carga): eso no pasa por la app ni lo corta el «sin conexión» simulado.
  const asked = () => hits(url => !/\/img\/|\/(sw|exercise-bank|exercise-images)\.js$/.test(url));

  async function installFlow(page) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    await page.reload(); await ready(page);
    const files = await page.evaluate(async () => (await (await caches.open((await caches.keys()).find(k => k.startsWith('tracking-')))).keys()).map(r => r.url.split('/').pop()));
    expect(await page.evaluate(() => window.APP_JUNTA && document.querySelectorAll('script[src]').length === 1), 'instalada: abre con un solo archivo de scripts');
    expect(files.length < 20 && !files.includes('gym.js'), `instalada: ${files.length} archivos guardados, sin repetir`, `instalada: guarda ${files.length} archivos: ${files.slice(0, 30)}`);
    const packs = await savePhotos(page);
    await page.context().setOffline(true);
    const before = asked();
    expect(packs > 0 && packs < 40 && await photosShown(page), `sin conexión: se ven las fotos de ejercicios (guardadas en ${packs} archivos)`, `fotos de ejercicios: ${packs} archivos o alguna no se ve sin conexión`);
    await page.reload(); await ready(page);
    const usda = await page.evaluate(() => new Promise(done => { const s = Object.assign(document.createElement('script'), { src: 'foods-usda.js', onload: () => done(window.FOODS_USDA.length), onerror: () => done(0) }); document.head.append(s); }));
    expect(usda > 5000 && asked() === before, 'sin conexión: abre y busca en la base completa de alimentos', `sin conexión: ${usda} alimentos, ${asked() - before} peticiones`);
    await page.evaluate(async () => {
      const c = await caches.open((await caches.keys()).find(k => k.startsWith('tracking-')));
      await c.put('app-junto.js', new Response(`throw new Error('roto a propósito');\n${await (await c.match('app-junto.js')).text()}`, { headers: { 'content-type': 'text/javascript' } }));
    });
    await page.reload(); await page.waitForURL(/sueltos/, { timeout: 8000 }); await ready(page);
    expect(await page.evaluate(() => document.querySelectorAll('script[src]').length > 100), 'si el archivo junto se rompe, abre con los scripts sueltos');
    await page.context().setOffline(false);
  }

  /* Lo que da la app de Android, simulado. Se ejecuta en la página antes que los scripts. */
  function androidMock() {
    const files = {}, calls = [];
    window.__android = { files, calls, clip: '' };
    const answers = { readClipboard: () => ({ text: window.__android.clip, at: window.__android.clipAt }), openHevy: () => ({ opened: true }), consumeLaunchAction: () => ({ action: null }), consumePendingChecks: () => ({ n: 0 }),
      writeFile: o => { files[o.path] = o.data; return { uri: o.path }; }, deleteFile: o => { delete files[o.path]; return {}; }, setStyle: o => { window.__android.bars = o.style; return {}; }, readFile: o => { if (!(o.path in files)) throw new Error('no existe'); return { data: files[o.path] }; } };
    const methods = ['requestNotifications', 'workoutShow', 'workoutClear', 'consumePendingChecks', 'consumeLaunchAction', 'consumeSharedFile', 'setWidget', 'readClipboard', 'openHevy'];
    window.Capacitor = { isNativePlatform: () => true, PluginHeaders: [{ name: 'TrackingNative', methods: methods.map(name => ({ name, rtype: 'promise' })) }, { name: 'SystemBars', methods: [{ name: 'setStyle', rtype: 'promise' }] }], addListener() {},
      nativePromise: async (plugin, method, options) => { calls.push(method); return answers[method] ? answers[method](options) : {}; } };
  }

  // Sale de la app y vuelve (el navegador de pruebas no puede esconderla de verdad).
  const leave = page => page.evaluate(async () => {
    const set = v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); Object.defineProperty(document, 'hidden', { value: v === 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
    set('hidden'); await new Promise(r => setTimeout(r, 300)); set('visible');
    return { writes: window.__android.calls.filter(c => c === 'writeFile').length, text: window.__android.files['tracking-auto.json'] };
  });

  async function autoBackupFlow(page) {
    await page.evaluate(async () => { await DB.putEntry({ date: '2026-01-02', kg: 80.4 }); entries.push({ date: '2026-01-02', kg: 80.4 }); });
    const early = await page.evaluate(() => window.__android.calls.filter(c => c === 'writeFile').length), first = await leave(page);
    const saved = JSON.parse(first.text || '{}');
    expect(early === 0 && first.writes === 1 && saved.app === 'tracking' && /^\d{4}-/.test(saved.exported) && saved.entries[0].kg === 80.4, 'Android: la copia automática se guarda al salir de la app', `Android: copia automática: ${JSON.stringify([early, first])}`);
    await page.evaluate(async () => { S.updateCheckAt = new Date().toISOString(); await saveSettings(); });
    expect((await leave(page)).writes === 1, 'Android: si no cambia nada, no se vuelve a escribir');
    await page.evaluate(async () => { S.goal = 75; await saveSettings(); });
    expect((await leave(page)).writes === 2, 'Android: al cambiar algo, sí');
    const back = await page.evaluate(async copy => {
      window.__ask = window.ask; window.ask = async () => true;
      await wipeAll();
      const empty = !entries.length && !('tracking-auto.json' in window.__android.files);
      window.__android.files['tracking-auto.json'] = copy;          // móvil nuevo: Android devuelve la copia de la cuenta de Google
      await offerAutoRestore();
      window.ask = window.__ask;
      return { empty, kg: entries.map(e => e.kg) };
    }, (await leave(page)).text);
    expect(back.empty && back.kg.join() === '80.4', 'Android: en un móvil nuevo se recupera', `Android: recuperar la copia: ${JSON.stringify(back)}`);
  }

  async function nativePasteFlow(page) {
    expect(await page.evaluate(() => !window.__android.calls.includes('readClipboard')), 'Android: no se lee lo copiado al abrir la app');
    await page.click('[data-tab="ajustes"]');
    await page.evaluate(() => { document.getElementById('settings-hevy').open = true; window.__android.clip = 'Prueba\nlunes, 5 de oct de 2026 a las 18:30\n\nSentadilla (Barra)\nSerie 1: 80.5 kg x 8\n\n@hevyapp\nhttps://hevy.com/workout/AbC'; });
    await page.click('#hevy-box [data-ht-paste]');
    await page.waitForSelector('#ht-min', { timeout: 5000 });
    await page.click('[data-ht="save"]');
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => G.workouts.some(w => w.source === 'hevy' && w.exercises[0].sets[0].kg === 80.5)), 'Android: pegar de Hevy con un toque');
  }

  // La hora y los botones de Android, con letras claras en el tema oscuro y oscuras en el claro.
  async function barsFlow(page) {
    const styles = [];
    for (const theme of ['light', 'dark']) { await page.evaluate(t => { S.theme = t; applyTheme(); }, theme); await page.waitForTimeout(100); styles.push(await page.evaluate(() => window.__android.bars)); }
    expect(styles.join() === 'LIGHT,DARK', 'Android: las barras del móvil siguen el tema de la app', `Android: barras ${styles.join()}`);
  }

  return { installFlow, androidMock, leave, autoBackupFlow, nativePasteFlow, barsFlow };
};
