/* Presentación y edición de unidades del entreno. Los datos se guardan en kg, km y segundos. */
'use strict';

(() => {
  const LB_PER_KG = 2.2046226218;
  const KM_PER_MI = 1.609344;
  const unitFor = kind => kind === 'weight' ? (S.gymWeightUnit === 'lb' ? 'lb' : 'kg') : (S.gymDistanceUnit === 'mi' ? 'mi' : 'km');
  const num = n => fmtN(Math.round(n * 100) / 100);
  const parse = value => {
    const text = String(value ?? '').trim().replace(',', '.');
    return /^\d+(?:\.\d{1,2})?$/.test(text) ? Number(text) : NaN;
  };
  const formatWeight = kg => kg == null ? '' : num(unitFor('weight') === 'lb' ? kg * LB_PER_KG : kg);
  // Volumen (peso × repeticiones): sin decimales y con punto en los miles, «11.035».
  const formatVolume = kg => fmtInt(unitFor('weight') === 'lb' ? kg * LB_PER_KG : kg);
  const compactWeight = kg => { const v = unitFor('weight') === 'lb' ? kg * LB_PER_KG : kg; return v >= 1000 ? `${fmtN(Math.round(v / 100) / 10)}k` : fmtInt(v); };
  const formatSuggestion = kg => {
    if (kg == null) return '';
    const value = unitFor('weight') === 'lb' ? kg * LB_PER_KG : kg;
    return num(unitFor('weight') === 'lb' ? Math.round(value * 2) / 2 : value);
  };
  const suggestionKg = kg => unitFor('weight') === 'lb' ? Math.round(kg * LB_PER_KG * 2) / (2 * LB_PER_KG) : kg;
  const parseWeight = value => {
    const n = parse(value);
    return Number.isFinite(n) ? (unitFor('weight') === 'lb' ? n / LB_PER_KG : n) : NaN;
  };
  const formatDistance = km => km == null ? '' : num(unitFor('distance') === 'mi' ? km / KM_PER_MI : km);
  const parseDistance = value => {
    const n = parse(value);
    return Number.isFinite(n) ? (unitFor('distance') === 'mi' ? n * KM_PER_MI : n) : NaN;
  };
  const formatDuration = sec => sec == null ? '' : num(sec / 60);
  const parseDuration = value => { const n = parse(value); return Number.isFinite(n) ? Math.round(n * 60) : NaN; };
  const isDistanceExercise = id => {
    const ex = exById.get(id);
    return !!ex && (ex.muscle === 'Cardio' || /correr|cinta|running|treadmill|bicicleta|bici|cycling|spinning|el[ií]ptica|elliptical|remo indoor|erg[oó]metro/i.test(ex.name));
  };
  // 45 → «45 s» · 65 → «1 min 5 s» · 1800 → «30 min» · 3900 → «1 h 5 min»
  const timeText = sec => {
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = Math.round(sec % 60);
    return [h && `${h} h`, m && `${m} min`, s && `${s} s`].filter(Boolean).join(' ');
  };
  const fmtSet = s => {
    if (s.km || s.sec) return [s.kg ? `${formatWeight(s.kg)} ${unitFor('weight')}` : '', s.reps ? `${s.reps} reps` : '', s.km ? `${formatDistance(s.km)} ${unitFor('distance')}` : '', s.sec ? timeText(s.sec) : ''].filter(Boolean).join(' · ');
    return s.kg ? `${formatWeight(s.kg)} ${unitFor('weight')} × ${s.reps || 0}` : `${s.reps || 0} reps`;
  };
  const setInputs = (ex, s, p) => {
    const cardio = isDistanceExercise(ex.exId);
    const first = cardio ? 'distance' : 'kg', second = cardio ? 'duration' : 'reps';
    const firstValue = cardio ? s.km : s.kg, previous = cardio ? s.ph?.km : s.ph?.kg;
    const secondValue = cardio ? s.sec : s.reps, previousSecond = cardio ? s.ph?.sec : s.ph?.reps;
    const value = cardio ? formatDistance(firstValue) : formatWeight(firstValue);
    const placeholder = cardio ? formatDistance(previous) : formatWeight(previous);
    const next = cardio ? formatDuration(secondValue) : (secondValue ?? '');
    const nextPlaceholder = cardio ? formatDuration(previousSecond) : (previousSecond ?? '');
    return `<input class="set-in" data-f="${first}" inputmode="decimal" enterkeyhint="next" value="${value}" placeholder="${placeholder}"><input class="set-in" data-f="${second}" inputmode="${cardio ? 'decimal' : 'numeric'}" enterkeyhint="done" value="${next}" placeholder="${nextPlaceholder}">`;
  };
  const setHeadings = id => {
    const cardio = isDistanceExercise(id);
    return `<span>SERIE</span><span>ÚLTIMA VEZ</span><span>${(cardio ? unitFor('distance') : unitFor('weight')).toUpperCase()}</span><span>${cardio ? 'MIN' : 'REPS'}</span><span>✓</span>`;
  };
  function updateSet(s, field, value) {
    if (field === 'kg') { const n = parseWeight(value); if (value.trim() === '' || Number.isFinite(n)) s.kg = value.trim() ? n : null; }
    else if (field === 'distance') { const n = parseDistance(value); if (value.trim() === '' || Number.isFinite(n)) s.km = value.trim() ? n : null; }
    else if (field === 'duration') { const n = parseDuration(value); if (value.trim() === '' || Number.isFinite(n)) s.sec = value.trim() ? n : null; }
    else if (field === 'reps' && (/^\d+$/.test(value.trim()) || value.trim() === '')) s.reps = value.trim() ? Number(value) : null;
  }
  function validateRow(row) {
    const bad = [...row.querySelectorAll('.set-in')].find(input => input.value.trim() && (input.dataset.f === 'kg' || input.dataset.f === 'distance'
      ? !Number.isFinite(input.dataset.f === 'kg' ? parseWeight(input.value) : parseDistance(input.value))
      : input.dataset.f === 'duration' ? !Number.isFinite(parseDuration(input.value)) : !/^\d+$/.test(input.value.trim())));
    if (!bad) return true;
    toast(bad.dataset.f === 'reps' ? 'Las repeticiones deben ser un número entero' : 'Usa hasta dos decimales');
    bad.focus();
    return false;
  }
  function updateControls() {
    document.querySelectorAll('#set-weight-unit [data-unit], #set-distance-unit [data-unit]').forEach(b => {
      const kind = b.closest('#set-weight-unit') ? 'weight' : 'distance';
      b.classList.toggle('on', b.dataset.unit === unitFor(kind));
    });
  }
  function chooseUnit(event) {
    const button = event.target.closest('[data-unit]');
    if (!button) return;
    const group = button.closest('#set-weight-unit, #set-distance-unit');
    if (!group) return;
    const kind = group.id === 'set-weight-unit' ? 'weight' : 'distance';
    const valid = kind === 'weight' ? ['kg', 'lb'] : ['km', 'mi'];
    if (!valid.includes(button.dataset.unit)) return;
    if (kind === 'weight') S.gymWeightUnit = button.dataset.unit; else S.gymDistanceUnit = button.dataset.unit;
    saveSettings();
    gymRenderAll();
    updateControls();
  }
  document.querySelector('#set-weight-unit')?.addEventListener('click', chooseUnit);
  document.querySelector('#set-distance-unit')?.addEventListener('click', chooseUnit);
  document.addEventListener('click', event => {
    const button = event.target.closest('.set-row [data-act="check"]');
    if (button && !validateRow(button.closest('.set-row'))) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  document.addEventListener('input', event => {
    const input = event.target;
    if (!input.matches('.set-in')) return;
    const page = input.closest('.wk-page');
    if (!page) return;
    const row = input.closest('.set-row');
    const ex = wkData?.exercises[+row.dataset.ex], set = ex?.sets[+row.dataset.set];
    if (set) updateSet(set, input.dataset.f, input.value);
  }, true);
  updateControls();
  window.GymUnits = Object.freeze({ unitFor, formatWeight, formatVolume, compactWeight, formatSuggestion, suggestionKg, parseWeight, formatDistance, parseDistance, parseDuration, formatDuration, isDistanceExercise, fmtSet, setInputs, setHeadings, updateSet, validateRow, updateControls });
})();
