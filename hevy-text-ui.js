/* Tracking · v3.15.0 · Hevy sin Hevy Pro: en Hevy, entreno → Compartir → «Copiar texto»; aquí, «Pegar», se revisa y se guarda.
   Cómo se lee el texto y qué marcas llevan los entrenos: hevy-text.js. Se entra desde Inicio (cuando Health Connect trae un
   entreno de Hevy, que llega sin series), desde Entreno y desde Ajustes → Vinculaciones → Hevy.
   Lo copiado solo se lee al tocar «Pegar», nunca al abrir la app; si no es un entreno, ni se enseña ni se guarda. */
'use strict';

window.HevyTextUI = (() => {
  const MIN = 60000, DAYS = 7, MAX_MIN = 600;
  const cfg = () => S.hevy || {};
  // ¿Sabe hacer esto la app de Android instalada? (readClipboard y openHevy llegan con el APK 3.15.0)
  const can = method => hasPlugin(TN) && window.Capacitor.PluginHeaders.some(h => h.name === TN && (h.methods || []).some(m => m.name === method));

  /* Lo copiado, o null si no se puede leer (APK anterior, navegador sin permiso): entonces se pega a mano. */
  async function copied() {
    try {
      if (isNative()) return can('readClipboard') ? (await nativeCall(TN, 'readClipboard')).text || '' : null;
      return navigator.clipboard && navigator.clipboard.readText ? await navigator.clipboard.readText() : null;
    } catch (error) { console.warn('Leer lo copiado:', error && error.message); return null; }
  }
  async function openHevy() {
    const r = await callNative(TN, 'openHevy');
    if (!r || !r.opened) toast('No encuentro Hevy en este móvil');
  }

  /* ---------- Página 1: cómo se copia (si lo copiado no era un entreno) ---------- */
  const bar = sub => `<div class="page-bar"><button class="icon-btn" data-ht="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>Pegar de Hevy</b><small>${sub}</small></div><span></span></div>`;
  const box = '<textarea id="ht-text" rows="5" aria-label="Texto copiado de Hevy" placeholder="Mantén pulsado aquí y elige «Pegar»" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea><p class="fine bad" id="ht-bad" hidden>Eso no parece un entreno de Hevy.</p>';
  function stepsHTML(text) {
    const reads = text != null, problem = !text ? '' : HevyText.isLink(text) ? 'Has copiado el enlace. Hace falta el texto:' : 'Lo último que has copiado no es un entreno de Hevy.';
    return `${bar('Gratis, sin Hevy Pro')}<div class="page-body">
      ${problem ? `<p><b>${problem}</b></p>` : ''}
      <ol class="run-steps"><li>En Hevy, abre el entreno y toca <b>Compartir</b>.</li><li>Elige <b>Copiar texto</b>.</li><li>Vuelve aquí y ${reads ? 'toca <b>Pegar</b>' : 'pégalo en el cuadro'}.</li></ol>
      ${reads ? '<button class="btn btn-primary btn-block btn-big" data-ht="paste">Pegar</button>' : box}
      ${can('openHevy') ? '<button class="btn btn-ghost btn-block" data-ht="hevy">Abrir Hevy</button>' : ''}
      ${reads ? `<details class="ht-manual"><summary>Pegarlo a mano</summary>${box}</details>` : ''}</div>`;
  }

  /* ---------- Página 2: el entreno, antes de guardarlo ---------- */
  // La duración no viene en el texto: la de Health Connect, la de tus últimos entrenos con ese título o una hora.
  function duration(s, old, stub) {
    const mins = ms => Math.max(1, Math.round(ms / MIN));
    if (old) return { minutes: mins(old.end - old.start), guess: !!old.hevyEst, why: '' };
    if (stub) return { minutes: mins(stub.end - s.start), guess: false, why: 'De Health Connect' };
    const alike = G.workouts.filter(w => w.source !== 'health' && !w.hevyEst && norm(w.title) === norm(s.title)).map(w => ({ ...w, routineId: 1 }));
    return { minutes: RoutineDuration.estimate(alike, 1) || 60, guess: true, why: cfg().hc ? 'Se corrige sola con Health Connect' : 'Hevy no la copia: pon la tuya' };
  }
  /* Qué va a pasar con lo copiado. old: ya lo tienes; stub: el de Health Connect sin series, que se sustituye. */
  function prepare(read, start = read.s.start) {
    const s = { ...read.s, start }, old = start == null ? null : HevyText.already(s, G.workouts, read.link);
    const stub = start == null || old ? null : HevyText.stubFor(s, G.workouts), map = { ...(cfg().map || {}) };
    return { read, s, old, same: !!old && HevyText.same(old, s), stub, map, ex: HevyApi.matchExercises([s], map, G.exercises), ...duration(s, old, stub) };
  }
  const time = ms => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const day = ms => (localISO(ms) === todayISO() ? 'hoy' : fmtWDate(ms));
  function warnHTML({ unread, more }) {
    const one = unread.length === 1;
    return `${unread.length ? `<p class="bad">No he entendido ${one ? 'esta línea' : 'estas líneas'}: ${esc(unread.slice(0, 5).join(' · '))}. ${one ? 'Se guarda' : 'Se guardan'} en las notas.</p>` : ''}
      ${more ? '<p class="bad">Has copiado varios entrenos: este es el primero. Pega los demás de uno en uno.</p>' : ''}`;
  }
  function formHTML(x) {
    const when = x.s.start == null ? '' : `${localISO(x.s.start)}T${time(x.s.start)}`;
    return `<div class="card form-card">${x.read.s.start == null ? `<label class="field"><span>Día y hora</span><input type="datetime-local" id="ht-when" class="date-inline ht-when" value="${when}"></label>` : ''}
        <label class="field"><span>Duración${x.why ? `<small class="sub ht-why">${x.why}</small>` : ''}</span><span class="input-unit"><input id="ht-min" type="text" inputmode="numeric" autocomplete="off" value="${x.minutes}"><em>min</em></span></label></div>
      ${HevyLinkUI.matchHTML(x.ex.filter(e => e.how === 'similar'))}
      <button class="btn btn-primary btn-block btn-big" data-ht="save">${x.old ? 'Actualizar' : 'Guardar entreno'}</button>`;
  }
  function listHTML({ s, ex }) {
    const fresh = new Set(ex.filter(e => e.how === 'new').map(e => e.tid)), sets = e => e.sets.map(x => fmtSet(x).replace(/ · /g, ', ')).join(' · ');
    return `<div class="card">${s.exercises.map(e => `<div class="ht-ex"><b>${esc(e.name)}${fresh.has(e.tid) ? ' <span class="ht-new">nuevo</span>' : ''}</b><small>${esc(sets(e))}</small></div>`).join('')}</div>`;
  }
  function reviewHTML(x) {
    const s = x.s, sets = s.exercises.reduce((n, e) => n + e.sets.length, 0);
    return `${bar(x.same ? 'Ya está en Tracking' : 'Revísalo y guárdalo')}<div class="page-body">
      <div class="card"><div class="quick-val">${esc(s.title)}</div><p class="sub">${s.start == null ? '' : `${cap(day(s.start))} · ${time(s.start)} · `}${nOf(s.exercises.length, 'ejercicio')} · ${nOf(sets, 'serie')}</p>
        ${x.old ? `<p><b>${x.same ? 'Ya tienes este entreno.' : 'Ya lo tienes, pero lo copiado es distinto.'}</b></p>` : ''}</div>
      ${warnHTML(x.read)}
      ${x.same ? `<button class="btn btn-primary btn-block btn-big" data-ht="view">Ver entreno</button><button class="btn btn-ghost btn-block" data-ht="paste">Pegar otro</button><p class="fine">Para traer otro, cópialo antes en Hevy: Compartir → Copiar texto.</p>` : formHTML(x)}
      ${listHTML(x)}<div style="height:40px"></div></div>`;
  }
  async function store(pg, x) {
    const minutes = Math.round(Number(pg.el.querySelector('#ht-min').value.replace(',', '.')));
    if (x.s.start == null) return toast('Pon el día y la hora del entreno');
    if (!(minutes >= 1 && minutes <= MAX_MIN)) return toast('Pon la duración en minutos');
    HevyLinkUI.readMatch(pg.el, x.ex, x.map);
    const s = HevyLinkUI.joinNotes(HevyText.timed(x.s, x.s.start, minutes), x.stub);
    const w = HevyText.toWorkout(s, HevyLinkUI.finder(x.map), { old: x.old, routineId: HevyLinkUI.routineOf(s.title), link: x.read.link, guess: x.guess && minutes === x.minutes });
    await HevyLinkUI.store([w], x.stub ? [x.stub] : [], x.map);
    popLayer();
    toast(x.old ? 'Entreno actualizado' : 'Entreno de Hevy guardado', { action: 'Ver', ms: 5000, onAction: () => openWorkoutDetail(w.id) });
    if (w.hevyEst && HealthUI.steps().connected) HealthUI.sync({ quiet: true });   // por si Health Connect ya sabe la duración
    return w;
  }

  /* ---------- Abrir ---------- */
  function show(pg, text) {
    const read = text ? HevyText.parse(text) : null;
    pg.text = text;
    pg.x = read && prepare(read);
    pg.el.innerHTML = read ? reviewHTML(pg.x) : stepsHTML(text);
  }
  async function tap(pg, b) {
    const act = b.dataset.ht;
    if (act === 'back') return popLayer();
    if (act === 'hevy') return openHevy();
    if (act === 'paste') {
      const text = await copied();
      return text != null && text === pg.text ? toast('Sigue copiado lo mismo. Cópialo otra vez en Hevy') : show(pg, text);
    }
    if (act === 'view') { const { id } = pg.x.old; popLayer(); return setTimeout(() => openWorkoutDetail(id), 300); }
    b.disabled = true;
    try { await store(pg, pg.x); } catch (error) { toast('No se pudo guardar el entreno'); console.warn('Guardar el entreno pegado:', error); }
    b.disabled = false;
    return null;
  }
  let opening = false;                                                // dos toques seguidos: una sola página
  async function open() {
    if (opening) return null;
    opening = true;
    const text = await copied(), pg = openPage();
    opening = false;
    show(pg, text);
    pg.el.addEventListener('click', e => { const b = e.target.closest('[data-ht]'); if (b) tap(pg, b); });
    pg.el.addEventListener('input', e => {                             // pegado a mano: sigue solo en cuanto es un entreno
      if (e.target.id !== 'ht-text') return;
      if (HevyText.parse(e.target.value)) show(pg, e.target.value);
      else pg.el.querySelector('#ht-bad').hidden = !e.target.value.trim();
    });
    pg.el.addEventListener('change', e => {
      const start = e.target.id === 'ht-when' ? new Date(e.target.value).getTime() : NaN;
      if (start) { pg.x = prepare(pg.x.read, start); pg.el.innerHTML = reviewHTML(pg.x); }
    });
    return pg;
  }

  /* ---------- Inicio y Entreno ---------- */
  const waiting = () => (cfg().key ? [] : G.workouts.filter(w => w.hevyWait && HevyApi.isStub(w) && Date.now() - w.start < DAYS * 864e5));
  function homeHTML() {
    const [w, ...more] = waiting();
    if (!w) return '';
    return `<div class="card backup-nudge"><span class="bn-ico" aria-hidden="true">🏋️</span><span class="bn-text"><b>Faltan las series de tu entreno de Hevy</b><small>${esc(w.title)} · ${day(w.start)}${more.length ? ` (y ${more.length} más)` : ''}. En Hevy: Compartir → Copiar texto.</small></span>
      <button class="icon-btn icon-btn-sm" data-ht-hide aria-label="Ocultar este aviso">✕</button>
      <span class="bn-go ht-go"><button class="btn btn-small btn-primary" data-ht-paste>Pegar</button>${can('openHevy') ? '<button class="btn btn-small btn-secondary" data-ht-hevy>Abrir Hevy</button>' : ''}</span></div>`;
  }
  // En Entreno, solo si usas Hevy (y no llegan solos con Hevy Pro).
  const usesHevy = () => !cfg().key && G.workouts.some(w => w.source === 'hevy' || w.hevyWait != null || String(w.id).startsWith('hevy-'));
  const buttonHTML = () => (usesHevy() ? '<button class="btn btn-ghost btn-block" data-ht-paste>Pegar entreno de Hevy</button>' : '');

  async function patch(list) {
    if (!list.length) return;
    await DB.putMany('workouts', list);
    const by = new Map(list.map(w => [w.id, w]));
    G.workouts = G.workouts.map(w => by.get(w.id) || w);
    gymDerive(); gymRenderAll();
  }
  const hide = () => patch(waiting().map(w => ({ ...w, hevyWait: false })));
  /* La llama health-ui.js con lo que acaba de leer de Health Connect. */
  async function fromHealth(sessions) {
    if (!cfg().hc && (sessions || []).some(h => h && h.app === 'com.hevy')) { S.hevy = { ...cfg(), hc: true }; await saveSettings(); }
    await patch(HevyText.fromHealth(sessions, G.workouts, Date.now(), DAYS));
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ht-paste], [data-ht-hevy], [data-ht-hide]');
    if (!b) return;
    if ('htPaste' in b.dataset) open(); else if ('htHevy' in b.dataset) openHevy(); else hide();
  });
  return { open, homeHTML, buttonHTML, fromHealth };
})();
