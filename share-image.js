/* Tracking · v3.19.0 · compartir como imagen (1080 × 1350): un entreno, una carrera o tu año (year-review-ui.js). Se dibuja en
   el móvil (SVG → PNG), sin internet y sin tus notas. Primero se enseña; al compartir, la app abre el menú de Android y el
   navegador comparte o descarga. */
'use strict';

window.ShareImage = (() => {
  const W = 1080, H = 1350, SIDE = 72;
  const FONT = 'Roboto, system-ui, -apple-system, "Segoe UI", sans-serif';
  const INK = '#eef1f7', MUTED = '#9aa3b7';
  // Los colores del dibujo del cuerpo, como en la app en oscuro (dentro de la imagen no llegan los estilos de la página).
  const CSS = `text{font-family:${FONT.replace(/"/g, "'")};font-weight:800;fill:${INK}}.m{fill:${MUTED};font-weight:600}.g{fill:#f5b14c}.u{fill:#3fd18e}
    .skin{fill:#39415a;stroke:#39415a}.mu{fill:#39415a;stroke:#151a27;stroke-width:1.3}.outline,.detail{fill:none;stroke:#151a27;stroke-width:1.5}
    .n1{fill:#4a69c4}.n2{fill:#7598f5}.n3{fill:#b4ccff}`;
  const xml = v => esc(String(v)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

  /* ---------- Piezas ---------- */
  let ruler = null;
  function width(text, size, weight = 800) {
    ruler = ruler || document.createElement('canvas').getContext('2d');
    ruler.font = `${weight} ${size}px ${FONT}`;
    return ruler.measureText(text).width;
  }
  // El texto entero, más pequeño si no cabe; y si ni así, cortado con «…».
  function fit(text, max, size, min, weight = 800) {
    let s = size, t = String(text);
    while (s > min && width(t, s, weight) > max) s -= 2;
    while (t.length > 1 && width(t, s, weight) > max) t = `${t.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
    return { t: xml(t), s };
  }
  const line = (x, y, { t, s }, cls = '', extra = '') => `<text x="${x}" y="${y}" font-size="${s}" class="${cls}" ${extra}>${t}</text>`;
  const say = (x, y, text, size, cls = '', extra = '') => line(x, y, { t: xml(text), s: size }, cls, extra);
  function pill(y, text) {
    const f = fit(text, W - SIDE * 2 - 72, 42, 30);
    return `<rect x="${SIDE}" y="${y}" width="${W - SIDE * 2}" height="104" rx="34" fill="#f5b14c" fill-opacity=".14"/>${line(SIDE + 36, y + 67, f, 'g')}`;
  }
  const frame = inside => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style>${CSS}</style>
    <defs><linearGradient id="bg" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#232b45"/><stop offset=".65" stop-color="#0e1015"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>${inside}${say(W - SIDE, H - 66, 'Tracking', 34, 'm', 'text-anchor="end"')}</svg>`;
  function body(view, levels, x, y, h) {
    return BodyMap.svg(view, { levels }).replace('<svg ', `<svg x="${x}" y="${y}" width="${Math.round(h * 200 / 460)}" height="${h}" `);
  }

  /* ---------- Un entreno ---------- */
  function workoutSVG(w) {
    const levels = MuscleMap.paint(MusclesUI.count([w]).zones, MuscleMap.STEPS.one), drawn = Object.keys(levels).length > 0, unit = GymUnits.unitFor('weight');
    const title = fit(w.title, W - SIDE * 2, 104, 56), vol = wVolume(w), km = w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.km || 0), 0), 0), x = drawn ? 690 : SIDE;
    const facts = [['Duración', fmtDur(w.end - w.start), ''], ...(km ? [['Distancia', GymUnits.formatDistance(km), GymUnits.unitFor('distance')]] : []),
      ...(vol ? [['Volumen', GymUnits.formatVolume(vol), unit]] : []), ...(wSetCount(w) && !km ? [['Series', wSetCount(w), '']] : [])];
    const numbers = facts.map(([label, value, u], i) => `${say(x, 470 + i * 170, label, 34, 'm')}<text x="${x}" y="${536 + i * 170}" font-size="60">${xml(value)}${u ? `<tspan font-size="36" dx="10" fill="${MUTED}">${u}</tspan>` : ''}</text>`).join('');
    const recs = WorkoutCompare.records(workoutPRs(w)), more = recs.length - 1;
    // Sin récords, lo que has movido («lo que pesan 9 coches»).
    const like = WorkoutCompare.lifted(vol), rec = recs.length ? pill(1070, `🏆 ${exName(recs[0].exId)} · ${recs[0].value}${more ? ` y ${more} más` : ''}`) : like ? pill(1070, `He movido ${like}`) : '';
    const muscles = WorkoutMuscle.byDay([w], id => ExerciseMuscleGuess.label(exById.get(id)), () => 'x').get('x')?.muscles.filter(m => MuscleMap.GROUPS.includes(m)) || [];
    return frame(`${line(SIDE, 172, title)}${say(SIDE, 238, cap(fmtD(F.longDate, localISO(w.start))), 40, 'm')}
      ${drawn ? body('front', levels, 54, 330, 660) + body('back', levels, 350, 330, 660) : ''}${numbers}${rec}
      ${line(SIDE, H - 66, fit(muscles.slice(0, 4).join(' · '), 720, 34, 26, 600), 'm')}`);
  }

  /* ---------- Una actividad: el recorrido (sin mapa debajo) o la curva del pulso ---------- */
  // El dibujo de la miniatura (RunThumb), 17 veces más grande y centrado entre la fecha y las cifras.
  function runDrawing(t) {
    const r = RunThumb.route(Gpx.unpack(t.points), 400), d = r ? r.d : RunThumb.pulse(TrackPack.unpack(t.series && t.series.hr)), k = 17;
    if (!d) return '';
    const dot = ([x, y], color) => `<circle cx="${x}" cy="${y}" r="1" fill="${color}"/>`;
    return `${r ? '' : say(SIDE, 340, 'Pulso', 34, 'm')}<g transform="translate(${W / 2 - RunThumb.W * k / 2} ${650 - RunThumb.H * k / 2}) scale(${k})"><path d="${d}" fill="none" stroke="${r ? '#7aa2ff' : '#ff7a7a'}" stroke-width=".6" stroke-linejoin="round" stroke-linecap="round"/>${
      r ? dot(r.start, '#3fd18e') + dot(r.end, '#ff7a7a') : ''}</g>`;
  }
  function runSVG(t, w) {
    const s = t.summary, [label, rate] = RunParts.rate(t), facts = [['Distancia', RunUI.dist(s.km)], ['Tiempo', RunStats.fmtTime(s.movingSec * 1000)], [label, rate.replace('min/', '/')]];
    const numbers = facts.map(([name, value], i) => {
      const [n, unit = ''] = String(value).split(' '), x = SIDE + i * 320;
      return `${say(x, 1088, name, 34, 'm')}<text x="${x}" y="1156" font-size="60">${xml(n)}<tspan font-size="36" dx="10" fill="${MUTED}">${xml(unit)}</tspan></text>`;
    }).join('');
    const more = [s.gainM > 0 ? `↑ ${s.gainM} m` : '', s.avgHr ? `${s.avgHr} ppm de media` : ''].filter(Boolean).join(' · ');
    return frame(`${line(SIDE, 172, fit(w.title, W - SIDE * 2, 104, 56))}${say(SIDE, 238, cap(fmtD(F.longDate, t.date)), 40, 'm')}${runDrawing(t)}${numbers}${say(SIDE, H - 66, more, 34, 'm')}`);
  }

  /* ---------- De SVG a PNG ---------- */
  async function toPng(svg) {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    canvas.getContext('2d').drawImage(img, 0, 0, W, H);
    const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
    if (!blob) throw new Error('El móvil no ha podido hacer la imagen');
    return blob;
  }
  async function send(blob, name, title) {
    const file = new File([blob], name, { type: 'image/png' });
    if (isNative() || !navigator.canShare?.({ files: [file] })) return exportBlob(blob, name, { title, dialogTitle: 'Compartir imagen', shared: 'Imagen compartida', downloaded: 'Imagen descargada', failed: 'No se pudo compartir la imagen' });
    try { return await navigator.share({ files: [file], title }); }
    catch (error) { if (!/abort|cancel/i.test(String(error && (error.name || error.message)))) { toast('No se pudo compartir la imagen'); console.warn('Compartir imagen:', error); } }
  }

  /* Página con la imagen y «Compartir». text: alternativa en texto (abre su propia ventana). */
  async function show({ title, svg, name, onText = null }) {
    const pg = Nav.page({ title, cls: 'share-page', body: () => `<div class="share-box"><p class="fine center">Preparando la imagen…</p></div>
      <button class="btn btn-primary btn-block" data-si="send" disabled>Compartir imagen</button>
      ${onText ? '<button class="btn btn-ghost btn-block" data-si="text">Mejor en texto</button>' : ''}<p class="fine center">Se hace en tu móvil. Tus notas no salen.</p>` });
    let blob = null, url = '';
    pg.onClose = () => { if (url) URL.revokeObjectURL(url); };
    pg.el.addEventListener('click', e => {
      const b = e.target.closest('[data-si]');
      if (b && b.dataset.si === 'send' && blob) send(blob, name, title);
      else if (b && b.dataset.si === 'text') onText();
    });
    try {
      blob = await toPng(svg());
      url = URL.createObjectURL(blob);
      pg.el.querySelector('.share-box').innerHTML = `<img src="${url}" alt="Vista previa de la imagen" width="${W}" height="${H}">`;
      pg.el.querySelector('[data-si="send"]').disabled = false;
    } catch (error) {
      pg.el.querySelector('.share-box').innerHTML = '<p class="fine center">No se ha podido hacer la imagen en este móvil.</p>';
      console.warn('Imagen para compartir:', error);
    }
  }
  const workout = w => show({ title: 'Compartir entreno', svg: () => workoutSVG(w), name: `tracking-${localISO(w.start)}.png`, onText: () => GymPortability.openPreview(w) });

  // text: compartir solo el texto (lo de siempre).
  const run = (t, w, text) => show({ title: 'Compartir actividad', svg: () => runSVG(t, w), name: `tracking-${t.date}.png`, onText: text });

  return Object.freeze({ workout, run, show, toPng, kit: { W, H, SIDE, INK, MUTED, fit, line, say, pill, frame, body, xml } });
})();
