/* Tracking · v3.17.0 · pestaña Dieta: lo de hoy (calorías y macros), las comidas en una lista, si la has cumplido y el
   agua. Cada comida tiene su página (elegir, añadir o editar la opción) y «Ver más datos» enseña el gasto, el ritmo
   previsto, el tipo de día y la fibra. Lo que hace cada botón (dietClick) sigue en diet.js; los cálculos, en nutri.js. */
'use strict';

window.DietTab = (() => {
  let page = null;                                         // la página de Dieta abierta: se repinta si algo cambia
  const chosen = (d, m) => m.options.find(o => o.id === d.sel[m.id]) || null;

  /* ---------- La pestaña ---------- */
  const profileHTML = pc => (pc.bmr != null && pc.get != null ? '' : `<div class="card"><p class="fine diet-missing">Para calcular las calorías que te tocan falta: ${pc.missing.join(', ')}.</p>
      <button class="btn btn-secondary btn-block btn-small" data-goto="ajustes:profile">Completar perfil</button></div>`);
  const welcomeHTML = () => `<div class="card welcome"><div class="welcome-icon">🥗</div><h2>Tu primera dieta</h2>
      <p>Pon qué comes en cada comida y verás las calorías y los macros del día.</p>
      <button class="btn btn-primary btn-block" data-dt="new-diet">Crear dieta</button></div>`;
  const barHTMLs = (tot, tg) => `${barHTML('Calorías', tot.kcal, tg ? tg.kcal : 0, 'kcal', 'mbar-k')}
      <div class="mbar-grid">${barHTML('Proteína', tot.p, tg ? tg.p : 0, 'g', 'mbar-p')}${barHTML('Carbohidratos', tot.c, tg ? tg.c : 0, 'g', 'mbar-c')}${barHTML('Grasa', tot.f, tg ? tg.f : 0, 'g', 'mbar-f')}</div>`;
  function todayHTML(tot, tg) {
    const left = tg ? tg.kcal - tot.kcal : 0;
    return `<div class="card day-total"><div class="card-head"><h2>Hoy</h2>${tg ? `<span class="sub">${left < 0 ? `te pasas ${fK(-left)} kcal` : `faltan ${fK(left)} kcal`}</span>` : ''}</div>${barHTMLs(tot, tg)}</div>`;
  }
  // Una comida en una línea: qué lleva y cuántas kcal. La opción elegida solo se dice si hay varias.
  function mealRowHTML(d, m) {
    const o = chosen(d, m), items = o ? o.items : [];
    const text = items.length ? items.map(it => `${it.name} ${itemQtyText(it).replace(' ', '\u00a0')}`).join(' · ') : m.options.length > 1 && !o ? 'Sin elegir' : 'Toca para añadir ingredientes';
    return `<button class="hist-row nav-row meal-row" data-dt="open-meal" data-meal="${esc(m.id)}"><span class="hist-date">${esc(m.name)}${o && m.options.length > 1 ? ` <em>${esc(o.name)}</em>` : ''}<small>${esc(text)}</small></span>
      ${items.length ? `<span class="meal-kcal">${fK(Nutri.optionMacros(o).kcal)} kcal</span>` : ''}${chevIcon}</button>`;
  }
  const mealsHTML = d => (d.meals.length ? `<div class="card list-wrap">${d.meals.map(m => mealRowHTML(d, m)).join('')}</div>`
    : '<button class="btn btn-secondary btn-block" data-dt="edit-meals">＋ Añadir comidas</button>');
  function doneHTML() {
    const today = todayISO(), t = isoToIdx(today);
    if (logDate > today) logDate = today;
    const cur = Dt.log[logDate];
    const strip = Array.from({ length: 7 }, (_, i) => {
      const iso = idxToISO(t - 6 + i), l = Dt.log[iso];
      return `<button class="wday${iso === logDate ? ' sel' : ''}${l ? (l.ok ? ' ok' : ' no') : ''}" data-logday="${iso}"><small>${fmtD(F.wd, iso).slice(0, 2)}</small><b>${l ? (l.ok ? '✓' : '✗') : '·'}</b></button>`;
    }).join('');
    return `<div class="card done-card"><div class="done-head"><h2>${logDate === today ? '¿Cumplida hoy?' : `¿Cumplida el ${fmtD(F.dayMon, logDate)}?`}</h2><div class="done-btns">
        <button class="sq sq-ok${cur && cur.ok ? ' on' : ''}" data-dt="done-ok" aria-label="Sí, cumplida">✓</button>
        <button class="sq sq-no${cur && !cur.ok ? ' on' : ''}" data-dt="done-no" aria-label="No cumplida">✗</button></div></div>
      ${cur && !cur.ok ? `<p class="done-extra">${cur.extra ? `${cur.extra > 0 ? '+' : '−'}${fK(Math.abs(cur.extra))} kcal extra` : 'Sin calorías extra apuntadas'} · <button class="link-btn" data-dt="done-extra">cambiar</button></p>` : ''}
      <div class="wstrip">${strip}</div></div>`;
  }
  function html() {
    const pc = profileCalc(), d = curDiet();
    if (!d) return profileHTML(pc) + welcomeHTML();
    return `${profileHTML(pc)}<div class="diet-bar"><button class="diet-pick" data-dt="pick-diet"><span>${esc(d.name)}</span>${downIcon}</button><button class="icon-btn" data-dt="diet-menu" aria-label="Opciones de la dieta">${dotsIcon}</button></div>
      ${todayHTML(Nutri.dayMacros(selectedOptions(d)), pc.target)}${mealsHTML(d)}${doneHTML()}${WaterUI.html()}
      <div class="card list-wrap">${Nav.row('data-dt="shopping"', 'Lista de la compra', 'Lo que necesitas para los días que elijas')}
        ${Nav.more('data-dt="more"', 'Tu gasto, ritmo previsto, tipo de día y fibra')}</div>`;
  }

  /* ---------- Sus páginas ---------- */
  function show(opts) {
    const pg = Nav.page(opts);
    page = pg;
    pg.onClose = () => { if (page === pg) page = null; };
    pg.el.addEventListener('click', dietClick);            // los mismos botones que en la pestaña
  }
  const refresh = () => { if (page) page.draw(); };

  function mealHTML(id) {
    const d = curDiet(), m = d && d.meals.find(x => x.id === id);
    if (!m) return '<p class="fine center">Esta comida ya no está en la dieta.</p>';
    const o = chosen(d, m), many = m.options.length > 1;
    const chips = m.options.map(x => `<button class="chip${x === o ? ' on' : ''}" data-dt="sel" data-opt="${esc(x.id)}">${esc(x.name)}</button>`).join('');
    const items = o && o.items.map(it => `<div><span>${esc(it.name)}</span><small>${esc(itemQtyText(it))}</small></div>`).join('');
    return `<div class="meal-page" data-meal="${esc(id)}">${many ? `<h3 class="section-title">¿Cuál toca?</h3><div class="chips">${chips}</div>` : ''}
      ${o ? `<div class="card"><p class="sub">${macroLine(Nutri.optionMacros(o))}</p><div class="meal-items">${items || '<p class="fine">Esta opción aún no tiene ingredientes.</p>'}</div></div>
        <button class="btn btn-secondary btn-block" data-dt="edit-opt" data-opt="${esc(o.id)}">${items ? 'Cambiar ingredientes' : 'Añadir ingredientes'}</button>`
      : `<p class="fine center">${m.options.length ? 'Elige una opción para que cuente en el día.' : 'Esta comida aún no tiene ninguna opción.'}</p>`}
      <button class="btn btn-ghost btn-block" data-dt="add-opt">${m.options.length ? '＋ Otra opción para esta comida' : '＋ Crear la primera'}</button></div>`;
  }
  function openMeal(id) {
    const d = curDiet(), m = d.meals.find(x => x.id === id), o = m && chosen(d, m);
    if (o && m.options.length === 1 && !o.items.length) editOption(d, m, o);     // vacía: directo a añadir ingredientes
    else if (m) show({ title: m.name, body: () => mealHTML(id) });
  }

  function expenseHTML(pc) {
    if (pc.bmr == null || pc.get == null) return profileHTML(pc);
    const type = [['auto', `Automático<small>hoy: ${dayTypeAuto() === 'train' ? 'entreno' : 'descanso'}</small>`], ['train', 'Entreno'], ['rest', 'Descanso']];
    return `<div class="card"><div class="stats stats-flat">
        <div class="stat"><div class="label">TMB</div><div class="val">${fK(pc.bmr)}</div></div>
        <div class="stat"><div class="label">GET${pc.realGet ? ' real' : ''}</div><div class="val">${fK(pc.get)}</div></div>
        <div class="stat"><div class="label">Objetivo</div><div class="val accent-t">${pc.target ? fK(pc.target.kcal) : '—'}</div></div></div>
      <div class="label">Tipo de día</div><div class="seg seg-small seg-block" id="day-seg">${type.map(([k, l]) => `<button data-day="${k}" class="${(S.dayType || 'auto') === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
  }
  function moreHTML() {
    const pc = profileCalc(), d = curDiet(), tot = Nutri.dayMacros(d ? selectedOptions(d) : []), a = Nutri.adherence(recentLogs());
    return `${expenseHTML(pc)}${theoryCardHTML(tot.kcal, pc)}${adjustCardHTML(pc)}
      <div class="card"><h2>Lo de hoy, al detalle</h2>${gkgLine(tot, pc.target, pc.kg)}<p class="fine">Fibra ${fM(tot.fiber)} g · Azúcar ${fM(tot.sugar)} g · Sal ${fM(tot.salt)} g</p></div>
      <div class="card"><h2>Días cumplidos</h2>${DietWeekUI.html()}<p class="fine">${a.marked ? `Últimas 4 semanas: <b>${a.ok}</b> de ${a.marked} días marcados (${fK(a.pct)}\u00a0%).` : 'Marca cada día si has seguido la dieta y aquí verás cómo vas.'}</p></div>
      ${WaterUI.detailHTML()}<p class="fine center">Datos nutricionales: USDA SR28 (dominio público) y tus alimentos.</p>`;
  }
  // Sin ninguna dieta creada no hay nada que enseñar: se queda en la pestaña, que ofrece crearla.
  const openMore = () => { if (curDiet()) show({ title: 'Más datos de tu dieta', body: moreHTML }); };
  const openShopping = () => { if (curDiet()) DietShopping.open(curDiet()); };

  return Object.freeze({ html, refresh, openMeal, openMore, openShopping });
})();

/* La llama dietRenderAll (diet.js) y paint.js la aplaza si no se ve. */
function renderDietTab() { document.getElementById('diet-root').innerHTML = DietTab.html(); }
