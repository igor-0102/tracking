/* Prueba de humo · v3.14.0 · carreras completas de Health Connect, Hevy y CSV de Strong (tools/smoke.cjs).
   Health Connect y Hevy se simulan en el navegador con datos inventados. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');

module.exports = ({ ok, fail, checkWidth, unnamedButtons }) => {
  const closeAll = async page => {
    for (let i = 0; i < 5 && (await page.locator('.page.open, .sheet.open').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };
  const expect = (cond, good, bad) => (cond ? ok(good) : fail(bad || good));

  // Una carrera sin mapa y otra con el recorrido protegido, como las manda el APK 3.14.0.
  const mockHealth = page => page.evaluate(() => {
    const start = Date.parse('2026-09-05T08:00:00Z'), pts = Array.from({ length: 361 }, (_, i) => i * 5);
    const run = (id, shift, routeState) => {
      const t0 = start + shift * 864e5, at = s => t0 + s * 1000;
      const base = { id, type: 56, start: t0, end: at(1800), title: '', app: 'com.sec.android.app.shealth', distanceM: 5000, avgHr: 150, kcal: 400 };
      return { base, route: pts.map(s => [43.2 + s * 2.78 / 111195, -2.9, 20 + s / 60, at(s)]), detail: { ...base, routeState, device: 'samsung Galaxy Watch', laps: [], activeSec: 1800, maxHr: 170, steps: 4900,
        hr: pts.map(s => [at(s), 120 + Math.round(s / 45)]), speed: pts.map(s => [at(s), 2.78]), cad: pts.map(s => [at(s), 163]), dist: pts.slice(0, -1).map(s => [at(s), at(s + 5), 13.9]) } };
    };
    const runs = [run('smoke-a', 0, 'none'), run('smoke-b', 1, 'consent')];
    let always = false;
    window.__healthMock = { status: () => ({ available: true, granted: ['s'], all: true, history: true, routes: always }), connect: () => ({ granted: ['s'], all: true }), hours: () => ({ hours: Array(24).fill(0), origins: [] }),
      read: () => ({ weights: [], steps: [], sessions: runs.map(r => r.base) }), session: ({ id }) => runs.find(r => r.base.id === id).detail,
      connectRoute: ({ id }) => { always = true; return { route: runs.find(r => r.base.id === id).route, always: false }; } };
  });

  async function healthRunsFlow(page) {
    await closeAll(page);
    await mockHealth(page);
    const n0 = await page.evaluate(() => G.workouts.length);
    await page.evaluate(async () => { await HealthUI.refresh(); await HealthUI.sync(); await HealthUI.sync(); });
    const r = await page.evaluate(() => ({ n: G.workouts.length, t: TracksStore.all().filter(t => t.hc && /^smoke/.test(t.hc.id)).map(t => [t.id, t.hc.id, t.summary.avgHr, Object.keys(t.series).length]) }));
    expect(r.n === n0 + 2 && r.t.length === 2 && r.t.every(t => t[2] === 150 && t[3] === 4), 'carreras de Health Connect: llegan enteras y no se repiten', `carreras de Health Connect: ${JSON.stringify(r)}`);
    const id = k => r.t.find(t => t[1] === k)[0];
    await page.evaluate(x => RunActivity.open(x), id('smoke-a'));
    await page.waitForSelector('.page.open #ra-charts');
    const seen = await page.evaluate(() => ({ charts: document.querySelectorAll('#ra-charts .rc-svg').length, zones: document.querySelectorAll('.run-zones b').length, laps: document.querySelectorAll('.run-laps .rl-bar').length }));
    expect(seen.charts === 3 && seen.zones === 5 && seen.laps === 5, 'actividad sin mapa: ritmo, pulso, cadencia, zonas y 5 parciales', `actividad sin mapa: ${JSON.stringify(seen)}`);
    await checkWidth(page, 'actividad sin mapa');
    await unnamedButtons(page, 'actividad sin mapa');
    await page.locator('#ra-charts .rc-svg').first().click({ position: { x: 150, y: 30 } });
    expect(/km · /.test(await page.textContent('.rc-read')), 'gráficos: al tocar se lee el punto');
    await closeAll(page);
    await page.evaluate(x => RunActivity.open(x), id('smoke-b'));
    await page.click('.page.open [data-ra="route"]');
    await page.waitForSelector('.page.open #ra-map .leaflet-container', { timeout: 8000 });
    ok('recorrido protegido: con permiso sale el mapa');
    await checkWidth(page, 'actividad con mapa');
    await page.click('.page.open .leaflet-control-zoom-in');      // cerrar con el zoom a medias no debe dar error
    await closeAll(page);
    // Borrada desde el historial de entrenos: no vuelve en la siguiente lectura.
    const back = await page.evaluate(async x => { const w = G.workouts.find(y => y.id === x); await DB.del('workouts', x); G.workouts = G.workouts.filter(y => y !== w); const n = G.workouts.length; await HealthUI.sync(); return G.workouts.length - n; }, id('smoke-b'));
    expect(back === 0, 'carrera borrada: no vuelve a entrar sola', `carrera borrada: han vuelto ${back}`);
    await page.evaluate(() => { delete window.__healthMock; });
  }

  async function hevyFlow(page) {
    await page.evaluate(() => {
      const mk = (id, day) => ({ id, title: 'Hevy simulado', start_time: `2026-10-0${day}T17:00:10Z`, end_time: `2026-10-0${day}T18:00:00Z`, created_at: `2026-10-0${day}T18:00:00Z`, updated_at: `2026-10-0${day}T18:00:00Z`,
        exercises: [{ index: 0, title: 'Squat (Barbell)', exercise_template_id: 'T1', sets: [{ index: 0, type: 'normal', weight_kg: 80, reps: 5 }] }] });
      window.__hevyMock = async url => (/user\/info/.test(url) ? { status: 200, data: { data: { username: 'prueba' } } } : /events/.test(url) ? { status: 200, data: { page: 1, page_count: 1, events: [{ type: 'updated', workout: { ...mk('s3', 3), created_at: new Date().toISOString(), updated_at: new Date().toISOString() } }, { type: 'deleted', id: 's1' }] } }
        : { status: 200, data: { page: 1, page_count: 1, workouts: [mk('s1', 1), mk('s2', 2)] } });
    });
    await page.click('[data-tab="ajustes"]');
    await page.evaluate(() => { document.getElementById('settings-links').open = true; LinksUI.render(); });
    await page.click('[data-hevy="connect"]');
    await page.fill('#hv-key', '0000-1111-2222-3333');
    await checkWidth(page, 'conectar con Hevy');
    await page.click('[data-hv="save"]');
    await page.click('[data-hv="go"]', { timeout: 8000 });
    await page.waitForFunction(() => S.hevy && S.hevy.last, null, { timeout: 8000 });
    await page.waitForTimeout(400);
    await page.evaluate(() => HevyLinkUI.sync());
    const r = await page.evaluate(() => ({ n: G.workouts.filter(w => w.source === 'hevy').length, removed: S.hevy.removed, leak: JSON.stringify(backupData()).includes('0000-1111') }));
    expect(r.n === 3 && r.removed.length === 1 && !r.leak, 'Hevy (simulado): entrenos traídos, los borrados allí siguen aquí y la clave no va en la copia', `Hevy: ${JSON.stringify(r)}`);
    await checkWidth(page, 'Vinculaciones con Hevy');
    await page.evaluate(() => { delete window.__hevyMock; });
  }

  async function strongFlow(page) {
    const file = path.join(os.tmpdir(), `tracking-strong-${process.pid}.csv`);
    fs.writeFileSync(file, 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2025-03-02 18:05:00,"Strong",45m,Squat (Barbell),1,100,5,0,0,"","",\n');
    await page.setInputFiles('#file-input', file);
    await page.click('.action-item:has-text("Libras")', { timeout: 5000 });
    await page.click('[data-h="go"]', { timeout: 5000 });
    await page.waitForTimeout(700);
    fs.rmSync(file, { force: true });
    const kg = await page.evaluate(() => { const w = G.workouts.find(x => /^strong-/.test(x.id)); return w && w.exercises[0].sets[0].kg; });
    expect(kg === 45.36, 'Strong (CSV): pregunta la unidad y pasa las libras a kilos', `Strong (CSV): ${kg}`);
  }
  return { healthRunsFlow, hevyFlow, strongFlow };
};
