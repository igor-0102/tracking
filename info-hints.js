(() => {
  const data = window.INFO_HINTS_DATA;
  if (!data || !document.body) return;

  function matchTerms(text) {
    return Object.entries(data).map(([id, hint]) => ({ id, hint, match: new RegExp(hint.pattern, 'i').exec(text) }))
      .filter(item => item.match).sort((a, b) => b.match.index - a.match.index);
  }

  function addButton(fragment, id, hint, term) {
    const wrap = document.createElement('span');
    wrap.className = 'info-hint';
    wrap.append(document.createTextNode(term));
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'info-hint-button'; button.textContent = 'i';
    button.setAttribute('aria-label', `Información sobre ${hint.label}`);
    button.setAttribute('aria-expanded', 'false');
    const tip = document.createElement('span');
    tip.className = 'info-hint-tip'; tip.id = `info-hint-${id}-${Math.random().toString(36).slice(2, 8)}`;
    tip.setAttribute('role', 'tooltip'); tip.textContent = hint.text; tip.hidden = true;
    button.setAttribute('aria-controls', tip.id);
    wrap.append(button, tip); fragment.append(wrap);
  }

  function decorateTextNode(node) {
    const matches = matchTerms(node.nodeValue);
    if (!matches.length) return false;
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    for (const item of matches) {
      const { index } = item.match;
      if (index < cursor) continue;
      fragment.append(document.createTextNode(node.nodeValue.slice(cursor, index)));
      addButton(fragment, item.id, item.hint, item.match[0]);
      cursor = index + item.match[0].length;
    }
    fragment.append(document.createTextNode(node.nodeValue.slice(cursor)));
    node.parentNode.replaceChild(fragment, node);
    return true;
  }

  function decorate(root = document.body) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.parentElement?.closest('button,a,input,textarea,script,style,.info-hint')
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(decorateTextNode);
  }

  function closeHints(except) {
    document.querySelectorAll('.info-hint.is-open').forEach(wrap => {
      if (wrap === except) return;
      wrap.classList.remove('is-open');
      wrap.querySelector('.info-hint-button').setAttribute('aria-expanded', 'false');
      wrap.querySelector('.info-hint-tip').hidden = true;
    });
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('.info-hint-button');
    if (!button) { closeHints(); return; }
    const wrap = button.closest('.info-hint');
    const tip = wrap.querySelector('.info-hint-tip');
    const open = tip.hidden;
    closeHints(wrap);
    tip.hidden = !open; wrap.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  });

  const observer = new MutationObserver(() => {
    observer.disconnect();
    decorate();
    observer.observe(document.body, { childList: true, subtree: true });
  });
  decorate();
  observer.observe(document.body, { childList: true, subtree: true });
})();
