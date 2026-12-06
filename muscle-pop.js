/* Tracking · «pop» de una zona del mapa de músculos al tocarla (C25).
   Se anima el atributo transform del SVG (no CSS) para no romper las zonas reflejadas con matrix(-1…). */
'use strict';

window.MusclePop = (() => {
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const DURATION = 250, GROW = 0.12;

  function animatePath(path) {
    const base = path.getAttribute('transform') || '';
    let box;
    try { box = path.getBBox(); } catch (error) { return; }   // fuera de pantalla: sin animación
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const t0 = performance.now();
    const frame = now => {
      const k = Math.min(1, (now - t0) / DURATION);
      const s = 1 + GROW * Math.sin(Math.PI * k);
      path.setAttribute('transform', `${base} translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`.trim());
      if (k < 1) requestAnimationFrame(frame);
      else if (base) path.setAttribute('transform', base); else path.removeAttribute('transform');
    };
    requestAnimationFrame(frame);
  }

  // Anima todas las piezas de la región (izquierda y derecha) dentro de root.
  function pop(root, region) {
    navigator.vibrate?.(10);
    if (reduced() || !root) return;
    root.querySelectorAll(`.body-map [data-region="${region}"]`).forEach(path => {
      path.parentNode.appendChild(path);   // encima de las vecinas mientras crece
      path.classList.add('zone-pop');
      animatePath(path);
    });
  }

  return { pop };
})();
