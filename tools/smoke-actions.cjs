/* Prueba de humo · v3.8.2: lo que se toca a diario, como lo haría el usuario. La usa tools/smoke.cjs.
   Terminar un entreno y que se guarde · editar, borrar y deshacer un peso · «Ver más» del historial de peso ·
   cambiar el tema en Ajustes. Datos inventados. */
'use strict';

module.exports = ({ ok, fail, checkWidth }) => {
  const closeAll = async page => {
    for (let i = 0; i < 5 && (await page.locator('.page.open, .sheet.open, #fs:not([hidden])').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };
  const tab = async (page, name) => { await closeAll(page); await page.click(`[data-tab="${name}"]`); await page.waitForTimeout(300); };
  const confirm = async page => { await page.click('#dialog-ok', { timeout: 4000 }); await page.waitForTimeout(500); };
  const quietToast = page => page.waitForSelector('#toast', { state: 'hidden', timeout: 8000 }).catch(() => {});

  // Entreno en curso → «Terminar» → se guarda en el historial y en la base.
  async function finishFlow(page) {
    await tab(page, 'entreno');
    if (!(await page.evaluate(() => !!G.active))) {
      await page.click('#gym-seg [data-view="rutinas"]');
      await page.click('.routine [data-g="start"] >> nth=0');
      await page.waitForTimeout(500);
      await page.click('.ex-card >> nth=0 >> .set-chk >> nth=0');
      await closeAll(page);
    }
    const before = await page.evaluate(async () => (await DB.all('workouts')).length);
    if (await page.locator('#rest-bar [data-rest="skip"]:visible').count()) await page.click('#rest-bar [data-rest="skip"]');
    await page.click('#active-bar');
    await page.waitForTimeout(500);
    await page.click('.page.open [data-act="wk-finish"]');
    await confirm(page);
    await page.waitForTimeout(500);
    const r = await page.evaluate(async () => ({ active: !!G.active, db: (await DB.all('workouts')).length, bar: !document.getElementById('active-bar').hidden }));
    if (!r.active && r.db === before + 1 && !r.bar) ok(`entreno: «Terminar» lo guarda (${before} → ${r.db}) y quita la barra de entreno en curso`);
    else fail(`entreno: al terminar no se guarda bien (${JSON.stringify(r)})`);
    if (await page.locator('.page.open').count()) await checkWidth(page, 'resumen del entreno terminado');
    await closeAll(page);
  }

  // Peso → Historial: editar un registro, borrarlo y deshacer el borrado.
  async function editWeightFlow(page) {
    await tab(page, 'peso');
    await page.click('#peso-seg [data-view="historial"]');
    await quietToast(page);
    const date = await page.locator('#history-list .hist-row >> nth=0').getAttribute('data-date');
    const kg = () => page.evaluate(d => (entries.find(e => e.date === d) || {}).kg ?? null, date);
    await page.click('#history-list .hist-row >> nth=0');
    await page.waitForTimeout(400);
    await page.fill('#add-kg', '78,4');
    await page.click('#add-save');
    await page.waitForTimeout(500);
    if (await page.locator('#dialog:not([hidden])').count()) await confirm(page);   // «¿Seguro? Es mucho cambio»
    if ((await kg()) === 78.4) ok('peso: editar un registro cambia el valor'); else fail(`peso: tras editar vale ${await kg()}`);
    await page.click(`#history-list .hist-row[data-date="${date}"]`);
    await page.waitForTimeout(400);
    await page.click('#add-delete');
    await page.waitForTimeout(500);
    const gone = (await kg()) === null;
    await page.click('#toast-action');
    await page.waitForTimeout(500);
    const back = (await kg()) === 78.4 && (await page.evaluate(async d => !!(await DB.allEntries()).find(e => e.date === d), date));
    if (gone && back) ok('peso: borrar y «Deshacer» devuelve el registro (también en la base)');
    else fail(`peso: borrar/deshacer falla (borrado: ${gone}, recuperado: ${back})`);
  }

  // Muchos pesos: el historial pinta por tandas y «Ver más» enseña el resto.
  async function historyMoreFlow(page) {
    await page.evaluate(async () => {
      const list = [];
      for (let i = 0; i < 260; i++) { const d = new Date(2020, 0, 1 + i); list.push({ date: localISO(d.getTime()), kg: 85 + (i % 9) / 10 }); }
      await DB.putEntries(list);
      entries = (await DB.allEntries()).filter(e => e && e.date); sortEntries(); renderAll();
    });
    await tab(page, 'peso');
    await page.click('#peso-seg [data-view="historial"]');
    const count = () => page.locator('#history-list .hist-row').count();
    const total = await page.evaluate(() => entries.length), first = await count();
    let clicks = 0;
    while (await page.locator('[data-hist-more]').count() && clicks < 10) { await page.click('[data-hist-more]'); clicks++; }
    const last = await count();
    if (first < total && last === total) ok(`peso: historial por tandas (${first} de ${total}) y «Ver más» enseña todo en ${clicks} ${clicks === 1 ? "toque" : "toques"}`);
    else fail(`peso: «Ver más» no enseña todo (${first} → ${last} de ${total})`);
    await checkWidth(page, 'historial de peso largo');
  }

  // Ajustes → Apariencia: el tema cambia al tocarlo y se guarda.
  async function themeFlow(page) {
    await tab(page, 'ajustes');
    await page.evaluate(() => document.querySelectorAll('#tab-ajustes details').forEach(d => { d.open = true; }));
    await page.click('[data-theme-opt="light"]');
    await page.waitForTimeout(300);
    const light = await page.evaluate(async () => [document.documentElement.dataset.theme, (await DB.getSettings()).theme]);
    await page.click('[data-theme-opt="dark"]');
    await page.waitForTimeout(300);
    const dark = await page.evaluate(() => document.documentElement.dataset.theme);
    if (light[0] === 'light' && light[1] === 'light' && dark === 'dark') ok('ajustes: el tema claro/oscuro cambia y se guarda');
    else fail(`ajustes: el tema no cambia bien (${JSON.stringify({ light, dark })})`);
  }

  return { finishFlow, editWeightFlow, historyMoreFlow, themeFlow };
};
