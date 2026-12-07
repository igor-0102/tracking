/* Prueba de humo · v3.6.0: Inicio (velocímetro de pasos, sin dieta), página de pasos y fotos de ejercicios.
   La usa tools/smoke.cjs. Health Connect se simula en el navegador con datos inventados. */
'use strict';

module.exports = ({ ok, fail, checkWidth }) => {
  const closeAll = async page => {
    for (let i = 0; i < 5 && (await page.locator('.page.open, .sheet.open').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };

  async function homeFlow(page) {
    await closeAll(page);
    await page.evaluate(async () => {
      const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return localISO(d.getTime()); };
      window.__healthMock = { status: () => ({ available: true, granted: ['s'], all: true, history: true }), connect: () => ({ granted: ['s'], all: true }),
        connectHistory: () => ({ history: true }), read: () => ({ weights: [], sessions: [], steps: Array.from({ length: 20 }, (_, i) => ({ date: day(i), count: 3000 + i * 500 })) }) };
      await HealthUI.refresh();
      await HealthUI.sync();
    });
    await page.waitForTimeout(800);
    await page.click('[data-tab="inicio"]');
    await page.waitForTimeout(500);
    if (await page.locator('#tab-inicio .gauge').count()) ok('Inicio: sale el velocímetro de pasos');
    else fail('Inicio: no sale el velocímetro de pasos');
    if (await page.locator('#home-diet').count()) fail('Inicio: todavía sale la dieta');
    const days = await page.evaluate(() => Object.keys(S.stepsLog || {}).length);
    if (days >= 20) ok(`pasos: ${days} días guardados`); else fail(`pasos: solo ${days} días guardados`);
    await checkWidth(page, 'Inicio');
    await page.click('[data-home-steps]');
    await page.waitForTimeout(500);
    if (await page.locator('.page.open .st-chart').count()) ok('pasos: se abre la página con el gráfico'); else fail('pasos: no se abre la página');
    await checkWidth(page, 'página de pasos');
    await page.click('.page.open [data-st-cal]');
    await page.waitForTimeout(400);
    if (await page.locator('.page.open .stc-legend').count()) ok('pasos: se abre el calendario'); else fail('pasos: no se abre el calendario');
    await checkWidth(page, 'calendario de pasos');
    await closeAll(page);
    // C46 · tema claro: Inicio y la página de pasos caben y el velocímetro sale.
    await page.evaluate(() => { S.theme = 'light'; applyTheme(); });
    await page.waitForTimeout(300);
    await checkWidth(page, 'Inicio en tema claro');
    await page.click('[data-home-steps]');
    await page.waitForTimeout(500);
    await checkWidth(page, 'página de pasos en tema claro');
    await closeAll(page);
    await page.evaluate(() => { S.theme = 'dark'; applyTheme(); });
    await page.evaluate(() => { delete window.__healthMock; });
  }

  async function exercisePhotosFlow(page) {
    await closeAll(page);
    const r = await page.evaluate(() => ({ total: G.exercises.length, missing: ExerciseThumb.missing().length }));
    if (r.missing === 0) ok(`fotos: los ${r.total} ejercicios importados tienen foto`);
    else fail(`fotos: ${r.missing} de ${r.total} ejercicios sin foto`);
    await page.click('[data-tab="ajustes"]');
    await page.evaluate(() => document.querySelectorAll('#tab-ajustes details').forEach(d => { d.open = true; }));
    await page.click('#set-ex-missing');
    await page.waitForTimeout(400);
    if (!(await page.locator('.page.open').count())) fail('fotos: no se abre «Fotos de los ejercicios»');
    await closeAll(page);
    const id = await page.evaluate(() => { const ex = G.exercises[0]; ExerciseBankPicker.open(ex.id); return ex.id; });
    await page.waitForTimeout(400);
    await page.fill('.page.open [data-bk-q]', 'curl');
    await page.waitForTimeout(300);
    const n = await page.locator('.page.open .bank-item').count();
    if (n > 3) ok(`banco de fotos: «curl» da ${n} fotos`); else fail(`banco de fotos: «curl» solo da ${n}`);
    await checkWidth(page, 'banco de fotos');
    await page.click('.page.open .bank-item >> nth=0');
    await page.waitForTimeout(400);
    const picked = await page.evaluate(i => !!(S.exImgPick || {})[i], id);
    if (picked) ok('banco de fotos: la foto elegida se guarda'); else fail('banco de fotos: no se guardó la foto elegida');
    await page.evaluate(i => ExerciseThumb.setPick(i, null), id);
    await closeAll(page);
  }

  return { homeFlow, exercisePhotosFlow };
};
