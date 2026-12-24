/* Prueba de humo · v3.8.2: que nunca se pierdan datos. La usa tools/smoke.cjs al final de un grupo, con los datos de las demás pruebas (los que falten se añaden aquí).
   1) Copia JSON → borrar todo → importar la copia: todo vuelve igual (pesos, entrenos, rutinas, ejercicios, dietas,
      medidas, pasos, recorridos y el perfil, también el objetivo de dieta). 2) Copias de versiones antiguas se abren sin
   errores y se suman a lo que hay. Datos inventados: nunca se usan datos reales. */
'use strict';

module.exports = ({ ok, fail }) => {
  // Recuento de todo lo que hay guardado (en memoria y en la base del móvil).
  const summary = page => page.evaluate(async () => ({
    pesos: (await DB.allEntries()).length, entrenos: (await DB.all('workouts')).length, rutinas: (await DB.all('routines')).length,
    ejercicios: (await DB.all('exercises')).length, dietas: (await DB.all('diets')).length, alimentos: (await DB.all('foods')).length,
    medidas: (await DB.all('measures')).length, pasos: Object.keys(S.stepsLog || {}).length, recorridos: (window.TracksStore?.all() || []).length,
    perfil: JSON.stringify([S.sex, S.height, S.birth, S.activity, S.goal, S.stepsGoal, S.dietGoal]),
    nuevos: JSON.stringify([S.waterLog, S.shopDone, S.deloadHideUntil, S.backupNudgeHide]),   // v3.12.0
  }));

  async function roundTrip(page) {
    await page.evaluate(async () => {
      window.__askBackup = window.ask;
      window.ask = async () => true;                         // acepta los avisos («¿Borrar todo?», «Importar copia»)
      S.sex = 'm'; S.height = 181; S.birth = '1990-05-04'; S.activity = 'moderada'; S.stepsGoal = 8000;
      S.dietGoal = { train: { pct: 10, prot: 2.2, fat: 0.9 }, rest: { pct: -15, prot: 2, fat: 1 } };
      S.waterLog = { [todayISO()]: 5 }; S.shopDone = { d1: { sig: '7|a', keys: ['k'] } }; S.deloadHideUntil = '2099-01-01'; S.backupNudgeHide = '2099-01-02';
      await saveSettings();
      await bodyImportBackup({ measures: [{ id: '2026-01-10', date: '2026-01-10', v: { cintura: 84 } }] });
      await dietImportBackup({ diets: [{ id: 'd1', name: 'Dieta', meals: [{ id: 'm1', name: 'Comida', options: [{ id: 'o1', items: [] }] }] }], customFoods: [{ id: 'f1', name: 'Batido', per100: { kcal: 120, p: 20, c: 5, f: 2 } }], dietLog: {} });
      S.stepsLog = { '2026-01-09': 9000, '2026-01-10': 7000, ...(S.stepsLog || {}) };
    });
    const before = await summary(page);
    const text = await page.evaluate(() => JSON.stringify(backupData()));
    await page.evaluate(() => wipeAll());
    await page.waitForTimeout(300);
    const empty = await summary(page);
    if (empty.pesos || empty.entrenos || empty.rutinas || empty.medidas || empty.recorridos) fail(`copias: «Borrar todo» deja datos: ${JSON.stringify(empty)}`);
    await page.evaluate(t => importJSON(t), text);
    await page.waitForTimeout(400);
    const after = await summary(page);
    const lost = Object.keys(before).filter(k => before[k] !== after[k]);
    if (lost.length) fail(`copias: tras borrar e importar no vuelve igual: ${lost.map(k => `${k} ${before[k]} → ${after[k]}`).join(' · ')}`);
    else ok(`copias: exportar → borrar todo → importar deja todo igual (${before.pesos} pesos, ${before.entrenos} entrenos, ${before.pasos} días de pasos, perfil y objetivo de dieta)`);
    return after;
  }

  // Copias hechas con versiones antiguas: solo pesos (1.x) y entrenos sin los campos nuevos (2.x).
  async function oldBackups(page, base) {
    const v1 = { app: 'tracking', version: 1, exported: '2025-01-02T10:00:00Z', entries: [{ date: '2019-03-04', kg: 91.5 }, { date: '2019-03-05', kg: 'mal' }] };
    const v2 = { app: 'tracking', version: 2, entries: [], exercises: [{ id: 'old-ex', name: 'Press antiguo' }],
      routines: [{ id: 'old-r', name: 'Rutina antigua', exercises: [{ exId: 'old-ex', sets: [{ kg: 50, reps: 8 }] }] }],
      workouts: [{ id: 'old-w', title: 'Entreno antiguo', start: Date.parse('2019-03-04T18:00:00'), end: Date.parse('2019-03-04T19:00:00'), exercises: [{ exId: 'old-ex', sets: [{ kg: 50, reps: 8, done: true }] }] }] };
    for (const [name, d] of [['1.x', v1], ['2.x', v2]]) await page.evaluate(t => importJSON(t), JSON.stringify(d));
    await page.waitForTimeout(400);
    const now = await summary(page);
    const want = { pesos: base.pesos + 1, entrenos: base.entrenos + 1, rutinas: base.rutinas + 1, ejercicios: base.ejercicios + 1 };
    const bad = Object.keys(want).filter(k => now[k] !== want[k]);
    if (bad.length) fail(`copias antiguas: ${bad.map(k => `${k} ${now[k]} (esperaba ${want[k]})`).join(' · ')}`);
    else ok('copias antiguas (1.x solo pesos y 2.x sin campos nuevos): se suman sin errores y se descarta el peso mal escrito');
    const shown = await page.evaluate(() => { renderAll(); showTab('peso'); showPesoView('historial'); return document.querySelectorAll('#history-list .hist-row').length > 0; });
    if (!shown) fail('copias antiguas: el historial de peso sale vacío tras importar');
  }

  async function dataFlow(page) {
    const after = await roundTrip(page);
    await oldBackups(page, after);
    await page.evaluate(() => { window.ask = window.__askBackup; delete window.__askBackup; });
  }

  return { dataFlow };
};
