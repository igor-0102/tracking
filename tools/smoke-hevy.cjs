/* Prueba de humo · v3.18.0 · Hevy sin repetidos (tools/smoke.cjs): un entreno de Hevy que coincide con otro tuyo (pegado, por archivo,
   con clave o al terminar el tuyo), volver al tuyo, poner la duración, la rutina que falta, ejercicios unidos y «copiar y abrir» en la
   app de Android (simulada). Datos inventados. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');

module.exports = ({ ok, fail, checkWidth, unnamedButtons, leave }) => {
  const expect = (cond, good, got) => (cond ? ok(good) : fail(`${good} → ${JSON.stringify(got)}`));
  const closeAll = async page => {
    for (let i = 0; i < 5 && (await page.locator('.page.open, .sheet.open').count()); i++) { await page.evaluate(() => popLayer()); await page.waitForTimeout(350); }
  };
  /* Un entreno tuyo de hace `days` días a las 18:00, de una hora, con esos ejercicios. */
  const mine = (page, id, days, names) => page.evaluate(async ([id, days, names]) => {
    const d = new Date(Date.now() - days * 864e5); d.setHours(18, 0, 0, 0);
    const w = { id, title: `Mío ${id}`, routineId: null, start: d.getTime(), end: d.getTime() + 36e5, notes: '', exercises: names.map(n => ({ exId: findOrCreateExercise(n).id, notes: '', sets: [{ type: 'normal', kg: 50, reps: 5 }] })) };
    await DB.putMany('exercises', G.exercises); await DB.put('workouts', w);
    G.workouts.push(w); gymDerive(); gymRenderAll();
  }, [id, days, names]);
  /* Lo que copia Hevy de un entreno de hace `days` días a las 18:10. */
  function hevyText(title, days, exercises, link) {
    const d = new Date(Date.now() - days * 864e5), month = d.toLocaleDateString('es-ES', { month: 'short' });
    return `${title}\nlunes, ${d.getDate()} de ${month} de ${d.getFullYear()} a las 18:10\n\n${exercises.map(([name, kg]) => `${name}\nSerie 1: ${kg} kg x 8\nSerie 2: ${kg} kg x 6`).join('\n\n')}\n\n@hevyapp\nhttps://hevy.com/workout/${link}`;
  }
  // Los entrenos de ese día: título, de quién es y kilos de la primera serie.
  const dayList = (page, days) => page.evaluate(n => {
    const day = localISO(Date.now() - n * 864e5);
    return G.workouts.filter(w => localISO(w.start) === day).map(w => [w.title, HevyClash.own(w), w.exercises.length, w.exercises[0].sets[0].kg, (w.hevyBefore || []).length]);
  }, days);

  // Lo guardado es lo mismo que se ve: ni sobra ni falta ninguno.
  async function sameInDb(page, name) {
    const [seen, kept] = await page.evaluate(async () => [G.workouts, await DB.all('workouts')].map(list => list.map(w => `${w.id} ${w.title} ${HevyClash.sig(w)}`).sort().join('|')));
    expect(seen === kept, `${name}: lo guardado es lo mismo que se ve`, [seen.length, kept.length]);
  }

  /* Pegado como texto: se avisa de que coincide, manda Hevy, se puede volver al tuyo y entonces ya no lo cambia solo. */
  async function clashFlow(page) {
    await closeAll(page);
    await page.evaluate(async () => { S.hevy = {}; await saveSettings(); });
    await mine(page, 'a', 3, ['Sentadilla con barra', 'Curl de pierna sentado']);
    const text = hevyText('Coincide', 3, [['Sentadilla con barra', 80], ['Prensa inventada', 120]], 'Coincide1');
    await page.evaluate(t => HevyTextUI.open({ text: t }), text);
    await page.waitForSelector('.page.open .clash-card', { timeout: 5000 });
    await checkWidth(page, 'pegar de Hevy: coincide con uno tuyo');
    await unnamedButtons(page, 'pegar de Hevy: coincide con uno tuyo');
    const min = await page.inputValue('#ht-min');
    await page.click('.page.open [data-ht="save"]');
    await page.waitForSelector('#toast.open #toast-second:not([hidden])', { timeout: 5000 });
    await checkWidth(page, 'aviso con dos botones');
    const list = await dayList(page, 3);
    expect(min === '50' && list.join('|') === 'Coincide,false,2,80,1', 'Hevy coincide con uno tuyo: queda uno, con tu duración', [min, list]);
    await page.click('#toast-action');
    const goBack = async () => { await page.click('.page.open [data-hc="back"]'); await page.click('#dialog-ok'); await page.waitForTimeout(400); };
    await goBack();
    await page.click('#toast-action');                                  // «Deshacer»
    await page.waitForTimeout(400);
    expect((await dayList(page, 3)).join('|') === 'Coincide,false,2,80,1', 'volver al tuyo: se puede deshacer', await dayList(page, 3));
    await goBack();
    expect((await dayList(page, 3)).join('|') === 'Mío a,true,2,50,0', 'volver al tuyo: queda como estaba', await dayList(page, 3));
    await closeAll(page);
    await page.evaluate(t => HevyTextUI.open({ text: t }), text);
    expect(await page.waitForSelector('[data-hc-pick="mine"].on', { timeout: 5000 }).then(() => true, () => false), 'volver al tuyo: Hevy ya no lo cambia solo', 'no sale marcado «El mío»');
    await page.click('[data-hc-pick="join"]');
    await page.click('.page.open [data-ht="save"]');
    await page.waitForSelector('#toast.open #toast-second:not([hidden])', { timeout: 5000 });
    expect((await dayList(page, 3)).join('|') === 'Mío a,true,3,50,1', 'juntarlos: los ejercicios de los dos, con tus series', await dayList(page, 3));
    await page.click('#toast-second');
    await page.waitForTimeout(400);
    expect((await dayList(page, 3)).join('|') === 'Mío a,true,2,50,0', 'deshacer: vuelve lo que había', await dayList(page, 3));
    await sameInDb(page, 'repetidos');
  }

  /* Un entreno de Hevy sin rutina: Inicio propone crearla, y no se repite. */
  async function routineFlow(page) {
    await closeAll(page);
    const before = await page.evaluate(() => G.routines.length);
    await page.evaluate(async t => { const x = HevyTextUI.prepare(HevyText.parse(t)); await HevyTextUI.keep(x, x.minutes, x.mode); }, hevyText('Rutina nueva', 4, [['Sentadilla con barra', 80], ['Press de banca con barra', 60]], 'Rutina1'));
    await page.click('[data-tab="inicio"]');
    if (!(await page.locator('#home-notices [data-wr="make"]').count())) await page.click('[data-home-notices]');
    // La más reciente es la del entreno pegado antes: se le dice que no y sale la siguiente.
    const asked = () => page.innerText('#home-notices .backup-nudge:has([data-wr]) b'), first = await asked();
    await page.click('#home-notices [data-wr="hide"]');
    await page.waitForTimeout(200);
    expect(/Pegado/.test(first) && /Rutina nueva/.test(await asked()), 'rutina que falta: si dices que no, no se vuelve a ofrecer', first);
    await checkWidth(page, 'Inicio: la rutina que falta');
    await unnamedButtons(page, 'Inicio: la rutina que falta');
    await page.click('#home-notices [data-wr="make"]');
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => { const last = G.routines[G.routines.length - 1]; return { n: G.routines.length, name: last.name, sets: last.exercises.map(e => e.sets.length).join(), linked: G.workouts.filter(w => w.routineId === last.id).length, again: document.querySelectorAll('[data-wr="make"]').length }; });
    expect(r.n === before + 1 && r.name === 'Rutina nueva' && r.sets === '2,2' && r.linked === 1 && !r.again, 'rutina que falta: se crea con un toque, con sus series', r);
    // Mismos ejercicios con otro nombre: es la misma rutina.
    const same = await page.evaluate(async t => { const x = HevyTextUI.prepare(HevyText.parse(t)); const { w } = await HevyTextUI.keep(x, x.minutes, x.mode); return [w.routineId === G.routines[G.routines.length - 1].id, WorkoutRoutineUI.homeHTML()]; }, hevyText('Con otro nombre', 5, [['Press de banca con barra', 60], ['Sentadilla con barra', 82]], 'Rutina2'));
    expect(same[0] && !same[1], 'mismos ejercicios con otro nombre: no se ofrece otra rutina', same);
  }

  /* La duración que falta se pone en la página del entreno. Un ejercicio que has unido a otro no vuelve a crearse. */
  async function detailsFlow(page) {
    await closeAll(page);
    const keep = text => page.evaluate(async t => { const x = HevyTextUI.prepare(HevyText.parse(t)), { w } = await HevyTextUI.keep(x, x.minutes, x.mode); return { id: w.id, ex: w.exercises.map(e => exName(e.exId)) }; }, text);
    const { id } = await keep(hevyText('Con duración', 8, [['Sentadilla con barra', 80], ['Remo de Hevy', 40]], 'Dura1'));
    await page.evaluate(x => openWorkoutDetail(x), id);
    await page.click('.page.open [data-ht-min]');
    await page.fill('#pt-in', '47');
    await page.click('#pt-ok');
    await page.waitForFunction(() => /47 min/.test(document.querySelector('.page.open .ws-nums').textContent), null, { timeout: 4000 }).catch(() => {});
    const set = await page.evaluate(x => { const w = G.workouts.find(y => y.id === x); return [(w.end - w.start) / 60000, 'hevyEst' in w, HevyClash.own(w), document.querySelectorAll('.page.open [data-ht-min]').length]; }, id);
    expect(set.join() === '47,false,false,0', 'duración aproximada: se pone en la página del entreno', set);
    await closeAll(page);
    // Un repetido de antes de la 3.18.0: al copiar otra vez el de Hevy, queda uno y conserva su duración.
    await mine(page, 'repe', 8, ['Press de banca con barra']);
    const two = (await dayList(page, 8)).length;
    await keep(hevyText('Con duración', 8, [['Sentadilla con barra', 80], ['Remo de Hevy', 40]], 'Dura1'));
    const left = await dayList(page, 8), min = await page.evaluate(x => { const w = G.workouts.find(y => y.id === x); return (w.end - w.start) / 60000; }, id);
    expect(two === 2 && left.join('|') === 'Con duración,false,2,80,1' && min === 47, 'repetidos de antes: al copiarlo otra vez queda uno', [two, left, min]);
    await page.evaluate(() => mergeExercises(G.exercises.find(e => e.name === 'Remo de Hevy').id, G.exercises.find(e => e.name === 'Sentadilla con barra').id));
    const next = await keep(hevyText('Tras unir', 9, [['Remo de Hevy', 42]], 'Dura2')), again = await page.evaluate(() => G.exercises.some(e => e.name === 'Remo de Hevy'));
    expect(next.ex.join() === 'Sentadilla con barra' && !again, 'ejercicio unido a otro: lo de Hevy va al bueno y no se crea otra vez', [next.ex, again]);
    expect((await dayList(page, 8)).join('|') === 'Con duración,false,1,80,1', 'ejercicio unido a otro: el entreno de Hevy no cuenta como cambiado por ti', await dayList(page, 8));
    await sameInDb(page, 'unir ejercicios');
  }

  /* Terminas un entreno aquí y el de Hevy de ese rato ya había entrado: queda uno. */
  async function finishTwiceFlow(page) {
    await closeAll(page);
    await page.evaluate(async () => {
      const d = new Date(Date.now() - 40 * 60000), exId = findOrCreateExercise('Sentadilla con barra').id, p = n => String(n).padStart(2, '0');
      const text = `En los dos\n${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}\n\nSentadilla con barra\nSerie 1: 90 kg x 5\n\n@hevyapp\nhttps://hevy.com/workout/EnLosDos`;
      const x = HevyTextUI.prepare(HevyText.parse(text)); await HevyTextUI.keep(x, 38, x.mode);
      G.active = { id: 'terminado', title: 'Hecho aquí', routineId: null, start: d.getTime() + 60000, notes: '', exercises: [{ exId, notes: '', rest: 90, sets: [{ type: 'normal', kg: 85, reps: 5, done: true }] }] };
      await saveActive(true); finishWorkout();
    });
    await page.click('#dialog-ok');
    await page.waitForSelector('#toast.open #toast-second:not([hidden])', { timeout: 6000 });
    const near = () => page.evaluate(() => G.workouts.filter(w => Date.now() - w.start < 45 * 60000).map(w => [w.id, w.title, w.exercises[0].sets[0].kg].join()).sort()), one = await near();
    await page.click('#toast-second');
    await page.waitForTimeout(400);
    const both = await near();
    expect(one.join('|') === 'terminado,En los dos,90' && both.length === 2, 'terminar uno que ya había entrado de Hevy: queda uno, y se puede deshacer', [one, both]);
    await sameInDb(page, 'terminar y deshacer');
    await page.evaluate(async () => { for (const w of G.workouts.filter(x => Date.now() - x.start < 45 * 60000)) await DB.del('workouts', w.id); G.workouts = G.workouts.filter(x => Date.now() - x.start >= 45 * 60000); gymDerive(); gymRenderAll(); });
  }

  /* El archivo de Strong trae uno que coincide con uno tuyo: se elige una vez para todos. */
  async function csvClashFlow(page) {
    await closeAll(page);
    await mine(page, 'c', 40, ['Sentadilla con barra']);
    const day = await page.evaluate(() => localISO(Date.now() - 40 * 864e5)), file = path.join(os.tmpdir(), `tracking-coincide-${process.pid}.csv`);
    fs.writeFileSync(file, `Date,Workout Name,Duration,Exercise Name,Set Order,Weight (kg),Reps,Distance,Seconds,Notes,Workout Notes,RPE\n${day} 18:05:00,"Fuerza",45m,Squat (Barbell),1,100,5,0,0,"","",\n`);
    const pick = async choice => {
      await page.setInputFiles('#file-input', file);
      await page.waitForSelector('.page.open .clash-card', { timeout: 5000 });
      if (choice === 'mine') await checkWidth(page, 'importar: coincide con uno tuyo');
      await page.click(`[data-hc-pick="${choice}"]`);
      await page.click('[data-h="go"]');
      await page.waitForFunction(() => !document.querySelector('.page.open'), null, { timeout: 5000 });
      return (await dayList(page, 40)).join('|');
    };
    const kept = await pick('mine'), changed = await pick('hevy');
    fs.rmSync(file, { force: true });
    expect(kept === 'Mío c,true,1,50,0' && changed === 'Fuerza,true,1,100,1', 'importar un archivo que coincide con uno tuyo: se queda el que elijas, sin repetirse', [kept, changed]);
  }

  /* Con la clave de Hevy: el que coincide se decide según el ajuste; con «Preguntarme», se pregunta. */
  async function keyClashFlow(page) {
    await closeAll(page);
    await mine(page, 'k', 6, ['Sentadilla con barra']);
    await page.evaluate(() => {
      const d = new Date(Date.now() - 6 * 864e5); d.setHours(18, 10, 0, 0);
      const iso = ms => new Date(ms).toISOString(), t = d.getTime(), now = Date.now();
      const workout = (id, kg, at) => ({ id, title: 'De la clave', start_time: iso(t), end_time: iso(t + 3e6), created_at: iso(now), updated_at: iso(at), exercises: [{ index: 0, title: 'Sentadilla con barra', exercise_template_id: 'K1', sets: [{ index: 0, type: 'normal', weight_kg: kg, reps: 5 }] }] });
      window.__kg = 90; window.__at = now;
      window.__hevyMock = async () => ({ status: 200, data: { page: 1, page_count: 1, events: [{ type: 'updated', workout: workout('clave-1', window.__kg, window.__at) }] } });
      S.hevy = { key: 'prueba-prueba-prueba', last: now - 1000, map: {}, clash: 'ask' };
    });
    const sync = page.evaluate(() => { HevyLinkUI.sync(); });
    await page.click('.sheet.open .action-item:has-text("Quedarme con el mío")', { timeout: 5000 });
    await sync;
    await page.waitForTimeout(500);
    const kept = (await dayList(page, 6)).join('|');
    // Hevy lo cambia después y ahora manda Hevy.
    await page.evaluate(async () => { S.hevy.clash = 'hevy'; window.__kg = 95; window.__at += 60000; await HevyLinkUI.sync(); });
    const changed = (await dayList(page, 6)).join('|');
    expect(kept === 'Mío k,true,1,50,0' && changed === 'De la clave,false,1,95,1', 'con la clave: pregunta si quieres y, si no, manda Hevy, sin repetir', [kept, changed]);
    await page.evaluate(async () => { delete window.__hevyMock; S.hevy = {}; await saveSettings(); });
  }

  /* App de Android: copias en Hevy, vuelves a Tracking y entra solo. */
  async function copyOpenFlow(page) {
    await page.waitForFunction(() => !document.querySelector('#toast.open'), null, { timeout: 9000 });
    const back = async (text, at) => { await page.evaluate(([t, n]) => { window.__android.clip = t; window.__android.clipAt = n; }, [text, at]); await leave(page); await page.waitForTimeout(500); };
    const count = () => page.evaluate(() => G.workouts.length), start = await count(), first = hevyText('Copiado', 2, [['Sentadilla (Barra)', 80]], 'Copiado1');
    await back('mi contraseña secreta', 1);
    expect(await count() === start && !(await page.evaluate(() => JSON.stringify(S))).includes('secreta') && !(await page.locator('#toast.open').count()), 'Android: lo copiado que no es de Hevy ni se guarda ni se enseña', 'algo ha cambiado');
    await back(first, 2);
    expect(await count() === start + 1 && await page.locator('#toast.open #toast-second:not([hidden])').count() === 1, 'Android: un entreno copiado en Hevy entra solo al volver', await count());
    await page.click('#toast-second');
    await page.waitForTimeout(300);
    await back(first, 2);
    expect(await count() === start, 'Android: si lo deshaces, no vuelve a entrar', await count());
    await back(first, 3);
    expect(await count() === start + 1, 'Android: si lo copias otra vez, sí', await count());
    // Con un ejercicio que no conoce, lo enseña antes de guardarlo.
    await back(hevyText('Con algo nuevo', 1, [['Ejercicio rarísimo', 20]], 'Copiado2'), 4);
    expect(await count() === start + 1 && await page.locator('.page.open #ht-min').count() === 1, 'Android: si trae un ejercicio nuevo, lo enseña antes', await count());
    await page.evaluate(() => Nav.go('ajustes:hevy#hevy-auto'));
    await page.waitForTimeout(300);
    const mark = await page.evaluate(() => { const el = document.querySelector('#hevy-auto.nav-mark'), box = el && el.getBoundingClientRect(); return el && el.querySelector('input').checked ? [box.top > 60, box.bottom < innerHeight - 60] : null; });
    expect(mark && mark.every(Boolean), 'Android: la lupa lleva al ajuste de que entren solos', mark);
    await checkWidth(page, 'Android: Ajustes → Hevy');
    await page.evaluate(() => { S.hevy.auto = false; });
    await back(hevyText('Apagado', 1, [['Sentadilla (Barra)', 80]], 'Copiado3'), 5);
    expect(await count() === start + 1, 'Android: apagado en Ajustes, no lee nada', await count());
  }

  return { clashFlow, routineFlow, detailsFlow, finishTwiceFlow, csvClashFlow, keyClashFlow, copyOpenFlow };
};
