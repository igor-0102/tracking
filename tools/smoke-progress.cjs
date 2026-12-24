/* Prueba de humo · v3.19.0 · ver tu progreso: el descanso en una línea y el récord en su serie, la página de un entreno, «Tus
   músculos» con la fuerza, compartir como imagen, las miniaturas de Correr y «Tu año». La usa tools/smoke.cjs. Datos inventados. */
'use strict';

module.exports = ({ ok, fail, checkWidth, unnamedButtons }) => {
  const expect = (cond, good, bad) => (cond ? ok(good) : fail(bad || good));
  const closeAll = async page => {
    for (let i = 0; i < 6 && (await page.locator('.page.open, .sheet.open').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };
  const title = page => page.evaluate(() => [...document.querySelectorAll('.page.open .page-bar-title b')].pop()?.textContent || '');
  const top = '.page.open >> nth=-1';
  const look = async (page, where) => { await page.waitForTimeout(450); await checkWidth(page, where); await unnamedButtons(page, where); };

  /* Un press de banca de hoy, para que haya algo esta semana (lo importado es de junio). kg: lo que se levanta.
     De madrugada empieza a las 0:01 o 0:02: si cayera en ayer, un lunes ya sería de la semana pasada. */
  const addToday = (page, kg, minutes) => page.evaluate(async ([load, ago]) => {
    const ex = G.exercises.find(e => /press de banca/i.test(e.name)), from = Math.max(Date.now() - (ago + 60) * 60000, new Date().setHours(0, ago > 60 ? 1 : 2, 0, 0));
    const w = { id: uid(), title: 'Empuje de prueba', routineId: null, start: from, end: from + 3600000, notes: '', exercises: [{ exId: ex.id, notes: 'Bajar despacio', sets: [{ type: 'warmup', kg: 20, reps: 10 }, { type: 'normal', kg: load, reps: 8 }, { type: 'normal', kg: load, reps: 6 }] }] };
    await DB.put('workouts', w); G.workouts.push(w); gymDerive(); gymRenderAll();
    return w.id;
  }, [kg, minutes]);

  // Imagen para compartir: se dibuja de verdad (PNG de 1080 × 1350) y no lleva las notas.
  async function checkImage(page, where) {
    await page.waitForSelector('.page.open .share-box img', { timeout: 8000 });
    const size = await page.evaluate(async () => { const img = [...document.querySelectorAll('.share-box img')].pop(); await img.decode(); return [img.naturalWidth, img.naturalHeight].join('×'); });
    expect(size === '1080×1350' && await page.locator('[data-si="send"]:enabled').count() > 0, `${where}: imagen lista para compartir`, `${where}: la imagen mide ${size}`);
    await look(page, `${where}: compartir`);
  }

  /* Entreno en curso: el descanso ocupa una línea y el récord sale en su serie. */
  async function trainingScreenFlow(page) {
    await closeAll(page);
    await page.evaluate(() => { startWorkout({ from: [...G.workouts].reverse().find(w => w.exercises.some(e => /press de banca/i.test(exName(e.exId)))) }); });
    await page.waitForTimeout(500);
    await page.evaluate(() => { const s = G.active.exercises[0].sets[0]; s.type = 'normal'; s.kg = 300; s.reps = 5; saveActive(true); renderWk(); });
    await page.click('.ex-card >> nth=0 >> .set-chk >> nth=0'); await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const bar = document.getElementById('rest-bar'), middle = [...bar.querySelectorAll('.rest-row > *')].filter(b => b.offsetWidth).map(b => { const q = b.getBoundingClientRect(); return Math.round(q.top + q.height / 2); });
      return { shown: !bar.hidden, high: Math.round(bar.getBoundingClientRect().height), lines: Math.max(...middle) - Math.min(...middle) < 6, pr: document.querySelectorAll('.set-pr').length, head: document.querySelector('.ex-card .set-head, .ex-card .set-row')?.parentElement.textContent.includes('Última vez') };
    });
    expect(r.shown && r.lines && r.high < 80, `entreno: el descanso va en una línea (${r.high} px)`, `entreno: descanso ${JSON.stringify(r)}`);
    expect(r.pr === 1, 'entreno: el récord sale en su serie', `entreno: ${r.pr} series con récord`);
    expect(r.head, 'entreno: la columna dice «Última vez»');
    await look(page, 'entreno con descanso y récord');
    await page.evaluate(async () => { stopRest(); G.active = null; await saveActive(true); renderActiveBar(); });
    await closeAll(page);
  }

  /* La página de un entreno: músculos, números, frente a la vez anterior, ejercicios en una línea e imagen. */
  async function workoutPageFlow(page) {
    await closeAll(page);
    await addToday(page, 60, 300);
    const id = await addToday(page, 65, 20);
    await page.evaluate(x => openWorkoutDetail(x), id);
    await look(page, 'página de un entreno');
    const r = await page.evaluate(() => ({ body: document.querySelectorAll('.page.open .ws-card .mm [class*=" n"]').length, vs: document.querySelector('.page.open .ws-vs')?.textContent || '', tag: document.querySelector('.page.open .wx em')?.textContent || '', rows: document.querySelectorAll('.page.open .wx').length }));
    expect(r.body > 0 && /kg más .*que la vez anterior/.test(r.vs) && r.tag === '▲ 5 kg' && r.rows === 1, `entreno: dibujo, comparación y «${r.tag}»`, `página del entreno: ${JSON.stringify(r)}`);
    // Se guarda el dibujo que se convierte en foto, para leer lo que pone.
    await page.evaluate(() => { const real = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = function () { if (this.src.startsWith('data:image/svg')) window.__svg = decodeURIComponent(this.src); return real.call(this); }; });
    await page.click('.page.open [data-d="share"]');
    await checkImage(page, 'entreno');
    const svg = await page.evaluate(() => window.__svg || '');
    expect(svg.includes('Empuje de prueba') && !svg.includes('Bajar despacio'), 'entreno: la imagen lleva el nombre y no tus notas');
    await page.click('[data-si="text"]'); await page.waitForTimeout(400);
    expect(await page.locator('.sheet.open, .page.open textarea, .sheet.open textarea, .share-text').count() > 0, 'entreno: también se puede compartir en texto');
    await closeAll(page);
  }

  /* «Tus músculos»: desde Inicio, la semana, un grupo y las medallas. */
  async function musclesFlow(page) {
    await closeAll(page);
    await page.click('[data-tab="inicio"]'); await page.waitForTimeout(300);
    await page.click('#home-quick [data-muscles]', { timeout: 5000 });
    await look(page, 'Tus músculos');
    const painted = await page.locator('.mu-page .mm-card [class*=" n"]').count(), text = await page.locator('.mu-page .page-body').innerText();
    expect(await title(page) === 'Tus músculos' && painted > 0, 'Tus músculos: el dibujo pinta lo de esta semana', `Tus músculos: ${painted} zonas pintadas`);
    expect(!/te falta|objetivo|meta|recomend/i.test(text), 'Tus músculos: sin metas');
    await page.click('.mu-page [data-mu-group="Pecho"]');
    await look(page, 'Tus músculos: Pecho');
    expect(await title(page) === 'Pecho' && await page.locator(`.page.open [data-mu-ex]`).count() > 0, 'Tus músculos: cada grupo enseña tus ejercicios');
    await page.click('.page.open [data-mu-more]'); await page.waitForTimeout(400);
    expect(await page.locator('#muscle-search-results .muscle-exercise-row').count() > 2, 'Tus músculos: «Más ejercicios» abre el buscador con ese músculo');
    await page.evaluate(() => popLayer()); await page.waitForTimeout(350); await page.evaluate(() => popLayer()); await page.waitForTimeout(350);
    await strength(page);
    await closeAll(page);
  }
  async function strength(page) {
    const back = await page.evaluate(async () => { const old = S.sex; S.sex = null; if (!entries.length) { await DB.putEntry({ date: todayISO(), kg: 78 }); entries.push({ date: todayISO(), kg: 78 }); sortEntries(); renderAll(); } return old; });
    await page.click('.mu-page [data-mu-tab="strength"]'); await page.waitForTimeout(300);
    expect(await page.locator('.mu-page [data-goto="ajustes:profile"]').count() === 1, 'fuerza: si falta tu sexo, lleva a tu perfil');
    await page.evaluate(() => { S.sex = 'h'; });
    await page.click('.mu-page [data-mu-tab="week"]'); await page.click('.mu-page [data-mu-tab="strength"]');
    await look(page, 'Tus músculos: Fuerza');
    expect(await page.locator('.mu-page .lv-row .medal').count() > 0, 'fuerza: hay una medalla por músculo');
    await page.click('.mu-page .lv-row >> nth=0');
    await look(page, 'Fuerza: un músculo');
    expect(await page.locator('.page.open .lv-limits').first().locator('span').count() === 4, 'fuerza: dice los kilos de cada medalla');
    await page.evaluate(sex => { S.sex = sex; }, back);
  }

  /* Tocar un día de la semana en Inicio abre lo que hiciste. */
  async function homeDayFlow(page) {
    await closeAll(page);
    await page.click('[data-tab="inicio"]'); await page.waitForTimeout(300);
    const n = await page.evaluate(() => G.workouts.filter(w => localISO(w.start) === todayISO()).length);
    await page.click(`[data-home-day="${await page.evaluate(() => todayISO())}"]`); await page.waitForTimeout(500);
    const sheet = await page.locator('.sheet.open .action-item').count();
    expect(n > 1 ? sheet === n : await page.locator('.page.open .ws-card').count() === 1, 'Inicio: al tocar un día sale lo que hiciste', `Inicio: ese día tiene ${n} y salen ${sheet}`);
    return closeAll(page);
  }

  /* Correr: el dibujo en la lista y la imagen de una carrera. */
  async function runRowsFlow(page) {
    await closeAll(page);
    await page.click('[data-tab="entreno"]'); await page.click('#gym-seg [data-view="correr"]'); await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ rows: document.querySelectorAll('#gym-correr .rn').length, drawn: document.querySelectorAll('#gym-correr .rn-line, #gym-correr .rn-hr').length, pace: /\/km/.test(document.querySelector('#gym-correr .rn-time small')?.textContent || '') }));
    expect(r.rows > 0 && r.drawn > 0 && r.pace, `correr: ${r.drawn} de ${r.rows} con su dibujo, y el ritmo a la vista`, `correr: ${JSON.stringify(r)}`);
    await page.click('#gym-correr .rn >> nth=0'); await page.waitForTimeout(600);
    await page.click('.page.open [data-ra="share"]');
    await checkImage(page, 'carrera');
    await closeAll(page);
  }

  /* «Tu año»: la página, la imagen y el aviso de Inicio, que se quita y no vuelve. */
  async function yearFlow(page) {
    await closeAll(page);
    await page.click('[data-tab="entreno"]'); await page.click('#gym-seg [data-view="historial"]');
    expect(await page.locator('#gym-historial [data-yr]').count() === 1, 'Historial: lleva al resumen del año');
    await page.evaluate(() => { YearReviewUI.open(2026); });
    await look(page, 'Tu 2026');
    const r = await page.evaluate(() => ({ cells: document.querySelectorAll('.yr-page .yr-map rect').length, days: document.querySelector('.yr-page .yr-hero h2')?.textContent, facts: document.querySelectorAll('.yr-page .yr-grid .card').length }));
    expect(await title(page) === 'Tu 2026' && r.cells === 365 && r.facts > 0, `Tu 2026: ${r.days} y ${r.facts} cifras`, `Tu 2026: ${JSON.stringify(r)}`);
    await page.click('[data-yr-share]');
    await checkImage(page, 'Tu 2026');
    await closeAll(page);
    const notice = await page.evaluate(() => {
      const day = window.todayISO; S.yearSeen = 2025;
      window.todayISO = () => '2026-12-20';
      const first = YearReviewUI.homeHTML(), box = Object.assign(document.createElement('div'), { innerHTML: first }), hide = box.querySelector('[data-yr-hide]');
      document.body.append(box); if (hide) hide.click(); box.remove();
      const after = YearReviewUI.homeHTML(), days = new Set(G.workouts.filter(w => localISO(w.start).startsWith('2026')).map(w => localISO(w.start))).size;
      window.todayISO = day;
      return { first: /Tu 2026 en un vistazo/.test(first), after, days };
    });
    expect(notice.days < 10 ? !notice.first : notice.first && notice.after === '', 'Tu año: el aviso se quita y no vuelve', `Tu año: aviso ${JSON.stringify(notice)}`);
  }

  return { trainingScreenFlow, workoutPageFlow, musclesFlow, homeDayFlow, runRowsFlow, yearFlow };
};
