(() => {
  const blocks = () => [...document.querySelectorAll('#tab-ajustes .settings-block')];

  window.openSettingsBlock = name => {
    const target = document.getElementById(`settings-${name}`);
    if (!target || !target.matches('.settings-block')) return false;
    window.showTab('ajustes');
    blocks().forEach(block => { block.open = block === target; });
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  };
})();
