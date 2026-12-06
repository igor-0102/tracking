/* Tracking · comparar dos fotos de progreso (misma postura, dos fechas) con la diferencia de peso y medidas (C18b). */
'use strict';

window.PhotosCompare = (() => {
  let urls = [];
  const free = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };
  const signed = (v, unit) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtN(Math.abs(v))} ${unit}`;

  function diffHTML(from, to) {
    const d = Photos.differences(entries, typeof measures === 'undefined' ? [] : measures, from, to);
    const names = Object.fromEntries(typeof MEASURES === 'undefined' ? [] : MEASURES);
    const rows = [d.kg != null ? `<div><span class="label">Peso</span><b>${signed(d.kg, 'kg')}</b></div>` : '']
      .concat(d.measures.map(m => `<div><span class="label">${esc(names[m.key] || m.key)}</span><b>${signed(m.cm, 'cm')}</b></div>`)).join('');
    return rows ? `<div class="pf-result cmp-diff">${rows}</div>` : '<p class="fine center">Sin peso ni medidas para comparar en esas fechas.</p>';
  }
  const imgFor = (all, date, posture) => {
    const p = all.find(x => x.date === date && x.posture === posture);
    if (!p) return '';
    const url = URL.createObjectURL(p.blob); urls.push(url);
    return url;
  };
  const dateSelect = (name, dates, cur) => `<select data-cmp="${name}" aria-label="${name === 'from' ? 'Fecha de antes' : 'Fecha de después'}">${dates.map(d =>
    `<option value="${d}" ${d === cur ? 'selected' : ''}>${fmtD(F.dayMonYear, d)}</option>`).join('')}</select>`;

  function bodyHTML(all, st) {
    free();
    const a = imgFor(all, st.from, st.posture), b = imgFor(all, st.to, st.posture);
    const pics = st.slider
      ? `<div class="cmp-slider" style="--cut:${st.cut}%"><img src="${a}" alt="Antes"><img class="cmp-after" src="${b}" alt="Después"><span class="cmp-line"></span></div>
         <input type="range" min="0" max="100" value="${st.cut}" data-cmp="cut" aria-label="Antes o después" class="cmp-range">`
      : `<div class="cmp-pair"><figure><img src="${a}" alt="Antes"><figcaption>Antes</figcaption></figure><figure><img src="${b}" alt="Después"><figcaption>Después</figcaption></figure></div>`;
    return `<div class="seg seg-small seg-block">${Photos.POSTURES.map(p => `<button data-cmp-posture="${p}" class="${p === st.posture ? 'on' : ''}">${PhotosUI.postureName(p)}</button>`).join('')}</div>
      <div class="cmp-dates">${dateSelect('from', st.dates, st.from)}<span>→</span>${dateSelect('to', st.dates, st.to)}</div>
      ${pics}
      <div class="seg seg-small seg-block cmp-mode"><button data-cmp-mode="pair" class="${st.slider ? '' : 'on'}">Lado a lado</button><button data-cmp-mode="slider" class="${st.slider ? 'on' : ''}">Deslizar</button></div>
      ${diffHTML(st.from, st.to)}`;
  }

  async function open() {
    const all = await PhotosStore.all();
    const first = Photos.defaultComparison(all);
    if (!first || first.dates.length < 2) return toast('Necesitas al menos dos fotos de la misma postura en fechas distintas');
    const st = { ...first, slider: false, cut: 50 };
    const page = openPage();
    page.onClose = free;
    const draw = () => {
      page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-cmp-back aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>Comparar fotos</b><small>${PhotosUI.postureName(st.posture)}</small></div><span></span></div>
        <div class="page-body cmp-body">${bodyHTML(all, st)}</div>`;
    };
    draw();
    page.el.addEventListener('click', e => {
      if (e.target.closest('[data-cmp-back]')) return popLayer();
      const p = e.target.closest('[data-cmp-posture]');
      if (p) {
        const c = Photos.defaultComparison(all, p.dataset.cmpPosture);
        if (!c || c.dates.length < 2) return toast('Hay menos de dos fotos de esa postura');
        Object.assign(st, c); return draw();
      }
      const m = e.target.closest('[data-cmp-mode]');
      if (m) { st.slider = m.dataset.cmpMode === 'slider'; draw(); }
    });
    page.el.addEventListener('input', e => {
      if (e.target.dataset.cmp === 'cut') { st.cut = +e.target.value; page.el.querySelector('.cmp-slider').style.setProperty('--cut', st.cut + '%'); }
    });
    page.el.addEventListener('change', e => {
      const k = e.target.dataset.cmp;
      if (k === 'from' || k === 'to') { st[k] = e.target.value; draw(); }
    });
  }

  document.addEventListener('click', e => { if (e.target.closest('[data-photos-compare]')) open(); });
  return { open };
})();
