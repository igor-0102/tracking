/* Prueba de humo · pantallas (deuda técnica: tests de interfaz de peso, dieta y entreno, y de lo nuevo de 3.5).
   La usa tools/smoke.cjs. Cada función recorre una pantalla como lo haría el usuario y comprueba el resultado.
   Datos inventados; lo nativo (carpeta de fotos, Health Connect) se simula en el navegador. */
'use strict';

module.exports = ({ ok, fail, checkWidth }) => {
  const closeAll = async page => {
    for (let i = 0; i < 5 && (await page.locator('.page.open, .sheet.open, #fs:not([hidden])').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };
  const tab = async (page, name) => { await closeAll(page); await page.click(`[data-tab="${name}"]`); await page.waitForTimeout(300); };

  // Peso: añadir con el botón ＋, que salga en el resumen y que el gráfico se abra en grande.
  async function weightFlow(page) {
    await tab(page, 'peso');
    await page.click('#peso-seg [data-view="resumen"]');
    // El descanso del entreno en curso y los avisos tapan el botón ＋: se espera a que se quiten.
    if (await page.locator('#rest-bar [data-rest="skip"]:visible').count()) await page.click('#rest-bar [data-rest="skip"]');
    await page.waitForSelector('#toast', { state: 'hidden', timeout: 6000 });
    await page.click('#fab');
    await page.waitForTimeout(400);
    await page.fill('#add-kg', '77,7');
    await page.click('#add-save');
    await page.waitForTimeout(600);
    const txt = await page.locator('#summary').innerText();
    if (txt.includes('77,7')) ok('peso: el peso nuevo sale en el resumen'); else fail('peso: el peso guardado no sale en el resumen');
    await page.click('#chart');
    await page.waitForTimeout(500);
    if (await page.locator('#fs:not([hidden])').count()) ok('peso: el gráfico se abre en pantalla completa'); else fail('peso: el gráfico no se abre en grande');
    await checkWidth(page, 'gráfico en grande');
    await closeAll(page);
  }

  // Dieta: crear una dieta, una opción con un alimento buscado y otro creado a mano, y marcar el día como cumplido.
  async function dietFlow(page) {
    await tab(page, 'dieta');
    await page.click('[data-dt="new-diet"]');
    await page.fill('#pt-in', 'Dieta de prueba'); await page.click('#pt-ok'); await page.waitForTimeout(500);
    await page.locator('[data-dt="open-meal"]').first().click(); await page.waitForTimeout(600);   // vacía: va directa a añadir ingredientes
    await page.click('[data-o="add"]'); await page.waitForTimeout(400);
    await page.fill('#fd-q', 'arroz'); await page.waitForTimeout(400);
    await page.locator('#fd-list .food-main').first().click(); await page.waitForTimeout(400);
    await page.fill('#qt-in', '150'); await page.click('#qt-ok'); await page.waitForTimeout(500);
    await page.click('[data-o="add"]'); await page.waitForTimeout(400);
    await page.fill('#fd-q', 'Batido de prueba'); await page.click('#fd-new'); await page.waitForTimeout(500);
    for (const [k, v] of [['kcal', '120'], ['p', '20'], ['c', '5'], ['f', '2']]) await page.fill(`[data-cf="${k}"]`, v);
    await page.click('#cf-ok'); await page.waitForTimeout(600);
    await page.click('#qt-ok'); await page.waitForTimeout(500);
    const items = await page.locator('.page.open .ing').count();
    if (items === 2) ok('dieta: opción con un alimento buscado y otro creado a mano'); else fail(`dieta: la opción tiene ${items} ingredientes (esperaba 2)`);
    await checkWidth(page, 'editor de una opción');
    await closeAll(page);
    await page.locator('[data-dt="done-ok"]').first().click(); await page.waitForTimeout(500);
    const done = await page.evaluate(() => Object.values(Dt.log).some(l => l.ok && l.kcal > 0));
    if (done) ok('dieta: día marcado como cumplido'); else fail('dieta: no se guardó «dieta cumplida»');
    await checkWidth(page, 'pestaña Dieta');
  }

  // Entreno: rutinas de ejemplo y calentamiento en el entreno en curso.
  async function trainingExtrasFlow(page) {
    await tab(page, 'entreno');
    await page.click('#gym-seg [data-view="rutinas"]');
    const before = await page.evaluate(() => G.routines.length);
    await page.click('#gym-rutinas [data-g="new"]'); await page.waitForTimeout(400);
    await page.click('.action-item:has-text("Elegir una de ejemplo")'); await page.waitForTimeout(600);
    await page.click('.page.open [data-id="mancuernas-casa"]'); await page.waitForTimeout(400);
    await page.click('.page.open [data-tp="add"]'); await page.waitForTimeout(1200);
    const after = await page.evaluate(() => G.routines.length);
    if (after > before) ok(`rutinas de ejemplo: añadidas ${after - before} rutinas`); else fail('rutinas de ejemplo: no se añadió ninguna');
    await closeAll(page);
    if (!(await page.evaluate(() => !!G.active))) return ok('calentamiento: sin entreno en curso, se salta');
    await page.evaluate(() => openActive());
    await page.waitForTimeout(500);
    await page.click('.page.open [data-act="ex-menu"] >> nth=0'); await page.waitForTimeout(300);
    const item = page.locator('#sheet-gen .action-item:has-text("Añadir calentamiento")');
    if (!(await item.count())) { await closeAll(page); return ok('calentamiento: el primer ejercicio no lleva peso, se salta'); }
    await item.click(); await page.waitForTimeout(500);
    if (await page.locator('#dialog-ok:visible').count()) { await page.click('#dialog-ok'); await page.waitForTimeout(400); }
    const warm = await page.evaluate(() => G.active.exercises[0].sets.filter(s => s.type === 'warmup').length);
    if (warm > 0) ok(`calentamiento: ${warm} series añadidas`); else fail('calentamiento: no se añadió ninguna serie');
    await closeAll(page);
  }

  // Carpeta de fotos y Health Connect simulados (en el móvil los da la app de Android).
  async function nativeSimFlow(page) {
    await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = c.height = 20; c.getContext('2d').fillRect(0, 0, 20, 20);
      const data = c.toDataURL('image/jpeg').split(',')[1], m = { linked: false };
      window.__photoFolderMock = { current: () => ({ linked: m.linked, name: 'Camera' }), pick: () => { m.linked = true; return { linked: true }; }, unlink: () => ({}),
        list: () => ({ photos: [{ uri: 'content://x', name: 'IMG_1.jpg', date: '2026-01-10', size: 99 }] }), thumb: () => ({ data }), read: () => ({ data }), save: () => ({}), remove: () => ({}) };
      window.__healthMock = { status: () => ({ available: true, granted: ['w'], all: true }), connect: () => ({ granted: ['w'], all: true }),
        read: () => ({ weights: [{ time: Date.parse('2026-01-05T08:00:00'), kg: 81.2 }], steps: [], sessions: [] }) };
    });
    await tab(page, 'peso');
    await page.click('#peso-seg [data-view="resumen"]'); await page.waitForTimeout(100);   // las fotos se pintan al entrar
    await page.click('#peso-seg [data-view="fotos"]'); await page.waitForTimeout(500);
    await page.click('[data-folder="pick"]'); await page.waitForTimeout(800);
    const folder = await page.locator('#photos-gallery .photo-thumb span', { hasText: '📁' }).count();
    if (folder) ok('fotos: la carpeta del móvil (simulada) sale en la galería'); else fail('fotos: no salen las fotos de la carpeta');
    await page.evaluate(() => HealthUI.sync()); await page.waitForTimeout(800);
    const hc = await page.evaluate(() => entries.some(e => e.date === '2026-01-05' && e.kg === 81.2));
    if (hc) ok('Health Connect (simulado): el peso llega a la app'); else fail('Health Connect: no se guardó el peso');
    await tab(page, 'ajustes');
    await page.evaluate(() => { for (const id of ['settings-health', 'settings-apps']) document.getElementById(id).open = true; });
    await page.waitForTimeout(600);
    const links = await page.evaluate(() => ({ hc: !!document.querySelector('#health-box [data-health]'), folder: !!document.querySelector('#links-folder [data-folder]'), apps: document.querySelectorAll('#links-apps .row-btn').length }));
    if (links.hc && links.folder && links.apps >= 2) ok('Ajustes → Vincular: Health Connect, carpeta y otras apps');
    else fail(`Ajustes → Vincular, incompleto: ${JSON.stringify(links)}`);
    await checkWidth(page, 'Ajustes → Vincular');
    await page.evaluate(() => { delete window.__photoFolderMock; delete window.__healthMock; });
  }

  return { weightFlow, dietFlow, trainingExtrasFlow, nativeSimFlow };
};
