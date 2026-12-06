/* Tracking · gráfico de peso (también el de ejercicios y medidas): dibujo en canvas y gestos estilo TradingView.
   Sacado de app.js (deuda técnica). Usa utilidades globales de app.js (fmtKg, fmtD, clamp…) solo al dibujar. */
'use strict';

function niceStep(range, maxTicks) {
  const c = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
  return c.find(s => range / s <= maxTicks) || 100;
}

class WeightChart {
  constructor(canvas, { interactive = false, onTap = null, trend = true, minMarker = true, tapSelect = false, fmtY = null, tip3 = null, small = false, fmtTag = null } = {}) {
    this.opt = { trend, minMarker, fmtY: fmtY || (v => `${fmtKg(v)} kg`), tip3, fmtTag };
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.interactive = interactive;
    this.pts = [];
    this.goal = null;
    this.minI = -1;
    this.view = [0, 30];
    this.sel = -1;
    this.w = 0; this.h = 0;
    this.pad = interactive ? { l: 12, r: 56, t: 16, b: 30 } : { l: 40, r: 10, t: 12, b: 24 };
    this.yView = null;          // null = escala vertical automática
    new ResizeObserver(() => this.resize()).observe(canvas);
    if (interactive) this.bindGestures();
    else if (onTap) canvas.parentElement.addEventListener('click', onTap);
    else if (tapSelect) canvas.addEventListener('click', e => this.pick(e.clientX - canvas.getBoundingClientRect().left));
    if (small) this.pad = { l: 46, r: 10, t: 12, b: 24 };
  }
  setData(pts, goal) {
    this.pts = pts;
    this.goal = goal;
    this.sel = -1;
    let mi = -1;
    pts.forEach((p, i) => { if (mi < 0 || p.y < pts[mi].y) mi = i; });
    this.minI = mi;
    this.request();
  }
  fullView() {
    const today = isoToIdx(todayISO());
    if (!this.pts.length) return [today - 30, today + 1];
    const a = this.pts[0].x, b = Math.max(this.pts[this.pts.length - 1].x, today);
    const pad = Math.max(1, (b - a) * 0.03);
    return [a - pad, b + pad];
  }
  setRange(key) {
    if (key === 'all') { this.view = this.fullView(); this.request(); return; }
    const days = typeof key === 'number' ? key : { '1w': 7, '1m': 30, '3m': 91, '6m': 182, '1y': 365 }[key];
    this.view = Ranges.rangeView(days, isoToIdx(todayISO()), this.pts[0]?.x);
    this.request();
  }
  setView(a, b) {
    const [f0, f1] = this.fullView();
    const full = f1 - f0;
    if (this.interactive) {
      // Movimiento libre: se puede ir más allá de los datos y alejar hasta 3 veces el rango.
      const s = clamp(b - a, 3, Math.max(full * 3, 30));
      const a2 = clamp(a, f0 - s * 0.6, f1 - s * 0.4);
      this.view = [a2, a2 + s];
    } else {
      const s = clamp(b - a, Math.min(6, full), full);
      const a2 = clamp(a, f0, f1 - s);
      this.view = [a2, a2 + s];
    }
    this.request();
  }
  setYAuto(on) {
    if (on) this.yView = null;
    else if (!this.yView) this.yView = [this.lo, this.hi];
    if (this.onYMode) this.onYMode(!this.yView);
    this.request();
  }
  resetAll() {
    const [a, b] = this.fullView();
    this.view = [a, b];
    this.sel = -1;
    this.setYAuto(true);
  }
  resize() {
    const r = this.c.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.dpr = dpr;
    this.w = r.width; this.h = r.height;
    this.c.width = Math.round(r.width * dpr);
    this.c.height = Math.round(r.height * dpr);
    this.draw();
  }
  request() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); });
  }
  draw() {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const g = this.frame();
    this.drawYGrid(g);
    this.drawDates(g);
    ctx.save();
    ctx.beginPath(); ctx.rect(g.L, g.T - 8, g.W, g.H + 16); ctx.clip();
    this.drawGoal(g);
    if (this.pts.length) { this.drawSeries(g); this.drawMarkers(g); }
    ctx.restore();
    this.drawLastTag(g);
    this.drawSelection(g);
    if (!this.pts.length) {
      ctx.fillStyle = g.C.muted; ctx.font = g.font(14); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Sin datos todavía', g.L + g.W / 2, g.T + g.H / 2);
    }
  }
  // Colores, márgenes, escalas y funciones X/Y de este dibujo.
  frame() {
    const { ctx, w, h } = this;
    const css = getComputedStyle(document.documentElement);
    const col = k => css.getPropertyValue(k).trim();
    const C = { muted: col('--muted'), line: col('--line'), fg: col('--fg'), accent: col('--accent'), goal: col('--goal'), good: col('--good'), point: col('--point'), surface: col('--surface'), surface2: col('--surface-2'), bg: col('--bg') };
    const font = (px, wt = 500) => `${wt} ${px}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const [x0, x1] = this.view;
    const P = this.pad, L = P.l, R = w - P.r, T = P.t, B = h - P.b, W = R - L, H = B - T;
    const { lo, hi, goalOff } = this.yRange(x0, x1);
    const X = x => L + (x - x0) / (x1 - x0) * W;
    const Y = y => B - (y - lo) / (hi - lo) * H;
    Object.assign(this, { X, Y, L, R, T, B, W, H, lo, hi });
    return { ctx, C, font, x0, x1, P, L, R, T, B, W, H, X, Y, lo, hi, goalOff, axisR: this.interactive, pxDay: W / (x1 - x0) };
  }
  // Rango vertical: manual (si el usuario lo ha movido) o según lo visible.
  yRange(x0, x1) {
    let lo = Infinity, hi = -Infinity, goalOff = null;
    if (this.yView) {
      [lo, hi] = this.yView;
      if (this.goal != null) goalOff = this.goal < lo ? 'below' : this.goal > hi ? 'above' : null;
      return { lo, hi, goalOff };
    }
    for (const p of this.pts) if (p.x >= x0 - 0.5 && p.x <= x1 + 0.5) { lo = Math.min(lo, p.y, p.t); hi = Math.max(hi, p.y, p.t); }
    if (lo === Infinity) for (const p of this.pts) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }
    if (lo === Infinity) { lo = 70; hi = 80; }
    if (this.goal != null) {
      if (this.goal >= lo - 4 && this.goal <= hi + 4) { lo = Math.min(lo, this.goal); hi = Math.max(hi, this.goal); }
      else goalOff = this.goal < lo ? 'below' : 'above';
    }
    if (hi - lo < 1) { const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
    const m = (hi - lo) * 0.1;
    return { lo: lo - m, hi: hi + m, goalOff };
  }
  // Rejilla horizontal + etiquetas de peso.
  drawYGrid(g) {
    const { ctx, C, L, R, T, B, H, Y, lo, hi, axisR } = g;
    const ys = niceStep(hi - lo, Math.max(2, Math.floor(H / (axisR ? 40 : 34))));
    if (axisR) { ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(R + 0.5, T - 8); ctx.lineTo(R + 0.5, B); ctx.lineTo(L, B + 0.5); ctx.stroke(); }
    ctx.font = g.font(11.5);
    ctx.textAlign = axisR ? 'left' : 'right'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    for (let v = Math.ceil(lo / ys) * ys; v <= hi + 1e-9; v += ys) {
      const y = Math.round(Y(v)) + 0.5;
      ctx.strokeStyle = C.line; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = C.muted;
      ctx.fillText((ys < 1 ? v.toFixed(1) : v.toFixed(0)).replace('.', ','), axisR ? R + 8 : L - 7, y);
    }
  }
  // Fechas del eje: días o semanas si caben; si no, meses (y el año en enero).
  dateTicks(x0, x1, pxDay) {
    const minPx = 62, ticks = [];
    const dStep = [1, 2, 7, 14].find(s => s * pxDay >= minPx);
    if (dStep) {
      let s = Math.ceil(x0);
      if (dStep >= 7) while (weekday(s) !== 1) s++;
      for (let x = s; x <= x1; x += dStep) ticks.push([x, fmtDi(F.dayMon, x)]);
      return ticks;
    }
    const mStep = [1, 2, 3, 6, 12].find(s => s * 30.4 * pxDay >= minPx) || 12;
    const d0 = new Date(Math.floor(x0) * DAY);
    const mIdx = k => Math.round(Date.UTC(Math.floor(k / 12), k % 12, 1) / DAY);
    let k = d0.getUTCFullYear() * 12 + d0.getUTCMonth();
    while (mIdx(k) < x0 || (k % 12) % mStep !== 0) k++;
    for (let n = 0; n < 300 && mIdx(k) <= x1; n++, k += mStep) {
      const idx = mIdx(k);
      ticks.push([idx, k % 12 === 0 ? String(Math.floor(k / 12)) : fmtDi(F.mon, idx)]);
    }
    return ticks;
  }
  drawDates(g) {
    const { ctx, C, L, R, T, B, X } = g;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const [x, lab] of this.dateTicks(g.x0, g.x1, g.pxDay)) {
      const px = X(x);
      if (px < L - 1 || px > R + 1) continue;
      ctx.strokeStyle = C.line; ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(Math.round(px) + 0.5, T); ctx.lineTo(Math.round(px) + 0.5, B); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = C.muted;
      const tw = ctx.measureText(lab).width / 2;
      ctx.fillText(lab, clamp(px, L + tw, R - tw), B + 8);
    }
  }
  drawGoal(g) {
    if (this.goal == null) return;
    const { ctx, C, L, R, T, B } = g;
    ctx.font = g.font(11.5, 700);
    ctx.fillStyle = C.goal; ctx.strokeStyle = C.goal;
    const txt = `Objetivo ${fmtKg(this.goal)}`;
    if (!g.goalOff) {
      const gy = g.Y(this.goal);
      ctx.setLineDash([6, 5]); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(L, gy); ctx.lineTo(R, gy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      ctx.fillText(txt, R - 4, gy - 4);
    } else {
      ctx.textAlign = 'right';
      ctx.textBaseline = g.goalOff === 'below' ? 'bottom' : 'top';
      ctx.fillText((g.goalOff === 'below' ? '↓ ' : '↑ ') + txt, R - 4, g.goalOff === 'below' ? B - 2 : T + 2);
    }
  }
  // Índices visibles (con un punto extra a cada lado para las líneas).
  visibleRange(x0, x1) {
    const pts = this.pts;
    let i0 = pts.findIndex(p => p.x >= x0);
    if (i0 < 0) i0 = pts.length;
    i0 = Math.max(0, i0 - 1);
    let i1 = i0;
    while (i1 < pts.length - 1 && pts[i1].x <= x1) i1++;
    return [i0, i1];
  }
  // Pesos diarios (línea fina + puntos) y media de 7 días.
  drawSeries(g) {
    const { ctx, C, X, Y } = g, pts = this.pts, [i0, i1] = this.visibleRange(g.x0, g.x1);
    const line = key => { ctx.beginPath(); for (let i = i0; i <= i1; i++) { const px = X(pts[i].x), py = Y(pts[i][key]); i === i0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.stroke(); };
    const dots = r => { for (let i = i0; i <= i1; i++) { ctx.beginPath(); ctx.arc(X(pts[i].x), Y(pts[i].y), r, 0, 7); ctx.fill(); } };
    ctx.strokeStyle = C.point; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
    line('y');
    ctx.globalAlpha = 0.85; ctx.fillStyle = C.point;
    dots(clamp(g.pxDay / 3.2, 1.8, this.interactive ? 5 : 3.2));
    ctx.globalAlpha = 1;
    ctx.strokeStyle = C.accent; ctx.lineWidth = this.opt.trend ? (this.interactive ? 3 : 2.6) : 2.2; ctx.lineCap = 'round';
    line('t');
    if (!this.opt.trend) { ctx.fillStyle = C.accent; dots(3.4); }
  }
  // Último punto y mínimo histórico.
  drawMarkers(g) {
    const { ctx, C, X, Y, x0, x1, L, R, B } = g, pts = this.pts;
    const lp = pts[pts.length - 1];
    if (lp.x >= x0 && lp.x <= x1) {
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(X(lp.x), Y(lp.t), 5, 0, 7); ctx.fill();
      ctx.strokeStyle = C.surface; ctx.lineWidth = 2; ctx.stroke();
    }
    const mp = this.opt.minMarker ? pts[this.minI] : null;
    if (!mp || mp.x < x0 || mp.x > x1) return;
    const mx = X(mp.x), my = Y(mp.y);
    ctx.strokeStyle = C.good; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, 7); ctx.stroke();
    ctx.font = g.font(11, 700); ctx.fillStyle = C.good;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const lab = `mín ${fmtKg(mp.y)}`;
    const tw = ctx.measureText(lab).width / 2;
    ctx.fillText(lab, clamp(mx, L + tw + 2, R - tw - 2), Math.min(my + 9, B - 14));
  }
  // Etiqueta en el eje de la derecha (como el precio actual en TradingView).
  tag(g, y, text, bg, fg) {
    const { ctx, R, T, B, P } = g;
    if (y < T - 6 || y > B + 6) return;
    ctx.font = g.font(11.5, 800);
    const tw = ctx.measureText(text).width + 12;
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(R + 2, y - 10, Math.max(tw, P.r - 4), 20, 5) : ctx.rect(R + 2, y - 10, tw, 20); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, R + 8, y);
  }
  drawLastTag(g) {
    const { ctx, C, L, R, T, B } = g, lastP = this.pts[this.pts.length - 1];
    if (!g.axisR || !lastP) return;
    const ly = g.Y(lastP.t);
    ctx.strokeStyle = C.accent; ctx.globalAlpha = 0.5; ctx.setLineDash([2, 4]); ctx.lineWidth = 1;
    if (ly >= T && ly <= B) { ctx.beginPath(); ctx.moveTo(L, ly); ctx.lineTo(R, ly); ctx.stroke(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    this.tag(g, ly, this.opt.fmtTag ? this.opt.fmtTag(lastP.t) : fmt1(lastP.t), C.accent, C.bg);
  }
  // Punto seleccionado: cruz, etiquetas en los ejes y el cuadro con fecha, peso y media.
  drawSelection(g) {
    const sp = this.pts[this.sel];
    if (!sp || sp.x < g.x0 || sp.x > g.x1) return;
    const { ctx, C, L, R, T, B, axisR } = g, sx = g.X(sp.x), sy = g.Y(sp.y);
    ctx.strokeStyle = C.muted; ctx.globalAlpha = 0.6; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(sx, T); ctx.lineTo(sx, B); ctx.stroke();
    if (axisR) { ctx.beginPath(); ctx.moveTo(L, sy); ctx.lineTo(R, sy); ctx.stroke(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (axisR) {
      this.tag(g, sy, this.opt.fmtTag ? this.opt.fmtTag(sp.y) : fmtKg(sp.y), C.fg, C.bg);
      const dl = fmtD(F.dayMonYear, sp.date);
      ctx.font = g.font(11.5, 800);
      const dw = ctx.measureText(dl).width + 14;
      const dx = clamp(sx - dw / 2, L, R - dw);
      ctx.fillStyle = C.fg;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(dx, B + 4, dw, 20, 5) : ctx.rect(dx, B + 4, dw, 20); ctx.fill();
      ctx.fillStyle = C.bg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(dl, dx + dw / 2, B + 14);
    }
    ctx.fillStyle = C.fg;
    ctx.beginPath(); ctx.arc(sx, sy, 6.5, 0, 7); ctx.fill();
    ctx.strokeStyle = C.bg; ctx.lineWidth = 2.5; ctx.stroke();
    this.drawTip(g, sp, sx, sy);
  }
  drawTip(g, sp, sx, sy) {
    const { ctx, C, L, R, T, B, font } = g;
    const l1 = cap(fmtD(F.tip, sp.date));
    const l2 = this.opt.fmtY(sp.y);
    const l3 = this.opt.tip3 ? this.opt.tip3(sp) : `Media 7 días: ${fmt1(sp.t)}`;
    ctx.font = font(13, 600); const w1 = ctx.measureText(l1).width;
    ctx.font = font(22, 800); const w2 = ctx.measureText(l2).width;
    ctx.font = font(12.5, 500); const w3 = ctx.measureText(l3).width;
    const bw = Math.max(w1, w2, w3) + 26, bh = 82;
    let bx = sx + 14; if (bx + bw > R) bx = sx - 14 - bw; bx = clamp(bx, L, R - bw);
    let by = sy - bh - 14; if (by < T) by = Math.min(sy + 14, B - bh);
    by = clamp(by, T, B - bh);
    ctx.fillStyle = C.surface2; ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 12) : ctx.rect(bx, by, bw, bh); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = C.muted; ctx.font = font(13, 600); ctx.fillText(l1, bx + 13, by + 10);
    ctx.fillStyle = C.fg; ctx.font = font(22, 800); ctx.fillText(l2, bx + 13, by + 28);
    ctx.fillStyle = C.accent; ctx.font = font(12.5, 600); ctx.fillText(l3, bx + 13, by + 58);
  }

  /* --- Gestos estilo TradingView ---
     · 1 dedo en el gráfico: mover libremente (horizontal y vertical), con inercia.
     · 2 dedos: zoom (horizontal y, si separas en vertical, también vertical).
     · Arrastrar sobre el eje de precios (derecha): estirar/encoger en vertical.
     · Arrastrar sobre el eje de fechas (abajo): estirar/encoger en horizontal.
     · Tocar: ver un punto. Mantener pulsado y deslizar: cruz que sigue el dedo.
     · Doble toque: volver a la escala automática. */
  bindGestures() {
    const c = this.c;
    this.ptrs = new Map();
    c.addEventListener('pointerdown', e => this.onDown(e));
    c.addEventListener('pointermove', e => this.onMove(e));
    c.addEventListener('pointerup', e => this.onEnd(e));
    c.addEventListener('pointercancel', e => this.onEnd(e));
    c.addEventListener('wheel', e => this.onWheel(e), { passive: false });
  }
  rel(e) { const r = this.c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  startGesture() {
    this.g = { view: [...this.view], y: this.yView ? [...this.yView] : [this.lo, this.hi], manualY: !!this.yView, pts: [...this.ptrs.values()], zone: this.zone || 'plot', ydy: 0 };
  }
  onDown(e) {
    e.preventDefault();
    cancelAnimationFrame(this.inertia); this.inertia = 0;
    try { this.c.setPointerCapture(e.pointerId); }
    catch (error) { console.warn('Gráfico: no se pudo seguir el dedo fuera del gráfico', error); }
    const p = this.rel(e);
    this.ptrs.set(e.pointerId, p);
    clearTimeout(this.lpTimer);
    this.cross = false;
    if (this.ptrs.size === 1) {
      this.zone = p.x > this.R ? 'y' : p.y > this.B ? 'x' : 'plot';
      this.tap = { ...p, t: performance.now(), ok: true };
      this.vel = [{ ...p, t: performance.now() }];
      if (this.zone === 'plot') this.lpTimer = setTimeout(() => this.longPress(), 380);
    } else { this.tap = null; this.zone = 'plot'; }
    this.startGesture();
  }
  // Mantener pulsado: cruz que sigue al dedo.
  longPress() {
    if (!(this.tap && this.tap.ok && this.ptrs.size === 1)) return;
    this.cross = true;
    this.pick(this.tap.x, true);
    navigator.vibrate?.(8);
  }
  onMove(e) {
    if (!this.ptrs.has(e.pointerId)) return;
    const p = this.rel(e);
    this.ptrs.set(e.pointerId, p);
    if (this.cross) { this.pick(p.x, true); return; }
    if (this.tap && Math.hypot(p.x - this.tap.x, p.y - this.tap.y) > 8) { this.tap.ok = false; clearTimeout(this.lpTimer); }
    if (this.tap && this.tap.ok) return;
    if (this.ptrs.size === 1) { this.vel.push({ ...p, t: performance.now() }); if (this.vel.length > 6) this.vel.shift(); }
    this.move();
  }
  onEnd(e) {
    if (!this.ptrs.has(e.pointerId)) return;
    const p = this.rel(e);
    this.ptrs.delete(e.pointerId);
    clearTimeout(this.lpTimer);
    if (e.type === 'pointerup' && this.ptrs.size === 0) this.release(p, performance.now());
    this.cross = false;
    if (this.ptrs.size) this.tap = null;
    this.zone = 'plot';
    this.startGesture();
  }
  // Al soltar el último dedo: toque (ver punto), doble toque (escala automática) o inercia.
  release(p, now) {
    if (this.tap && this.tap.ok && !this.cross && now - this.tap.t < 500) {
      if (this.lastTap && now - this.lastTap.t < 330 && Math.abs(p.x - this.lastTap.x) < 30) { this.lastTap = null; this.sel = -1; this.setYAuto(true); }
      else { this.pick(p.x); this.lastTap = { t: now, x: p.x }; }
    } else if (!this.cross && this.zone === 'plot' && this.g && this.g.pts.length === 1) this.fling();
  }
  onWheel(e) {
    e.preventDefault();
    const p = this.rel(e);
    if (e.shiftKey || p.x > this.R) {
      const f = Math.exp(e.deltaY * 0.0015);
      const [lo, hi] = this.yView || [this.lo, this.hi];
      const mid = (lo + hi) / 2, hs = (hi - lo) * f / 2;
      this.setYManual([mid - hs, mid + hs]);
      return;
    }
    const [a, b] = this.view, s = b - a;
    const d = a + (p.x - this.L) / this.W * s;
    const ns = s * Math.exp(e.deltaY * 0.0015);
    const na = d - (p.x - this.L) / this.W * ns;
    this.setView(na, na + ns);
  }
  setYManual(r) {
    let [lo, hi] = r;
    const sp = clamp(hi - lo, 0.2, 5000);
    const mid = (lo + hi) / 2;
    this.yView = [mid - sp / 2, mid + sp / 2];
    if (this.onYMode) this.onYMode(false);
    this.request();
  }
  move() {
    const g = this.g;
    if (!g || !this.W) return;
    const cur = [...this.ptrs.values()];
    if (cur.length === 1 && g.pts.length === 1) this.moveOne(g, cur[0]);
    else if (cur.length >= 2 && g.pts.length >= 2) { this.pinchX(g, cur); this.pinchY(g, cur); }
  }
  // Un dedo: mover (o estirar si empezó sobre un eje).
  moveOne(g, q) {
    const [v0, v1] = g.view, s = v1 - v0;
    const dx = q.x - g.pts[0].x, dy = q.y - g.pts[0].y;
    const [y0, y1] = g.y, ys = y1 - y0;
    if (g.zone === 'y') {
      const f = Math.exp(dy * 0.006), mid = (y0 + y1) / 2;
      this.setYManual([mid - ys * f / 2, mid + ys * f / 2]);
      return;
    }
    if (g.zone === 'x') { const ns = s * Math.exp(-dx * 0.006); this.setView(v1 - ns, v1); return; }
    this.setView(v0 - dx / this.W * s, v1 - dx / this.W * s);
    if (!g.manualY && Math.abs(dy) > 14) { g.manualY = true; g.y = [this.lo, this.hi]; g.ydy = dy; }
    if (g.manualY) {
      const [a0, a1] = g.y;
      const sh = (dy - g.ydy) / this.H * (a1 - a0);
      this.setYManual([a0 + sh, a1 + sh]);
    }
  }
  // Dos dedos en horizontal: zoom con la separación, o solo mover si están casi alineados en vertical.
  pinchX(g, [q1, q2]) {
    const [p1, p2] = g.pts, [v0, v1] = g.view, s = v1 - v0;
    if (Math.abs(p2.x - p1.x) >= 30 && Math.abs(q2.x - q1.x) >= 20 && Math.sign(p2.x - p1.x) === Math.sign(q2.x - q1.x)) {
      const toD = px => v0 + (px - this.L) / this.W * s;
      const d1 = toD(p1.x), d2 = toD(p2.x);
      const ns = (d2 - d1) * this.W / (q2.x - q1.x);
      if (ns > 0) {
        const mid = (q1.x + q2.x) / 2, dm = (d1 + d2) / 2;
        const na = dm - (mid - this.L) / this.W * ns;
        this.setView(na, na + ns);
      }
    } else {
      const dx = ((q1.x + q2.x) - (p1.x + p2.x)) / 2;
      this.setView(v0 - dx / this.W * s, v1 - dx / this.W * s);
    }
  }
  // Dos dedos en vertical: si los separas en vertical, también hace zoom en el peso.
  pinchY(g, [q1, q2]) {
    const [p1, p2] = g.pts;
    const pdy = Math.abs(p2.y - p1.y), qdy = Math.abs(q2.y - q1.y);
    const yZoom = pdy > 60 && qdy > 30 && Math.abs(qdy - pdy) > 10;
    if (!yZoom && !g.manualY) return;
    const [y0, y1] = g.y, ys = y1 - y0;
    const nys = yZoom ? ys * pdy / qdy : ys;
    const toY = py => y0 + (this.B - py) / this.H * ys;
    const dm = toY((p1.y + p2.y) / 2);
    const nlo = dm - (this.B - (q1.y + q2.y) / 2) / this.H * nys;
    g.manualY = true;
    this.setYManual([nlo, nlo + nys]);
  }
  fling() {
    const v = this.vel || [];
    if (v.length < 2) return;
    const a = v[0], b = v[v.length - 1];
    const dt = b.t - a.t;
    if (dt <= 0 || performance.now() - b.t > 90) return;
    let vx = (b.x - a.x) / dt;            // px por ms
    if (Math.abs(vx) < 0.25) return;
    let last = performance.now();
    const step = () => {
      const now = performance.now(), d = now - last;
      last = now;
      const [x0, x1] = this.view, s = x1 - x0;
      const dx = vx * d;
      this.setView(x0 - dx / this.W * s, x1 - dx / this.W * s);
      vx *= Math.pow(0.995, d);
      this.inertia = Math.abs(vx) > 0.03 ? requestAnimationFrame(step) : 0;
    };
    this.inertia = requestAnimationFrame(step);
  }
  pick(px, keep = false) {
    let best = -1, bd = keep ? Infinity : 30;
    this.pts.forEach((p, i) => {
      if (p.x < this.view[0] || p.x > this.view[1]) return;
      const d = Math.abs(this.X(p.x) - px);
      if (d < bd) { bd = d; best = i; }
    });
    this.sel = keep ? best : (best === this.sel ? -1 : best);
    this.request();
  }
}
