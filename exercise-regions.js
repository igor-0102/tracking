/* Relaciona ejercicios con zonas musculares del mapa, sin depender de la interfaz. */
'use strict';

(function exposeExerciseRegions(root, factory) {
  const bodyMap = typeof module === 'object' && module.exports ? require('./body-map.js') : root.BodyMap;
  const api = factory(bodyMap);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExerciseRegions = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function buildExerciseRegions(BodyMap) {
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const RULES = [
    [/curl.*(femoral|pierna)|flexion.*pierna/, ['isquios']],
    [/lumbar|hiperextension|buenos dias|superman/, ['lumbares']],
    [/encogimiento|shrug|remo al menton|face pull|paseo del granjero/, ['trapecio']],
    [/pullover/, ['dorsales']],
    [/prensa|zancada|subida al cajon|hack|bulgara|step ?up/, ['cuadriceps', 'gluteos']],
    [/elevacion frontal|press arnold|pajaro|deltoide/, ['deltoides']],
    [/sentadilla/, ['cuadriceps', 'gluteos']],
    [/elevacion lateral|press.*hombros|press militar/, ['deltoides']],
    [/extension de pierna|extension de cuadriceps/, ['cuadriceps']],
    [/aduccion de cadera/, ['aductores']],
    [/abduccion de cadera|hip thrust|patada de gluteo|puente de gluteo/, ['gluteos']],
    [/elevacion de gemelos|gemelo|calf raise/, ['gemelos']],
    [/curl.*(biceps|martillo|preacher)|predicador/, ['biceps']],
    [/triceps|extension de codo/, ['triceps']],
    [/press.*(banca|pecho)|apertura|cruce de poleas|flexiones|fondos.*pecho/, ['pecho']],
    [/remo|jalon|dominada|espalda/, ['dorsales', 'espalda-alta']],
    [/peso muerto/, ['lumbares', 'gluteos', 'isquios']],
  ];

  function validRegions(regions) {
    return [...new Set(regions || [])].filter(region => Object.hasOwn(BodyMap.REGIONS, region));
  }

  function namedPrimary(name) {
    const key = normalize(name);
    return (RULES.find(([pattern]) => pattern.test(key)) || [null, []])[1];
  }

  function catalogRegions(exercise) {
    const primary = validRegions(namedPrimary(exercise.name).length
      ? namedPrimary(exercise.name) : BodyMap.regionsFor(exercise.muscle));
    const secondary = validRegions((exercise.secondary || []).flatMap(BodyMap.regionsFor))
      .filter(region => !primary.includes(region));
    return { primary, secondary };
  }

  function userRegions(exercise) {
    const primary = validRegions(namedPrimary(exercise.name).length
      ? namedPrimary(exercise.name) : BodyMap.regionsFor(exercise.muscle));
    const secondary = validRegions((exercise.guide?.secondaryMuscles || []).flatMap(BodyMap.regionsFor))
      .filter(region => !primary.includes(region));
    return { primary, secondary };
  }

  function classify(regions, selected) {
    if (!selected.size) return '';
    if (regions.primary.some(region => selected.has(region))) return 'primary';
    return regions.secondary.some(region => selected.has(region)) ? 'secondary' : '';
  }

  return Object.freeze({ normalize, catalogRegions, userRegions, classify });
});
