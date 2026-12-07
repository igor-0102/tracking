/* Tracking · lista de la compra de una dieta (antes openShopping en diet.js, mismo comportamiento).
   C69: tocar una fila la tacha (✓) y la manda al final; «Desmarcar todo»; «Copiar lista» copia solo lo que falta.
   Las marcas se guardan en S.shopDone por dieta y se borran solas al cambiar los días o las opciones (shop-marks.js). */
'use strict';

window.DietShopping = (() => {
  function linesOf(sel, days) {
    const portionOf = new Map();
    sel.filter(Boolean).forEach(o => o.items.forEach(it => { if (it.unit === 'portion' && it.portionG) portionOf.set(it.key, { name: it.portionName, g: it.portionG }); }));
    return Nutri.shoppingList(sel, days).map(x => {
      const p = portionOf.get(x.key);
      return { key: x.key, name: x.name, text: Nutri.fmtGrams(x.grams) + (p ? ` (≈ ${fmtN(Math.round(x.grams / p.g * 10) / 10)} × ${p.name})` : '') };
    });
  }

  function listHTML(ls) {
    const left = ls.filter(l => !l.done).length;
    const rows = ls.map(l => `<button class="pr-row shop-row${l.done ? ' done' : ''}" data-s="mark" data-key="${esc(l.key)}" aria-pressed="${l.done}"><span><i class="shop-check" aria-hidden="true">${l.done ? "✓" : ""}</i><em class="shop-name">${esc(l.name)}</em></span><b>${esc(l.text)}</b></button>`).join('');
    return `<div class="card-head shop-head"><span class="fine">${left ? `Faltan ${left} de ${ls.length}` : '¡Todo comprado!'} · toca para tachar</span>${left < ls.length ? '<button class="link" data-s="clear">Desmarcar todo</button>' : ''}</div>
      <div class="card list-wrap">${rows}</div>`;
  }

  function open(d) {
    const pg = openPage();
    let days = 7;
    const sel = selectedOptions(d);
    const sig = () => ShopMarks.sig(days, sel.map(o => o && o.id));
    const lines = () => ShopMarks.order(linesOf(sel, days), ShopMarks.marked(S.shopDone, d.id, sig()));
    const draw = () => {
      const ls = lines();
      pg.el.innerHTML = `
      <div class="page-bar"><button class="icon-btn" data-s="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>Lista de la compra</b><small>${esc(d.name)}</small></div><span></span></div>
      <div class="page-body">
        <div class="card"><div class="r-row" style="margin:0"><span>Días</span><span class="stepper"><button data-s="minus" aria-label="Un día menos">−</button><b>${days}</b><button data-s="plus" aria-label="Un día más">＋</button></span></div>
        <p class="fine" style="margin:10px 0 0">Con las opciones elegidas ahora: ${d.meals.map((m, i) => (sel[i] ? `${esc(m.name)} ${esc(sel[i].name)}` : null)).filter(Boolean).join(' · ') || 'ninguna'}.</p></div>
        ${ls.length ? `${listHTML(ls)}<button class="btn btn-secondary btn-block" data-s="copy">Copiar lista</button>` : '<p class="fine center" style="margin-top:30px">No hay ingredientes en las opciones elegidas.</p>'}
        <div style="height:40px"></div>
      </div>`;
    };
    // Al cambiar los días, las marcas de antes ya no valen: se borran del todo.
    const setDays = n => { days = n; S.shopDone = ShopMarks.set(S.shopDone, d.id, sig(), []); saveSettings(); draw(); };
    draw();
    pg.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-s]');
      if (!b) return;
      const a = b.dataset.s;
      if (a === 'back') popLayer();
      else if (a === 'plus') setDays(Math.min(31, days + 1));
      else if (a === 'minus') setDays(Math.max(1, days - 1));
      else if (a === 'mark') { S.shopDone = ShopMarks.toggle(S.shopDone, d.id, sig(), b.dataset.key); draw(); await saveSettings(); }
      else if (a === 'clear') { S.shopDone = ShopMarks.set(S.shopDone, d.id, sig(), []); draw(); await saveSettings(); }
      else if (a === 'copy') copy(d, days, lines().filter(l => !l.done));
    });
  }

  async function copy(d, days, ls) {
    if (!ls.length) return toast('Ya lo tienes todo');
    const text = `Lista de la compra · ${d.name} · ${days} ${days === 1 ? 'día' : 'días'}\n` + ls.map(l => `- ${l.name}: ${l.text}`).join('\n');
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) { ok = legacyCopy(text); }
    toast(ok ? 'Lista copiada' : 'No se pudo copiar');
  }

  return { open };
})();
