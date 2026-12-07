/* Tracking · C76–C77 · tarjeta «Grasa corporal estimada» en Peso → Medidas (con estatura, sexo, cintura y cuello;
   cadera en mujeres) y cintura ÷ estatura. Cálculos en body-fat.js. Frases neutras, sin juicios. */
'use strict';

window.BodyFatUI = (() => {
  const n1 = v => String(v).replace('.', ',');
  const arrow = d => (Math.abs(d) < 0.005 ? '→' : d < 0 ? '↓' : '↑');

  // Puntos distintos más recientes (los días que no cambian nada no se repiten).
  function recent(hist, key, max = 6) {
    const out = [];
    for (const h of hist) if (h[key] != null && (!out.length || out[out.length - 1].v !== h[key])) out.push({ date: h.date, v: h[key] });
    return out.slice(-max);
  }

  function missing() {
    const last = k => measures.some(m => m.v[k] > 0);
    const out = [];
    if (!S.height) out.push('estatura'); if (!S.sex) out.push('sexo');
    if (!last('cintura')) out.push('cintura'); if (!last('cuello')) out.push('cuello');
    if (S.sex === 'm' && !last('cadera')) out.push('cadera');
    return out;
  }

  function html() {
    if (!measures.length) return '';
    const hist = BodyFat.history(measures, { sex: S.sex, cm: S.height });
    const fat = recent(hist, 'pct'), rat = recent(hist, 'ratio');
    if (!fat.length && !rat.length) {
      const m = missing();
      return m.length ? `<p class="fine center">Para estimar tu grasa corporal falta: ${m.join(', ')} (estatura y sexo en Dieta → Tu perfil).</p>` : '';
    }
    const lastF = fat[fat.length - 1], lastR = rat[rat.length - 1];
    const trend = fat.length > 1 ? `<p class="fine">Últimas medidas: ${fat.map(f => `${n1(f.v)} %`).join(' → ')}</p>` : '';
    const rLine = lastR ? `<div class="bf-row"><span>Cintura ÷ estatura</span><b>${n1(lastR.v.toFixed(2))} ${rat.length > 1 ? arrow(lastR.v - rat[rat.length - 2].v) : ''}</b></div>
      <p class="fine">Por debajo de 0,5 suele considerarse saludable.</p>` : '';
    return `<div class="card bf-card"><div class="card-head"><h2>Grasa corporal estimada</h2>${lastF ? `<b class="bf-val">≈ ${n1(Math.round(lastF.v))} %</b>` : ''}</div>
      ${lastF ? `${trend}<p class="fine">Es una estimación con la cinta métrica (fórmula de la Marina de EE. UU., ±3–4 %); sirve para ver la tendencia.</p>`
        : `<p class="fine">Para el % de grasa falta: ${missing().join(', ')}.</p>`}${rLine}</div>`;
  }

  return { html };
})();
