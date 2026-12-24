/* Prueba de humo · v3.6.0: Inicio (velocímetro de pasos, sin dieta), página de pasos y fotos de ejercicios.
   La usa tools/smoke.cjs. Health Connect se simula en el navegador con datos inventados. */
'use strict';

module.exports = ({ ok, fail, checkWidth, unnamedButtons }) => {
  const closeAll = async page => {
    for (let i = 0; i < 5 && (await page.locator('.page.open, .sheet.open').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };

  async function homeFlow(page) {
    await closeAll(page);
    await page.evaluate(async () => {
      const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return localISO(d.getTime()); };
      window.__healthMock = { status: () => ({ available: true, granted: ['s'], all: true, history: true }), connect: () => ({ granted: ['s'], all: true }),
        connectHistory: () => ({ history: true }), hours: ({ date }) => ({ date, hours: Array.from({ length: 24 }, (_, h) => (h > 7 && h < 22 ? 400 : 0)), origins: ['com.sec.android.app.shealth'] }), read: () => ({ weights: [], sessions: [], steps: Array.from({ length: 20 }, (_, i) => ({ date: day(i), count: 3000 + i * 500 })) }) };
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
    await stepsExtras(page);
    await todayFresh(page);
    await rangeKeepsScroll(page);
    await page.click('.page.open [data-st-cal]');
    await page.waitForTimeout(400);
    if (await page.locator('.page.open .stc-legend').count()) ok('pasos: se abre el calendario'); else fail('pasos: no se abre el calendario');
    await checkWidth(page, 'calendario de pasos');
    if (unnamedButtons) await unnamedButtons(page, 'calendario de pasos');
    await calendarToHours(page);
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

  // v3.10.0 · tocar «Mes» o «Semana» no lleva la página arriba del todo.
  async function rangeKeepsScroll(page) {
    const before = await page.evaluate(() => {
      const body = document.querySelector('.page.open .page-body');
      document.querySelector('.page.open [data-st-range]').scrollIntoView({ block: 'center' });
      return body.scrollTop;
    });
    await page.click('.page.open [data-st-range] [data-r="30"]');
    await page.waitForTimeout(300);
    await page.click('.page.open [data-st-range] [data-r="7"]');
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => document.querySelector('.page.open .page-body').scrollTop);
    if (before > 100 && Math.abs(after - before) < 40) ok(`pasos: Semana/Mes no vuelve arriba (${before} → ${after} px)`);
    else fail(`pasos: Semana/Mes mueve la página (${before} → ${after} px)`);
  }

  // v3.9.0 · al volver a la app se leen los pasos de hoy (sin esperar 1 h) y tocar el widget no apila otra página.
  async function todayFresh(page) {
    const r = await page.evaluate(async () => {
      const today = todayISO(), pages = document.querySelectorAll('.page.open').length;
      window.__healthMock.read = () => ({ steps: [{ date: today, count: 12345 }] });
      document.dispatchEvent(new Event('visibilitychange'));
      await new Promise(ok => setTimeout(ok, 600));
      StepsPage.open();
      return { count: S.health.stepsToday.count, log: S.stepsLog[today], pages: document.querySelectorAll('.page.open').length - pages,
        shown: /12\.345/.test(document.querySelector('.page.open .gauge')?.textContent || '') };
    });
    if (r.count === 12345 && r.log === 12345 && r.shown) ok('pasos: al volver a la app se leen los de hoy al momento');
    else fail(`pasos: no se leen los de hoy al volver (${JSON.stringify(r)})`);
    if (r.pages === 0) ok('pasos: abrir la página otra vez no apila otra'); else fail('pasos: se apila otra página de pasos');
  }

  // v3.8.0 · C48 semana, C49 ritmo en Inicio, C50 logros (y C55 botones con nombre).
  async function stepsExtras(page) {
    await page.click('.page.open [data-st-more]');
    await page.waitForTimeout(400);
    if (await page.locator('.page.open .stw-legend').count()) ok('pasos: «Ver más datos» enseña la semana'); else fail('pasos: no sale «Esta semana»');
    await checkWidth(page, 'más datos de los pasos');
    if (unnamedButtons) await unnamedButtons(page, 'más datos de los pasos');
    await page.evaluate(() => popLayer());
    await page.waitForTimeout(400);
    const pace = await page.evaluate(() => document.querySelector('#home-pace')?.textContent || '');
    if (/otros días a esta hora/.test(pace)) ok(`Inicio: «${pace}»`); else fail(`Inicio: no compara con otros días a esta hora: «${pace}»`);
    if (unnamedButtons) await unnamedButtons(page, 'página de pasos');
    await page.click('.page.open [data-st-badges]');
    await page.waitForTimeout(400);
    const n = await page.locator('.page.open .badge').count();
    if (n >= 7) ok(`logros: ${n} insignias`); else fail(`logros: solo ${n} insignias`);
    await checkWidth(page, 'logros de pasos');
    if (unnamedButtons) await unnamedButtons(page, 'logros de pasos');
    await page.evaluate(() => popLayer());
    await page.waitForTimeout(400);
  }
  // C52 · del calendario a las horas de ese día.
  async function calendarToHours(page) {
    const day = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 2); return localISO(d.getTime()); });
    const cell = page.locator(`.page.open [data-stc-day="${day}"]`);
    if (!(await cell.count())) return ok('calendario → horas: el día de prueba es de otro mes (se salta)');
    await cell.click();
    await page.waitForTimeout(200);
    await page.click('.page.open [data-stc-hours]');
    await page.waitForTimeout(600);
    const title = await page.evaluate(() => document.querySelector('.page.open #st-day h2')?.textContent || '');
    if (title && !/^Hoy/.test(title)) ok(`calendario → horas: «${title}»`); else fail('calendario → horas: no enseña el día elegido');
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
