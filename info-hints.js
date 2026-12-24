/* Botón «i» junto a los términos técnicos: solo en títulos y etiquetas, una vez por pantalla.
   Los textos están en info-hints-data.js. La explicación sale en una burbuja flotante que se cierra tocando fuera. */
'use strict';

(() => {
  const data = window.INFO_HINTS_DATA;
  if (!data || !document.body) return;
  const SCOPE = '.label, .section-title, .field > span:first-child, summary > span, .pf-result .label, .stat .label, [data-hint-scope]';
  const SKIP = 'button, a, input, textarea, select, .info-hint, .rest-bar, .pick-list, [data-clock]';
  const isAcronym = label => label === label.toUpperCase();
  const RULES = Object.entries(data).map(([id, hint]) => ({
    id, hint, re: new RegExp(`(?<![\\p{L}\\d])(?:${hint.pattern})(?![\\p{L}\\d])`, isAcronym(hint.label) ? 'u' : 'iu'),
  }));
  let bubble = null;

  function hintButton(id, hint) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'info-hint'; button.textContent = 'i';
    button.dataset.hint = id;
    button.setAttribute('aria-label', `Qué es: ${hint.label}`);
    button.setAttribute('aria-expanded', 'false');
    return button;
  }

  // Primero todas las palabras a la vez: casi ningún texto lleva ninguna y así no se busca una a una (v3.16.0).
  const anyOf = (list, flags) => new RegExp(`(?<![\\p{L}\\d])(?:${list.map(rule => rule.hint.pattern).join('|')})(?![\\p{L}\\d])`, flags);
  const ANY = [anyOf(RULES.filter(r => isAcronym(r.hint.label)), 'u'), anyOf(RULES.filter(r => !isAcronym(r.hint.label)), 'iu')];

  function firstMatch(text, screen) {
    if (!ANY.some(re => re.test(text))) return null;
    for (const rule of RULES) {
      const match = rule.re.exec(text);
      if (match && !screen.querySelector(`.info-hint[data-hint="${rule.id}"]`)) return { rule, match };
    }
    return null;
  }

  function decorateElement(el) {
    if (el.closest(SKIP) || el.querySelector('.info-hint') || el.textContent.includes('·')) return;
    const screen = el.closest('.page, .sheet, .tab') || document.body;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement.closest(SKIP)) continue;
      const found = firstMatch(node.nodeValue, screen);
      if (!found) continue;
      let end = found.match.index + found.match[0].length;
      if (node.nodeValue[end] === ')') end += 1;
      // C47 · la palabra y la «i» van juntas en un span sin salto de línea (la «i» no se queda sola abajo).
      const word = node.splitText(found.match.index);
      word.splitText(end - found.match.index);
      const glue = Object.assign(document.createElement('span'), { className: 'hint-glue' });
      word.replaceWith(glue);
      glue.append(word, hintButton(found.rule.id, found.rule.hint));
      return;
    }
  }

  function decorate(root = document) { root.querySelectorAll(SCOPE).forEach(decorateElement); }

  function closeBubble() {
    if (!bubble) return;
    bubble.owner.setAttribute('aria-expanded', 'false');
    bubble.remove(); bubble = null;
  }

  function openBubble(button) {
    closeBubble();
    const hint = data[button.dataset.hint];
    bubble = document.createElement('div');
    bubble.className = 'info-bubble'; bubble.setAttribute('role', 'tooltip');
    bubble.innerHTML = '<b></b><p></p>';
    bubble.querySelector('b').textContent = hint.label.charAt(0).toUpperCase() + hint.label.slice(1);
    bubble.querySelector('p').textContent = hint.text;
    bubble.owner = button;
    document.body.append(bubble);
    const r = button.getBoundingClientRect(), w = bubble.offsetWidth, h = bubble.offsetHeight;
    const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12);
    const below = r.bottom + 8 + h < window.innerHeight;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${below ? r.bottom + 8 : Math.max(12, r.top - h - 8)}px`;
    button.setAttribute('aria-expanded', 'true');
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('.info-hint');
    if (!button) { closeBubble(); return; }
    event.preventDefault(); event.stopPropagation();
    if (bubble && bubble.owner === button) closeBubble(); else openBubble(button);
  }, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeBubble(); });
  window.addEventListener('scroll', closeBubble, true);

  // Solo se repasa lo que ha cambiado (antes, la página entera en cada cambio).
  const changed = new Set(), skip = '.rest-bar, [data-clock], .info-bubble';
  const observer = new MutationObserver(records => {
    const queued = changed.size > 0;
    for (const r of records) {
      if (!r.addedNodes.length || r.target.closest(skip)) continue;
      if (r.target !== document.body) changed.add(r.target);
      else for (const el of r.addedNodes) if (el.nodeType === 1 && !el.matches(skip)) changed.add(el);   // una página o un aviso nuevo
    }
    if (queued || !changed.size) return;
    requestAnimationFrame(() => {
      const roots = [...changed];
      changed.clear();
      observer.disconnect();
      for (const el of roots) {
        if (!el.isConnected || roots.some(o => o !== el && o.contains(el))) continue;
        const own = el.closest(SCOPE);
        if (own) decorateElement(own);
        decorate(el);
      }
      observer.observe(document.body, { childList: true, subtree: true });
    });
  });
  decorate();
  observer.observe(document.body, { childList: true, subtree: true });
  window.InfoHints = Object.freeze({ decorate, close: closeBubble });
})();
