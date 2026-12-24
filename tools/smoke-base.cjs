/* Prueba de humo · lo básico: comprobaciones que usan todas las pantallas (ancho, botones con nombre) y el recorrido por
   entreno, fotos y correr. La usa tools/smoke.cjs. Datos inventados: nunca se usan datos reales. */
'use strict';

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

function gpxSample() {
  const pts = Array.from({ length: 120 }, (_, i) => `<trkpt lat="${(43.26 + i * 0.0002).toFixed(5)}" lon="-2.93"><ele>${10 + (i % 20)}</ele><time>${new Date(Date.UTC(2026, 10, 1, 8, 0, i * 5)).toISOString()}</time></trkpt>`);
  return `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Prueba</name><type>running</type><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
}

module.exports = ({ ok, fail }) => {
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
    await page.click('#gym-hist-list [data-wid] >> nth=0', { timeout: 5000 });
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
    await page.click('#gym-rutinas [data-g="open"] >> nth=0', { timeout: 5000 });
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
    await page.click('#gym-seg [data-view="ejercicios"]', { timeout: 5000 });
    await page.click('[data-muscle-open]', { timeout: 5000 });
    await page.locator('.page.open [data-region]:visible').first().click({ timeout: 5000 });
    await page.waitForTimeout(300);
    const rows = await page.locator('#muscle-search-results .muscle-exercise-row').count();
    if (rows < 2) fail(`buscar por músculo: al tocar una zona solo salen ${rows} ejercicios`);
    else ok(`buscar por músculo: al tocar una zona salen ${rows} ejercicios`);
    if (!(await page.locator('#muscle-selected [data-chip-region]').count())) fail('buscar por músculo: la zona elegida no sale como chip');
    else ok('buscar por músculo: la zona elegida sale como chip');
    await checkWidth(page, 'buscar por músculo');
    await page.evaluate(() => popLayer());
    await page.waitForTimeout(400);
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

  return { alive, checkWidth, unnamedButtons, importHevy, visitTabs, workoutFlow, routinePageFlow, exercisePickerFlow, duplicateIds, muscleSearchFlow, photosAndRunFlow };
};
module.exports.samples = { hevyCsv, gpxSample };
