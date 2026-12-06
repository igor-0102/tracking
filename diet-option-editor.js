/* Tracking · dieta: editor de una opción de comida (ingredientes, cantidades, plantillas, duplicar y borrar).
   Sacado de diet.js (deuda técnica). Se carga justo después de diet.js. */
'use strict';

const optionTotalsHTML = m => `<div><b>${fK(m.kcal)}</b><small>kcal</small></div><div><b>${fM(m.p)}</b><small>Proteína</small></div><div><b>${fM(m.c)}</b><small>Carbos</small></div><div><b>${fM(m.f)}</b><small>Grasa</small></div>`;

function optionTotals(x) {
  const m = Nutri.optionMacros(x.opt);
  const el = x.pg.el.querySelector('.opt-total');
  if (el) el.innerHTML = optionTotalsHTML(m);
  const ex = x.pg.el.querySelector('.opt-extra');
  if (ex) ex.textContent = m.fiber || m.sugar || m.salt ? `Fibra ${fM(m.fiber)} g · Azúcar ${fM(m.sugar)} g · Sal ${fM(m.salt)} g` : '';
}
const optionItemHTML = (it, i) => `<div class="card ing" data-i="${i}">
          <div class="ing-top"><button class="ing-name" data-o="edit">${esc(it.name)}</button><button class="icon-btn icon-btn-sm danger" data-o="del" aria-label="Quitar">✕</button></div>
          <div class="ing-row">
            <span class="input-unit"><input class="ing-qty" inputmode="decimal" value="${fmtN(it.qty)}" aria-label="Cantidad"><em>${it.unit === 'portion' ? esc(it.portionName) : 'g'}</em></span>
            <small class="sub ing-mac">${macroLine(Nutri.itemMacros(it))}</small>
          </div>
        </div>`;
function drawOption(x) {
  const { d, meal, opt } = x;
  x.pg.el.innerHTML = `
      <div class="page-bar">
        <button class="icon-btn" data-o="back">${backIcon}</button>
        <div class="page-bar-title"><input class="wk-title" data-o="name" value="${esc(opt.name)}" aria-label="Nombre de la opción"><small>${esc(meal.name)} · ${esc(d.name)}</small></div>
        <button class="icon-btn" data-o="menu">${dotsIcon}</button>
      </div>
      <div class="opt-total-wrap"><div class="opt-total"></div><p class="fine center opt-extra"></p></div>
      <div class="page-body">
        ${opt.items.map(optionItemHTML).join('')}
        ${!opt.items.length ? '<p class="fine center" style="margin:26px 0 8px">Añade alimentos o un plato preparado para calcular sus calorías y nutrientes.</p>' : ''}
        <button class="btn btn-primary btn-block" data-o="add">＋ Añadir ingrediente</button>
        <button class="btn btn-secondary btn-block" data-o="prepared">Añadir plato preparado</button>
        ${Dt.templates.length ? '<button class="btn btn-ghost btn-block" data-o="tpl">Añadir desde plantilla</button>' : ''}
        <div style="height:60px"></div>
      </div>`;
  optionTotals(x);
}
function onOptionInput(e, x) {
  const t = e.target;
  if (t.classList.contains('ing-qty')) {
    const card = t.closest('[data-i]');
    const it = x.opt.items[+card.dataset.i];
    const v = parseFloat(t.value.replace(',', '.'));
    it.qty = isNaN(v) || v < 0 ? 0 : v;
    card.querySelector('.ing-mac').textContent = macroLine(Nutri.itemMacros(it));
    optionTotals(x);
    saveDiet(x.d);
  } else if (t.dataset.o === 'name') { x.opt.name = t.value.trim() || x.opt.name; saveDiet(x.d); }
}

/* Acciones. Cada una devuelve true si hay que guardar la dieta y volver a pintar. */
async function optionAdd(x) {
  const food = await pickFood();
  if (!food) return false;
  const item = await askQuantity(food);
  if (!item) return false;
  x.opt.items.push(item);
  rememberFood(food);
  return true;
}
async function optionEdit(x, i) {
  const it = x.opt.items[i];
  const item = await askQuantity({ key: it.key, name: it.name, per100: it.per100, portions: it.portions || (it.portionG ? [{ name: it.portionName, g: it.portionG }] : []) }, it);
  if (!item) return false;
  x.opt.items[i] = { ...item, id: it.id };
  return true;
}
function optionDel(x, i) {
  const it = x.opt.items.splice(i, 1)[0];
  toast(`Quitado: ${it.name}`, { action: 'Deshacer', ms: 5000, onAction: () => { x.opt.items.splice(i, 0, it); saveDiet(x.d); drawOption(x); } });
  return true;
}
async function optionTemplate(x) {
  const t = await actionSheet('Plantillas', Dt.templates.map(tp => ({ label: tp.name, sub: `${tp.items.length} ingredientes · ${fK(Nutri.optionMacros(tp).kcal)} kcal`, value: tp.id })));
  const tpl = Dt.templates.find(tp => tp.id === t);
  if (!tpl) return false;
  const v = await actionSheet(tpl.name, [{ label: 'Añadir sus ingredientes a esta opción', value: 'add' }, { label: 'Borrar plantilla', value: 'del', danger: true }]);
  if (v === 'add') x.opt.items.push(...cloneOption(tpl).items);
  else if (v === 'del') { Dt.templates = Dt.templates.filter(tp => tp !== tpl); await DB.del('templates', tpl.id); toast('Plantilla borrada'); }
  else return false;
  return true;
}
async function optionSaveTemplate(x) {
  const { meal, opt } = x;
  if (!opt.items.length) { toast('Añade ingredientes antes de guardarla'); return false; }
  const name = await promptText('Nombre de la plantilla', `${meal.name} ${opt.name}`);
  if (!name || !name.trim()) return false;
  const tpl = { ...cloneOption(opt), name: name.trim() };
  Dt.templates.push(tpl); await DB.put('templates', tpl); dietDerive();
  toast('Plantilla guardada');
  return true;
}
async function optionDuplicate(x) {
  const c = cloneOption(x.opt); c.name = nextOptionName(x.meal);
  x.meal.options.push(c); await saveDiet(x.d);
  toast(`Creada la opción ${c.name}`);
  return false;
}
async function optionRemove(x) {
  const { d, meal, opt } = x;
  const ok = await ask({ title: `¿Borrar la opción ${opt.name}?`, message: `${meal.name} · ${opt.items.length} ingredientes`, ok: 'Borrar', cancel: 'Cancelar', danger: true });
  if (!ok) return false;
  meal.options = meal.options.filter(o => o !== opt);
  if (d.sel[meal.id] === opt.id) { if (meal.options[0]) d.sel[meal.id] = meal.options[0].id; else delete d.sel[meal.id]; }
  await saveDiet(d);
  popLayer();
  return false;
}
async function optionMenu(x) {
  const v = await actionSheet(`${x.meal.name} · ${x.opt.name}`, [
    { label: 'Guardar como plantilla', sub: 'Para reutilizarla en otras comidas o dietas', value: 'save' },
    { label: 'Duplicar opción', value: 'dup' },
    { label: 'Borrar opción', value: 'del', danger: true },
  ]);
  if (v === 'save') return optionSaveTemplate(x);
  if (v === 'dup') return optionDuplicate(x);
  if (v === 'del') return optionRemove(x);
  return false;
}
async function onOptionClick(e, x) {
  const b = e.target.closest('[data-o]');
  if (!b || b.tagName === 'INPUT') return;
  const a = b.dataset.o;
  const i = +((b.closest('[data-i]') || {}).dataset?.i ?? -1);
  if (a === 'back') return popLayer();
  const actions = { add: () => optionAdd(x), prepared: () => addPreparedMeal(x.opt), edit: () => optionEdit(x, i), del: () => optionDel(x, i), tpl: () => optionTemplate(x), menu: () => optionMenu(x) };
  if (!actions[a] || !(await actions[a]())) return;      // addPreparedMeal: prepared-foods.js
  await saveDiet(x.d);
  drawOption(x);
}

function editOption(d, meal, opt) {
  const pg = openPage(), x = { d, meal, opt, pg };
  pg.onClose = () => dietRenderAll();
  drawOption(x);
  pg.el.addEventListener('input', e => onOptionInput(e, x));
  pg.el.addEventListener('click', e => onOptionClick(e, x));
}
