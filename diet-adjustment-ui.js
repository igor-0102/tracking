/* Selector entre ajuste porcentual y calorías, integrado con el cálculo existente. */
'use strict';

(() => {
  const root = document.querySelector('#goal-box');
  if (!root) return;
  const state = { modeIntent: '' };
  const numberText = value => Number(value).toFixed(1).replace('.', ',');
  const config = () => S.dietGoal[goalEditDay];
  const getValue = () => profileCalc().get;

  function adjustmentText(input) {
    const get = getValue(), value = DietAdjustment.parseNumber(input.value);
    if (!(get > 0) || value == null) return 'Completa tu perfil para convertir entre porcentaje y kcal.';
    if (input.dataset.goal === 'kcal-adjust') {
    return `Equivale al ${numberText(DietAdjustment.percentForAdjustment(get, value))} % de tu gasto estimado.`;
    }
    const kcal = DietAdjustment.caloriesForAdjustment(get, value);
    return kcal < 0 ? `Equivale a un déficit de ${numberText(Math.abs(kcal))} kcal/día.`
      : kcal > 0 ? `Equivale a un superávit de ${numberText(kcal)} kcal/día.` : 'No añade ni resta calorías al gasto estimado.';
  }

  function updatePreview(label, input) {
    const preview = label.querySelector('[data-adjustment-preview]');
    if (preview) preview.textContent = adjustmentText(input);
  }

  function applyMode(label, input, switcher) {
    const get = getValue();
    const requested = S.calorieAdjustmentMode === 'kcal' ? 'kcal' : 'pct';
    state.mode = requested === 'kcal' && !(get > 0) ? 'pct' : requested;
    const current = input.dataset.goal === 'kcal-adjust'
      ? DietAdjustment.percentForAdjustment(get, DietAdjustment.parseNumber(input.value))
      : DietAdjustment.parseNumber(input.value);
    const percent = current == null ? Number(config().pct) || 0 : current;
    if (state.mode === 'kcal') {
      input.value = numberText(DietAdjustment.caloriesForAdjustment(get, percent));
      input.dataset.goal = 'kcal-adjust';
    } else {
      input.value = numberText(percent);
      input.dataset.goal = 'pct';
    }
    const unit = label.querySelector('.input-unit em');
    if (unit) unit.textContent = state.mode === 'kcal' ? 'kcal/día' : '%';
    input.setAttribute('inputmode', 'decimal');
    switcher.querySelectorAll('[data-adjust-mode]').forEach(button => {
      button.classList.toggle('on', button.dataset.adjustMode === state.mode);
      button.disabled = button.dataset.adjustMode === 'kcal' && !(get > 0);
    });
    updatePreview(label, input);
  }

  function render() {
    const input = root.querySelector('[data-goal="pct"], [data-goal="kcal-adjust"]');
    const label = input?.closest('label.field');
    if (!input || !label) return;
    let switcher = root.querySelector('[data-adjustment-mode]');
    if (!switcher) {
      switcher = document.createElement('div');
      switcher.className = 'seg seg-small seg-block adjustment-mode';
      switcher.dataset.adjustmentMode = 'true';
      switcher.setAttribute('role', 'group');
      switcher.setAttribute('aria-label', 'Unidad del ajuste');
      switcher.innerHTML = '<button type="button" data-adjust-mode="pct">Porcentaje</button><button type="button" data-adjust-mode="kcal">kcal al día</button>';
      label.before(switcher);
    }
    let preview = label.querySelector('[data-adjustment-preview]');
    if (!preview) {
      preview = document.createElement('small');
      preview.className = 'fine adjustment-preview';
      preview.dataset.adjustmentPreview = 'true';
      label.append(preview);
    }
    applyMode(label, input, switcher);
  }

  function saveTypedAdjustment(input) {
    const get = getValue(), value = DietAdjustment.parseNumber(input.value);
    const percent = input.dataset.goal === 'kcal-adjust'
      ? DietAdjustment.percentForAdjustment(get, value) : value;
    if (percent == null || Math.abs(percent) > 50) {
      toast('El ajuste debe estar entre −50 % y +50 % del GET.');
      input.value = input.dataset.goal === 'kcal-adjust'
        ? numberText(DietAdjustment.caloriesForAdjustment(get, Number(config().pct) || 0))
        : String(config().pct).replace('.', ',');
      updatePreview(input.closest('label.field'), input);
      return null;
    }
    config().pct = percent;
    return percent;
  }

  root.addEventListener('pointerdown', event => {
    state.modeIntent = event.target.closest('[data-adjust-mode]')?.dataset.adjustMode || '';
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-adjust-mode]');
    if (!button) return;
    if (button.dataset.adjustMode === 'kcal' && !(getValue() > 0)) return toast('Completa el perfil para convertir a kcal.');
    S.calorieAdjustmentMode = button.dataset.adjustMode;
    state.modeIntent = '';
    saveSettings();
    render();
  });
  root.addEventListener('input', event => {
    const input = event.target.closest('[data-goal="pct"], [data-goal="kcal-adjust"]');
    if (input) updatePreview(input.closest('label.field'), input);
  });
  document.addEventListener('change', async event => {
    const input = event.target;
    if (!input.matches('#goal-box [data-goal="pct"], #goal-box [data-goal="kcal-adjust"]')) return;
    if (input.dataset.goal !== 'kcal-adjust' && !state.modeIntent) return;
    event.stopImmediatePropagation();
    if (saveTypedAdjustment(input) == null) return;
    updatePreview(input.closest('label.field'), input);
    if (state.modeIntent) await saveSettings();
    else await saveProfile();
  }, true);

  const observer = new MutationObserver(() => {
    observer.disconnect();
    render();
    observer.observe(root, { childList: true, subtree: true });
  });
  render();
  observer.observe(root, { childList: true, subtree: true });
  window.DietAdjustmentUI = Object.freeze({ render, adjustmentText });
})();
