/* Prueba de humo · dieta y rutinas al tocarlas (tras v3.8.2). La usa tools/smoke.cjs, después de `dietFlow`
   (que deja una dieta con una opción de dos alimentos). Datos inventados.
   Dieta: cambiar la cantidad cambia las kcal del día · «Tipo de día» cambia el objetivo · borrar una opción.
   Rutinas: crear una a mano con dos ejercicios, reordenar, quitar una serie, guardar y verla en su página. */
'use strict';

module.exports = ({ ok, fail, checkWidth }) => {
  const closeAll = async page => {
    for (let i = 0; i < 5 && (await page.locator('.page.open, .sheet.open, #fs:not([hidden])').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };
  const tab = async (page, name) => { await closeAll(page); await page.click(`[data-tab="${name}"]`); await page.waitForTimeout(300); };
  // kcal del «Total del día» que se ve en pantalla (primer número del recuadro).
  const dayKcal = page => page.evaluate(() => {
    const t = document.querySelector('#tab-dieta .day-total')?.innerText || '';
    const m = t.replace(/\./g, '').match(/(\d+)\s*kcal/);
    return m ? Number(m[1]) : null;
  });

  async function quantityFlow(page) {
    await tab(page, 'dieta');
    const before = await dayKcal(page);
    await page.locator('[data-dt="edit-opt"]').first().click();
    await page.waitForTimeout(500);
    const qty = page.locator('.page.open .ing-qty').first();
    const old = Number((await qty.inputValue()).replace(',', '.'));
    await qty.fill(String(old * 2));
    await page.waitForTimeout(300);
    await closeAll(page);
    await page.waitForTimeout(300);
    const after = await dayKcal(page);
    if (before != null && after > before) ok(`dieta: doblar la cantidad de un alimento sube las kcal del día (${before} → ${after})`);
    else fail(`dieta: al cambiar la cantidad las kcal del día no cambian (${before} → ${after})`);
  }

  async function dayTypeFlow(page) {
    await page.evaluate(async () => {
      Object.assign(S, { sex: 'm', birth: '1990-05-04', height: 180, activity: 'moderada' });
      S.dietGoal = { train: { pct: 10, prot: 2, fat: 1 }, rest: { pct: -15, prot: 2, fat: 1 } };
      await saveSettings(); dietRenderAll();
    });
    const goalNow = () => page.evaluate(() => profileCalc().target?.kcal ?? null);
    await page.click('#day-seg [data-day="train"]'); await page.waitForTimeout(300);
    const train = await goalNow(), trainTxt = await page.locator('#tab-dieta').innerText();
    await page.click('#day-seg [data-day="rest"]'); await page.waitForTimeout(300);
    const rest = await goalNow(), restTxt = await page.locator('#tab-dieta').innerText();
    if (train > rest && trainTxt !== restTxt) ok(`dieta: «Tipo de día» cambia el objetivo (entreno ${Math.round(train)} kcal, descanso ${Math.round(rest)} kcal)`);
    else fail(`dieta: «Tipo de día» no cambia el objetivo (entreno ${train}, descanso ${rest})`);
    await page.click('#day-seg [data-day="auto"]'); await page.waitForTimeout(300);
  }

  async function removeOptionFlow(page) {
    const count = () => page.evaluate(async () => (await DB.all('diets')).reduce((n, d) => n + d.meals.reduce((a, m) => a + m.options.length, 0), 0));
    const before = await count();
    await page.locator('[data-dt="edit-opt"]').first().click();
    await page.waitForTimeout(500);
    await page.click('.page.open [data-o="menu"]');
    await page.waitForTimeout(300);
    await page.click('.sheet.open .action-item.danger');
    await page.click('#dialog-ok', { timeout: 4000 });
    await page.waitForTimeout(600);
    const after = await count();
    if (after === before - 1) ok(`dieta: «Borrar opción» la quita también de la base (${before} → ${after})`);
    else fail(`dieta: al borrar una opción quedan ${after} (había ${before})`);
    await checkWidth(page, 'pestaña Dieta tras borrar una opción');
  }

  async function dietMore(page) {
    await quantityFlow(page);
    await dayTypeFlow(page);
    await removeOptionFlow(page);
  }

  // Elige en el buscador el primer ejercicio que salga con ese texto.
  async function pick(page, text) {
    await page.fill('#pk-q', text);
    await page.waitForTimeout(300);
    await page.locator('#pk-list .pick-item:not(.create)').first().click();
    await page.waitForTimeout(200);
  }

  async function routineEditor(page) {
    await tab(page, 'entreno');
    await page.click('#gym-seg [data-view="rutinas"]');
    await page.click('#gym-rutinas [data-g="new"]');
    await page.waitForTimeout(400);
    await page.fill('#r-name', 'Rutina de prueba');
    await page.click('.page.open [data-r="add"]');
    await page.waitForTimeout(400);
    await pick(page, 'sentadilla');
    await pick(page, 'remo');
    await page.click('#pk-ok');
    await page.waitForTimeout(600);
    const names = () => page.locator('.page.open .r-ex .ex-head b').allInnerTexts();
    const first = await names();
    if (first.length !== 2) return fail(`rutinas: el editor tiene ${first.length} ejercicios (esperaba 2)`);
    await page.click('.page.open .r-ex >> nth=1 >> [data-r="up"]');
    const swapped = await names();
    const sets0 = Number(await page.locator('.page.open .r-ex >> nth=0 >> .stepper b').innerText());
    await page.click('.page.open .r-ex >> nth=0 >> [data-r="minus"]');
    await checkWidth(page, 'editor de rutina');
    await page.click('.page.open [data-r="save"]');
    await page.waitForTimeout(600);
    const saved = await page.evaluate(async () => {
      const r = (await DB.all('routines')).find(x => x.name === 'Rutina de prueba');
      return r && { names: r.exercises.map(e => exName(e.exId)), sets: r.exercises.map(e => e.sets.length) };
    });
    const good = saved && saved.names.join('|') === [first[1], first[0]].join('|') && swapped[0] === first[1] && saved.sets[0] === sets0 - 1;
    if (good) ok(`rutinas: creada a mano, reordenada (${saved.names.join(' → ')}) y con una serie menos; guardada en la base`);
    else fail(`rutinas: no se guardó como se editó (${JSON.stringify({ first, swapped, sets0, saved })})`);
    if (!saved) return;
    await page.locator('#gym-rutinas .routine', { hasText: 'Rutina de prueba' }).locator('h3').click();
    await page.waitForTimeout(500);
    const text = await page.locator('.page.open').innerText();
    if (saved.names.every(n => text.includes(n))) ok('rutinas: su página enseña los dos ejercicios'); else fail('rutinas: su página no enseña los dos ejercicios');
    await checkWidth(page, 'página de la rutina nueva');
    await closeAll(page);
  }

  return { dietMore, routineEditor };
};
