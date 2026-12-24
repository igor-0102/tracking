/* Prueba de humo · v3.17.0 · encontrar las cosas y no verlas todas de golpe. La usa tools/smoke.cjs.
   Lupa en las cinco pestañas · un aviso a la vez en Inicio · «Ver más datos» de Peso y páginas de Correr · menús de las
   copias de seguridad · lo borrado que vino de Health Connect no vuelve solo. Datos inventados. */
'use strict';

module.exports = ({ ok, fail, checkWidth, unnamedButtons }) => {
  const expect = (cond, good, bad) => (cond ? ok(good) : fail(bad || good));
  const closeAll = async page => {
    for (let i = 0; i < 5 && (await page.locator('.page.open, .sheet.open').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };
  const title = page => page.evaluate(() => [...document.querySelectorAll('.page.open .page-bar-title b')].pop()?.textContent || '');

  // Escribe en la lupa y toca lo primero que sale (la lupa se cierra sola y abre lo pedido).
  async function find(page, text) {
    await page.click('#find-open');
    await page.fill('#find-q', text);
    await page.waitForTimeout(200);
    const first = await page.locator('[data-find="0"] .hist-date').first().innerText({ timeout: 3000 });
    await page.click('[data-find="0"]');
    await page.waitForFunction(() => !document.getElementById('find-q'), null, { timeout: 5000 });
    await page.waitForTimeout(500);
    return first.split('\n')[0];
  }

  async function findFlow(page) {
    await closeAll(page);
    const without = [];
    for (const tab of ['inicio', 'peso', 'entreno', 'dieta', 'ajustes']) {
      await page.click(`[data-tab="${tab}"]`); await page.waitForTimeout(150);
      if (!(await page.locator('#find-open:visible').count())) without.push(tab);
    }
    expect(!without.length, 'lupa: está en las cinco pestañas', `lupa: no sale en ${without.join(', ')}`);
    await page.click('#find-open');
    expect(await page.locator('[data-find]').count() >= 4, 'lupa: sin escribir nada salen accesos rápidos');
    await page.fill('#find-q', 'zzz qqq');
    expect(/No encuentro nada/.test(await page.locator('.find-page .page-body').innerText()), 'lupa: si no hay nada, lo dice');
    await page.fill('#find-q', 'pasos');
    await checkWidth(page, 'lupa con resultados');
    await unnamedButtons(page, 'lupa con resultados');
    await closeAll(page);
    const shoes = await find(page, 'zapatiyas');                     // escrito como suena
    expect(await title(page) === 'Mis zapatillas', `lupa: «zapatiyas» → ${shoes}`, `lupa: «zapatiyas» abre «${await title(page)}»`);
    await closeAll(page);
    const excel = await find(page, 'excel');
    expect(await page.locator('.sheet.open .action-item').count() >= 4, `lupa: «excel» → ${excel}`, 'lupa: «excel» no abre el menú de sacar datos');
    await closeAll(page);
    const hevy = await find(page, 'hevy');
    expect(await page.evaluate(() => document.getElementById('settings-hevy').open), `lupa: «hevy» → ${hevy}`, 'lupa: «hevy» no lleva a Ajustes → Hevy');
    const own = await page.evaluate(() => G.exercises[0].name), exercise = await find(page, own);
    expect(await title(page) === own, 'lupa: encuentra tus ejercicios', `lupa: «${own}» → ${exercise} abre «${await title(page)}»`);
    await closeAll(page);
    // Ningún destino apunta a algo que ya no existe.
    const broken = await page.evaluate(() => FIND_DATA.filter(x => (x.open && typeof x.open.split(':')[0].split('.').reduce((from, key) => from && from[key], window) !== 'function')
      || !document.getElementById(`tab-${x.go.split(/[/:#]/)[0]}`)).map(x => x.t));
    expect(!broken.length, 'lupa: todos los destinos existen', `lupa: destinos rotos: ${broken.join(', ')}`);
  }

  async function noticesFlow(page) {
    await closeAll(page);
    await page.evaluate(() => {
      window.__week = WeekSummary.show;
      WeekSummary.show = () => true;                                 // como si fuera lunes
      S.lastBackup = '2026-01-02'; S.backupNudgeHide = null; S.weekSummaryClosed = null;
    });
    await page.click('[data-tab="inicio"]');
    await page.evaluate(() => Home.renderNotices());
    const count = () => page.locator('#home-notices > .card').count(), more = page.locator('[data-home-notices]');
    const one = await count(), label = await more.innerText({ timeout: 3000 });
    await more.click();
    const all = await count();
    await more.click();
    expect(one === 1 && all > 1 && await count() === 1, `Inicio: un aviso a la vez y «${label}» enseña los ${all}`, `Inicio: avisos ${one} → ${all}`);
    const order = await page.evaluate(() => [...document.getElementById('tab-inicio').children].filter(el => el.offsetHeight).map(el => el.id));
    expect(order[1] === 'home-weight', 'Inicio: el peso va lo primero', `Inicio: orden ${order.join(', ')}`);
    await page.evaluate(() => { WeekSummary.show = window.__week; delete window.__week; Home.renderNotices(); });
  }

  // Lo que está detrás de «Ver más datos» y de cada línea: se abre, cabe y vuelve.
  async function moreFlow(page) {
    const visit = async (selector, want) => {
      await page.click(selector, { timeout: 5000 }); await page.waitForTimeout(500);
      const got = await title(page);
      if (got !== want) return fail(`«${want}»: se abre «${got}»`);
      await checkWidth(page, want);
      await unnamedButtons(page, want);
      return closeAll(page);
    };
    await closeAll(page);
    await page.evaluate(async () => { for (const [date, kg] of [['2026-02-01', 81], ['2026-02-15', 80.2]]) if (!entries.some(e => e.date === date)) { await DB.putEntry({ date, kg }); entries.push({ date, kg }); } sortEntries(); renderAll(); });
    await page.click('[data-tab="peso"]'); await page.click('#peso-seg [data-view="resumen"]');
    // El botón «＋ Añadir» flota abajo a la derecha: ni lo que falta para el objetivo ni «Ver más datos» pueden quedar debajo.
    const [text, button] = await page.evaluate(() => {
      const right = node => { const r = document.createRange(); r.selectNodeContents(node); return r.getBoundingClientRect().right; };
      const goal = S.goal; S.goal = 74; renderHome();
      const texts = [document.querySelector('#weight-goal h2'), document.querySelector('[data-weight-more] .hist-date').firstChild].map(right);
      S.goal = goal; renderHome();
      return [Math.max(...texts), document.getElementById('fab').getBoundingClientRect().left].map(Math.round);
    });
    expect(text > 0 && text < button, 'Peso: «＋ Añadir» no tapa lo que falta ni «Ver más datos»', `Peso: el texto llega a ${text} px y el botón empieza en ${button}`);
    await visit('[data-weight-more]', 'Más datos de tu peso');
    await page.click('[data-tab="entreno"]'); await page.click('#gym-seg [data-view="correr"]');
    await visit('[data-run-page="shoes"]', 'Mis zapatillas');
    if (await page.locator('[data-run-page="marks"]').count()) await visit('[data-run-page="marks"]', await page.locator('[data-run-page="marks"] .hist-date').evaluate(el => el.firstChild.textContent));
    await page.click('#gym-seg [data-view="rutinas"]');
  }

  async function backupMenusFlow(page) {
    await closeAll(page);
    await page.evaluate(() => openSettingsBlock('backup'));
    const rows = await page.locator('#settings-backup .row-btn:visible').count();
    expect(rows <= 5, `copias de seguridad: ${rows} botones a la vista`);
    const labels = {};
    for (const name of ['restore', 'data', 'photos']) {
      await page.click(`#settings-backup [data-backup="${name}"]`); await page.waitForTimeout(400);
      labels[name] = await page.locator('.sheet.open .action-item').count();
      await closeAll(page);
    }
    expect(labels.restore === 2 && labels.data === 5 && labels.photos === 2, 'copias de seguridad: recuperar, sacar datos y fotos abren su menú', `copias de seguridad: ${JSON.stringify(labels)}`);
    await page.click('#settings-backup [data-backup="data"]'); await page.waitForTimeout(300);
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 6000 }), page.click('.action-item:has-text("Entrenos a CSV")')]);
    expect(/\.csv$/.test(file.suggestedFilename()), `copias de seguridad: «Entrenos a CSV» guarda ${file.suggestedFilename()}`);
    await closeAll(page);
  }

  /* Un peso y una sesión de yoga de Health Connect: se borran aquí, no vuelven al leer otra vez y se pueden recuperar. */
  async function goneFlow(page) {
    await closeAll(page);
    const state = () => page.evaluate(() => [entries.some(e => e.date === '2026-01-07'), G.workouts.some(w => w.title === 'Yoga de prueba')].join());
    const read = async () => { await page.evaluate(() => HealthUI.sync({ quiet: true })); await page.waitForTimeout(300); return state(); };
    await page.evaluate(async () => {
      const start = Date.parse('2026-01-07T05:00:00Z');
      window.__healthMock = { status: () => ({ available: true, granted: ['w', 's'], all: true, history: true }), connect: () => ({ granted: ['w', 's'], all: true }), hours: () => ({ hours: Array(24).fill(0), origins: [] }),
        read: () => ({ weights: [{ time: start, kg: 79.6 }], steps: [], sessions: [{ id: 'smoke-yoga', type: 83, start, end: start + 36e5, title: 'Yoga de prueba', app: 'x' }] }) };
      Object.assign(S.health, { weight: true, sessions: true });
      await HealthUI.refresh();
    });
    const arrived = await read();
    await page.evaluate(() => deleteWithUndo('2026-01-07')); await page.waitForTimeout(300);
    await page.evaluate(() => openWorkoutDetail(G.workouts.find(w => w.title === 'Yoga de prueba').id)); await page.waitForTimeout(400);
    await page.click('.page.open [data-d="del"]'); await page.click('#dialog-ok', { timeout: 4000 }); await page.waitForTimeout(500);
    const after = await read();
    expect(arrived === 'true,true' && after === 'false,false', 'Health Connect: lo que borras aquí no vuelve a entrar', `Health Connect: llegan ${arrived} y tras borrar ${after}`);
    await page.evaluate(() => { openSettingsBlock('health'); document.querySelector('#health-box .more-box').open = true; });
    await page.click('[data-health="back"]', { timeout: 5000 }); await page.click('#dialog-ok', { timeout: 4000 });
    await page.waitForFunction(() => entries.some(e => e.date === '2026-01-07') && G.workouts.some(w => w.title === 'Yoga de prueba'), null, { timeout: 6000 }).catch(() => {});
    expect(await state() === 'true,true', 'Health Connect: «Recuperar lo que borré» lo trae otra vez', `Health Connect: recuperar deja ${await state()}`);
    await page.evaluate(() => { delete window.__healthMock; });
  }

  return { findFlow, noticesFlow, moreFlow, backupMenusFlow, goneFlow };
};
