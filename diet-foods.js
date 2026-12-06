/* Tracking · dieta: buscar alimentos (recientes, favoritos, mis alimentos y bases), cantidad y alimentos propios.
   Sacado de diet.js (deuda técnica). Se carga justo después de diet.js. */
'use strict';

const isFav = key => (S.favFoods || []).some(f => f.key === key);
const slimFood = f => ({ key: f.key, name: f.name, per100: f.per100, portions: f.portions || [] });
function rememberFood(food) {
  S.recentFoods = [slimFood(food), ...(S.recentFoods || []).filter(f => f.key !== food.key)].slice(0, 25);
  saveSettings();
}
function toggleFav(food) {
  S.favFoods = isFav(food.key) ? S.favFoods.filter(f => f.key !== food.key) : [slimFood(food), ...(S.favFoods || [])];
  saveSettings();
}
const foodRow = f => `<div class="food-row" data-key="${esc(f.key)}">
  <button class="food-main"><span>${esc(f.name)}</span><small>${fK(f.per100.kcal)} kcal · P ${fM(f.per100.p)} · C ${fM(f.per100.c)} · G ${fM(f.per100.f)} <i>por 100 g</i></small></button>
  ${f.key.startsWith('c:') ? '<button class="food-side" data-fa="edit" aria-label="Editar">✎</button>' : ''}
  <button class="food-side fav${isFav(f.key) ? ' on' : ''}" data-fa="fav" aria-label="Favorito">${starIcon}</button>
</div>`;

/* ----- Buscar un alimento ----- */
const pickFoodHTML = () => `<div class="grabber"></div><h2>Añadir ingrediente</h2>
      <div class="search"><input type="search" id="fd-q" placeholder="Buscar alimento: pollo, arroz, huevo…" autocomplete="off"></div>
      <label class="usda-toggle"><input type="checkbox" class="switch" id="fd-usda" ${S.usdaSearch ? 'checked' : ''}><span>Buscar también en la base completa <small>8.789 alimentos, en inglés («chicken», «rice»)</small></span></label>
      <div class="pick-list" id="fd-list"></div>
      <button class="btn btn-ghost btn-block" id="fd-new">＋ Crear alimento a mano</button>`;
const foodSection = (title, foods) => (foods.length ? `<div class="pick-title">${title}</div>${foods.map(foodRow).join('')}` : '');

// Pinta la lista: sin texto, favoritos, recientes y mis alimentos; con texto, los resultados.
function pickFoodDraw(st) {
  st.shown = new Map();
  const txt = st.q.value.trim();
  if (!txt) {
    const favs = S.favFoods || [], rec = (S.recentFoods || []).filter(f => !isFav(f.key));
    const mine = Dt.foods.map(Foods.customToFood).filter(f => !isFav(f.key));
    [...favs, ...rec, ...mine].forEach(f => st.shown.set(f.key, f));
    st.list.innerHTML = foodSection('Favoritos', favs) + foodSection('Recientes', rec) + foodSection('Mis alimentos', mine)
      || '<p class="fine center" style="margin:18px 0">Escribe para buscar. Aquí aparecerán tus alimentos recientes y favoritos.</p>';
    return;
  }
  const r = Foods.search(txt, { usda: st.usda.checked }), on = st.usda.checked;
  r.forEach(f => st.shown.set(f.key, f));
  st.list.innerHTML = r.length ? r.map(foodRow).join('')
    : `<p class="fine center" style="margin:18px 0">Sin resultados para «${esc(txt)}».${on ? '' : ' Prueba a activar la base completa (en inglés) o'} ${on ? 'Puedes' : ''} crea${on ? 'r' : ''} el alimento a mano.</p>`;
}
async function pickFoodUsda(st) {
  S.usdaSearch = st.usda.checked; saveSettings();
  if (st.usda.checked && !Foods.usdaReady()) {
    st.list.innerHTML = '<p class="fine center" style="margin:18px 0">Cargando la base completa…</p>';
    const ok = await Foods.loadUsda();
    if (!ok) { toast('No se pudo cargar la base completa'); st.usda.checked = false; S.usdaSearch = false; saveSettings(); }
  }
  pickFoodDraw(st);
}
function pickFoodClick(e, st) {
  if (e.target.closest('#fd-new')) { st.result = { __new: st.q.value.trim() }; closeSheet(); return; }
  const row = e.target.closest('.food-row');
  if (!row) return;
  const f = st.shown.get(row.dataset.key);
  if (!f) return;
  const side = e.target.closest('[data-fa]');
  if (side && side.dataset.fa === 'fav') { toggleFav(f); side.classList.toggle('on', isFav(f.key)); return; }
  if (side && side.dataset.fa === 'edit') { st.result = { __edit: f.key.slice(2) }; closeSheet(); return; }
  st.result = f; closeSheet();
}
function pickFood() {
  return new Promise(res => {
    genSheet.innerHTML = pickFoodHTML();
    const st = { result: null, shown: new Map(), timer: 0, q: $('#fd-q', genSheet), list: $('#fd-list', genSheet), usda: $('#fd-usda', genSheet) };
    st.q.addEventListener('input', () => { clearTimeout(st.timer); st.timer = setTimeout(() => pickFoodDraw(st), 120); });
    st.usda.addEventListener('change', () => pickFoodUsda(st));
    genSheet.onclick = e => pickFoodClick(e, st);
    if (S.usdaSearch && !Foods.usdaReady()) Foods.loadUsda().then(() => pickFoodDraw(st));
    pickFoodDraw(st);
    openSheet(genSheet, async () => {
      genSheet.onclick = null;
      const r = st.result;
      if (r && (r.__new != null || r.__edit)) {
        const created = await editCustomFood(r.__edit ? Dt.foods.find(x => x.id === r.__edit) : null, r.__new || '');
        res(created || (await pickFood()));
      } else res(r);
    });
    setTimeout(() => st.q.focus(), 280);
  });
}

// Cantidad: gramos o una de las porciones del alimento. Devuelve el ingrediente listo, o null.
function askQuantity(food, current = null) {
  return new Promise(res => {
    let result = null;
    const portions = food.portions || [];
    let unit = current ? (current.unit === 'portion' ? portions.findIndex(p => p.name === current.portionName && p.g === current.portionG) : -1) : -1;
    if (current && current.unit === 'portion' && unit < 0) unit = -1;
    let qty = current ? current.qty : 100;
    if (current && current.unit === 'portion' && unit < 0) qty = Nutri.itemGrams(current);
    const build = () => {
      const p = portions[unit];
      return { id: uid(), key: food.key, name: food.name, qty, unit: p ? 'portion' : 'g', portionName: p ? p.name : null, portionG: p ? p.g : null, per100: { ...food.per100 }, portions };
    };
    const preview = () => {
      const m = Nutri.itemMacros(build());
      $('#qt-prev', genSheet).innerHTML = `<div><b>${fK(m.kcal)}</b><small>kcal</small></div><div><b>${fM(m.p)}</b><small>Proteína</small></div><div><b>${fM(m.c)}</b><small>Carbos</small></div><div><b>${fM(m.f)}</b><small>Grasa</small></div>`;
      $('#qt-unit', genSheet).textContent = portions[unit] ? portions[unit].name : 'g';
      $('#qt-g', genSheet).textContent = portions[unit] ? `= ${Nutri.fmtGrams(Nutri.itemGrams(build()))}` : '';
    };
    genSheet.innerHTML = `<div class="grabber"></div><h2>${esc(food.name)}</h2>
      <p class="fine center">Por 100 g: ${fK(food.per100.kcal)} kcal · P ${fM(food.per100.p)} · C ${fM(food.per100.c)} · G ${fM(food.per100.f)}</p>
      ${portions.length ? `<div class="chips chips-center" id="qt-units"><button class="chip${unit < 0 ? ' on' : ''}" data-u="-1">Gramos</button>${portions.map((p, i) => `<button class="chip${unit === i ? ' on' : ''}" data-u="${i}">${esc(p.name)} (${fmtN(p.g)} g)</button>`).join('')}</div>` : ''}
      <div class="weight-input"><input id="qt-in" type="text" inputmode="decimal" value="${fmtN(qty)}" aria-label="Cantidad"><span id="qt-unit">g</span></div>
      <p class="fine center" id="qt-g"></p>
      <div class="opt-total" id="qt-prev"></div>
      <button class="btn btn-primary btn-block btn-big" id="qt-ok" style="margin-top:14px">${current ? 'Guardar' : 'Añadir'}</button>`;
    const inp = $('#qt-in', genSheet);
    inp.addEventListener('input', () => { const v = parseFloat(inp.value.replace(',', '.')); qty = isNaN(v) || v < 0 ? 0 : v; preview(); });
    genSheet.onclick = e => {
      const u = e.target.closest('[data-u]');
      if (u) {
        const nu = +u.dataset.u;
        if (nu !== unit) { unit = nu; qty = unit < 0 ? 100 : 1; inp.value = fmtN(qty); }
        $$('#qt-units .chip', genSheet).forEach(c => c.classList.toggle('on', c === u));
        preview();
        return;
      }
      if (e.target.closest('#qt-ok')) {
        if (!(qty > 0)) return toast('Escribe una cantidad');
        result = build(); closeSheet();
      }
    };
    preview();
    openSheet(genSheet, () => { genSheet.onclick = null; res(result); });
    setTimeout(() => { inp.focus(); inp.select(); }, 280);
  });
}

/* ----- Alimentos propios ----- */
function customFoodHTML(c, existing) {
  const v = k => (c.per100[k] != null && c.per100[k] !== 0 ? fmtN(c.per100[k]) : (existing && ['kcal', 'p', 'c', 'f'].includes(k) ? '0' : ''));
  const p0 = (c.portions || [])[0];
  const row = (k, label, unit, req) => `<label class="field"><span>${label}${req ? '' : ' <small class="sub">(opcional)</small>'}</span><span class="input-unit"><input data-cf="${k}" type="text" inputmode="decimal" value="${v(k)}" placeholder="${req ? '0' : '—'}"><em>${unit}</em></span></label>`;
  return `<div class="grabber"></div><h2>${existing ? 'Editar alimento' : 'Crear alimento'}</h2>
      <input class="big-name" id="cf-name" placeholder="Nombre del alimento" value="${esc(c.name)}">
      <p class="fine">Valores por 100 g (los de la etiqueta del producto).</p>
      <div class="card form-card">
        ${row('kcal', 'Calorías', 'kcal', true)}${row('p', 'Proteínas', 'g', true)}${row('c', 'Carbohidratos', 'g', true)}${row('f', 'Grasas', 'g', true)}
        ${row('fiber', 'Fibra', 'g')}${row('sugar', 'Azúcares', 'g')}${row('salt', 'Sal', 'g')}
      </div>
      <p class="fine">Porción habitual (opcional), por ejemplo «unidad» = 125 g.</p>
      <div class="card form-card">
        <label class="field"><span>Nombre de la porción</span><span class="input-unit"><input id="cf-pn" type="text" value="${p0 ? esc(p0.name) : ''}" placeholder="unidad" style="width:120px"></span></label>
        <label class="field"><span>Peso de la porción</span><span class="input-unit"><input id="cf-pg" type="text" inputmode="decimal" value="${p0 ? fmtN(p0.g) : ''}" placeholder="—"><em>g</em></span></label>
      </div>
      <button class="btn btn-primary btn-block btn-big" id="cf-ok" style="margin-top:14px">Guardar alimento</button>
      ${existing ? '<button class="btn btn-danger-ghost btn-block" id="cf-del">Borrar alimento</button>' : ''}`;
}
async function deleteCustomFood(c) {
  Dt.foods = Dt.foods.filter(x => x.id !== c.id);
  await DB.del('foods', c.id);
  S.favFoods = (S.favFoods || []).filter(f => f.key !== 'c:' + c.id);
  S.recentFoods = (S.recentFoods || []).filter(f => f.key !== 'c:' + c.id);
  saveSettings(); dietDerive();
  toast('Alimento borrado. Las opciones que ya lo usaban lo conservan.');
  closeSheet();
}
// Lee y comprueba los valores por 100 g del formulario. Devuelve { per100 } o { error }.
function readCustomFood() {
  const per100 = {};
  for (const inp of $$('[data-cf]', genSheet)) {
    const k = inp.dataset.cf, raw = inp.value.trim();
    const n = raw === '' ? 0 : parseFloat(raw.replace(',', '.'));
    if (isNaN(n) || n < 0) return { error: 'Hay un valor que no es un número válido' };
    per100[k] = n;
  }
  if (per100.kcal > 900) return { error: 'Las calorías por 100 g no pueden pasar de 900' };
  if (per100.p + per100.c + per100.f > 100.5) return { error: 'Proteínas + carbohidratos + grasas no pueden sumar más de 100 g' };
  if (!per100.kcal && !per100.p && !per100.c && !per100.f) return { error: 'Rellena al menos las calorías o algún macro' };
  return { per100 };
}
// Guarda el alimento y actualiza favoritos y recientes. Devuelve el alimento (formato de Foods) o null si falta algo.
async function saveCustomFood(c, existing) {
  const nm = $('#cf-name', genSheet).value.trim();
  if (!nm) { toast('Ponle un nombre al alimento'); return null; }
  const { per100, error } = readCustomFood();
  if (error) { toast(error); return null; }
  const pn = $('#cf-pn', genSheet).value.trim(), pg = parseFloat($('#cf-pg', genSheet).value.replace(',', '.'));
  c.name = nm; c.per100 = per100;
  c.portions = pg > 0 ? [{ name: pn || 'porción', g: pg }] : [];
  if (!existing) Dt.foods.push(c);
  await DB.put('foods', c);
  dietDerive();
  const food = Foods.customToFood(c);
  const up = l => (l || []).map(f => (f.key === food.key ? slimFood(food) : f));
  S.favFoods = up(S.favFoods); S.recentFoods = up(S.recentFoods); saveSettings();
  toast(existing ? 'Alimento actualizado' : 'Alimento creado');
  return food;
}
// Crear o editar un alimento personalizado. Devuelve el alimento (formato de Foods) o null.
function editCustomFood(existing, name = '') {
  return new Promise(res => {
    let result = null;
    const c = existing || { id: uid(), name, per100: {}, portions: [] };
    genSheet.innerHTML = customFoodHTML(c, existing);
    genSheet.onclick = async e => {
      if (e.target.closest('#cf-del')) return deleteCustomFood(c);
      if (!e.target.closest('#cf-ok')) return;
      const food = await saveCustomFood(c, existing);
      if (food) { result = food; closeSheet(); }
    };
    openSheet(genSheet, async () => {
      genSheet.onclick = null;
      if (result && !existing) res(await askQuantityThenFood(result)); else res(null);
    });
    if (!existing) setTimeout(() => $('#cf-name', genSheet).focus(), 280);
  });
}
// Tras crear un alimento se sigue el flujo normal: devolverlo para pedir la cantidad.
const askQuantityThenFood = food => Promise.resolve(food);
