/* Tracking · Entreno → Correr → «Mis zapatillas» (C38): km de cada par, aviso al gastarse y par de cada actividad.
   Lista en S.shoes (va en la copia de seguridad); el par de cada actividad es el campo shoeId del recorrido. */
'use strict';

window.RunShoes = (() => {
  const list = () => S.shoes || [];
  const uses = type => Shoes.USES_SHOES.includes(type);
  const km = () => Shoes.kmByShoe(list(), TracksStore.all());
  const save = async shoes => { S.shoes = shoes; await saveSettings(); RunPages.refresh(); };

  const forNew = type => { const id = Shoes.defaultFor(list(), type); return id ? { shoeId: id } : null; };

  function warnOnce() {
    const warned = S.shoeWarned || {};
    const fresh = Shoes.warnings(list(), TracksStore.all()).filter(w => !warned[w.shoe.id]);
    if (!fresh.length) return;
    fresh.forEach(w => { warned[w.shoe.id] = true; });
    S.shoeWarned = warned; saveSettings();
    const w = fresh[0];
    toast(`Tus zapatillas ${w.shoe.name} llevan ${Math.round(w.km)} km: quizá toque cambiarlas`);
  }

  // Su página: tocar un par abre su menú.
  function pageHTML() {
    const k = km(), shoes = [...list()].sort((a, b) => !!a.retired - !!b.retired);
    const row = s => { const v = k.get(s.id) || 0, p = Math.min(1, v / (s.alertKm || Shoes.DEFAULT_ALERT_KM));
      return `<button class="hist-row shoe-row" data-shoe="${esc(s.id)}"><span class="hist-date">${s.isDefault ? '★ ' : ''}${esc(s.name)}<small>${Math.round(v)} de ${s.alertKm} km${s.retired ? ' · retiradas' : ''}</small>
        <div class="progress shoe-bar${p >= 0.95 ? ' warn' : ''}"><div style="width:${Math.round(p * 100)}%"></div></div></span>${chevIcon}</button>`; };
    return `${shoes.length ? `<div class="card list-wrap">${shoes.map(row).join('')}</div>` : '<p class="fine center">Apunta tus zapatillas para saber cuántos km llevan y cuándo cambiarlas (suelen durar 500–800 km).</p>'}
      <button class="btn ${shoes.length ? 'btn-secondary' : 'btn-primary'} btn-block" data-shoe-add>＋ Añadir zapatillas</button>
      ${shoes.length ? '<p class="fine">★ son las que se ponen solas a cada carrera o caminata nueva.</p>' : ''}`;
  }

  const menuItems = t => (uses(t.type) && list().length ? [{ label: `Zapatillas: ${list().find(s => s.id === t.shoeId)?.name || 'ninguna'}`, value: 'shoe' }] : []);
  async function choose(t) {
    const v = await actionSheet('¿Con qué zapatillas?', [{ label: 'Ninguna', value: 'none', on: !t.shoeId },
      ...list().filter(s => !s.retired || s.id === t.shoeId).map(s => ({ label: s.name, sub: `${Math.round(km().get(s.id) || 0)} km`, value: s.id, on: s.id === t.shoeId }))]);
    if (v == null) return;
    const c = { ...t };
    if (v === 'none') delete c.shoeId; else c.shoeId = v;
    await TracksStore.put(c); Object.assign(t, c); if (v === 'none') delete t.shoeId;
    RunUI.render(); toast('Zapatillas cambiadas');
  }

  function addShoe() {
    const pg = openPage();
    const num = (id, v) => `<input class="iv-in" id="${id}" type="number" inputmode="decimal" min="0" value="${v}">`;
    pg.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-sh="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>Añadir zapatillas</b></div><button class="btn btn-small btn-primary" data-sh="save">Guardar</button></div>
      <div class="page-body"><input class="big-name" id="sh-name" placeholder="Nombre (p. ej. Rojas de asfalto)" maxlength="40">
      <div class="card form-card"><label class="field"><span>Km que ya llevan</span>${num('sh-start', 0)}</label>
      <label class="field"><span>Avisar a los… km</span>${num('sh-alert', Shoes.DEFAULT_ALERT_KM)}</label></div>
      <p class="fine">Al guardar una carrera o una caminata se le ponen tus zapatillas de siempre (★). Puedes cambiarlas en el menú ⋯ de la actividad.</p></div>`;
    pg.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-sh]');
      if (!b) return;
      if (b.dataset.sh === 'save') {
        const val = id => parseFloat(String(pg.el.querySelector('#' + id).value).replace(',', '.'));
        const name = pg.el.querySelector('#sh-name').value.trim();
        if (!name) return toast('Ponles un nombre');
        let shoes = [...list(), Shoes.create({ id: uid(), name, startKm: val('sh-start'), alertKm: val('sh-alert') })];
        if (!shoes.some(x => x.isDefault && !x.retired)) shoes = Shoes.setDefault(shoes, shoes[shoes.length - 1].id);
        await save(shoes); toast('Zapatillas añadidas');
      }
      popLayer();
    });
  }
  async function shoeMenu(s) {
    const v = await actionSheet(s.name, [...(!s.retired && !s.isDefault ? [{ label: 'Usar siempre estas', value: 'def' }] : []),
      { label: s.retired ? 'Volver a usarlas' : 'Retirar', sub: s.retired ? '' : 'Ya no las usas; se guardan sus km', value: 'ret' },
      { label: 'Borrar', sub: 'Las actividades se quedan sin zapatillas', value: 'del', danger: true }]);
    if (v === 'def') await save(Shoes.setDefault(list(), s.id));
    else if (v === 'ret') await save(list().map(x => (x.id === s.id ? { ...x, retired: !x.retired, isDefault: false } : x)));
    else if (v === 'del' && await ask({ title: '¿Borrar estas zapatillas?', message: `«${s.name}» desaparece de la lista. Tus actividades no se borran.`, ok: 'Borrar', cancel: 'Cancelar', danger: true })) {
      for (const t of Shoes.tracksWithout(TracksStore.all(), s.id)) await TracksStore.put(t);
      await save(Shoes.remove(list(), s.id));
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-shoe], [data-shoe-add]');
    if (!b) return;
    const s = list().find(x => x.id === b.dataset.shoe);
    if (s) shoeMenu(s); else addShoe();
  });
  return { forNew, pageHTML, menuItems, choose, warnOnce };
})();
