/* Mapa del cuerpo (vista frontal y de espaldas) con los músculos por zonas, dibujo propio.
   Estilo atlas: contorno oscuro, músculos en gris claro; el principal en rojo y el secundario en naranja.
   Cada zona lleva data-region para poder tocarla (buscador de ejercicios por músculo).
   Solo se dibuja la mitad izquierda; la derecha es su reflejo. Funciona en el navegador y en Node (tests). */
'use strict';

(function exposeBodyMap(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BodyMap = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function buildBodyMap() {
  const W = 200, H = 460;
  const MIRROR = `matrix(-1 0 0 1 ${W} 0)`;

  // Zonas tocables y su nombre en pantalla.
  const REGIONS = Object.freeze({
    pecho: 'Pecho', deltoides: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', antebrazo: 'Antebrazos',
    abdomen: 'Abdomen', oblicuos: 'Oblicuos', trapecio: 'Trapecio', 'espalda-alta': 'Espalda alta',
    dorsales: 'Dorsales', lumbares: 'Lumbares', gluteos: 'Glúteos', cuadriceps: 'Cuádriceps',
    aductores: 'Aductores', isquios: 'Isquiotibiales', gemelos: 'Gemelos',
  });

  // Grupos musculares de la app → zonas del dibujo.
  const GROUPS = Object.freeze({
    Pecho: ['pecho'], Espalda: ['dorsales', 'trapecio', 'espalda-alta', 'lumbares'], Hombros: ['deltoides'],
    Bíceps: ['biceps'], Tríceps: ['triceps'], Antebrazos: ['antebrazo'], Glúteos: ['gluteos'],
    Piernas: ['cuadriceps', 'isquios', 'aductores', 'gemelos'], Core: ['abdomen', 'oblicuos'],
    Cardio: ['cuadriceps', 'isquios', 'gemelos'], Gemelos: ['gemelos'], Trapecio: ['trapecio'],
    Abdomen: ['abdomen'], Lumbares: ['lumbares'], Cuádriceps: ['cuadriceps'], Isquiotibiales: ['isquios'],
    Aductores: ['aductores'], Otro: [],
  });

  // Contorno compartido por las dos vistas (mitad izquierda, de cuello a entrepierna).
  const HEAD = 'M100 12C88 12 82 21 82 33C82 38 83 42 84 46C80 45 79 49 80 53C81 57 83 59 85 59C87 66 93 71 100 72';
  const BODY = 'M88 66L88 80C82 84 72 86 62 88C48 90 38 100 36 116C34 130 33 142 32 154C31 164 30 170 28 178'
    + 'C24 192 20 210 18 228C17 236 16 242 15 248C11 254 9 264 11 274C13 280 17 279 18 273C19 279 23 282 26 278'
    + 'C27 270 28 264 29 258C30 252 31 246 32 240C36 222 42 204 46 190C50 178 54 164 56 150C57 138 58 126 59 118'
    + 'C62 140 66 166 69 192C69 208 65 222 63 236C58 262 58 296 66 330C67 342 66 352 66 362C62 378 64 400 72 418'
    + 'C72 426 68 436 64 442C61 448 70 452 83 450C89 449 92 444 90 436C89 428 90 420 91 414C96 396 97 376 94 360'
    + 'C92 350 92 342 94 334C98 310 99 280 100 256';

  const DELT = 'M64 90C50 91 40 100 38 116C37 127 38 134 40 140C46 128 54 118 62 112C65 104 66 96 64 90Z';
  const UPPER_ARM = 'M42 142C47 130 54 121 60 118C59 134 57 150 53 164C49 172 42 176 36 172C36 160 38 150 42 142Z';
  const FOREARM = 'M36 180C42 176 46 180 46 188C42 204 36 224 32 240L18 238C20 216 26 196 36 180Z';

  // Zonas de cada vista: [región, trazado]. Mitad izquierda.
  const SHAPES = {
    front: [
      ['trapecio', 'M88 80C82 84 74 86 66 88C74 90 81 91 88 91Z'],
      ['deltoides', DELT],
      ['pecho', 'M100 92C90 90 78 89 66 91C62 100 60 110 62 118C70 130 85 135 100 132Z'],
      ['biceps', UPPER_ARM],
      ['antebrazo', FOREARM],
      ['abdomen', 'M100 136L88 136C86 142 86 148 87 154L100 154ZM100 157L87 157C86 163 86 169 87 175L100 175Z'
        + 'M100 178L87 178C86 185 86 191 87 197L100 197ZM100 200L87 200C86 214 90 227 100 239Z'],
      ['oblicuos', 'M64 124C71 132 79 137 85 139C83 158 84 182 85 202C79 208 74 212 69 214C69 184 67 152 64 124Z'],
      ['cuadriceps', 'M64 250C70 242 84 246 91 258C95 282 94 310 90 328C84 336 74 336 70 330C62 306 60 276 64 250Z'],
      ['aductores', 'M94 261C97 257 99 258 99 262C98 282 96 300 93 314C94 294 95 276 94 261Z'],
      ['gemelos', 'M67 362C63 378 64 396 71 411L78 409C80 390 78 372 73 358ZM91 358C96 374 96 394 91 410C86 394 85 374 91 358Z'],
    ],
    back: [
      ['trapecio', 'M100 66C96 74 94 78 88 80C80 84 72 86 64 88C75 93 85 102 91 114C96 126 98 138 100 152Z'],
      ['deltoides', DELT],
      ['espalda-alta', 'M66 93C76 99 84 106 89 116C82 119 72 117 62 114C63 106 64 99 66 93Z'],
      ['triceps', UPPER_ARM],
      ['antebrazo', FOREARM],
      ['dorsales', 'M62 118C74 119 86 123 92 132C95 146 96 160 94 174C87 186 78 196 69 204C68 176 66 146 62 118Z'],
      ['lumbares', 'M100 160L96 160C94 180 92 198 92 214L100 218Z'],
      ['gluteos', 'M100 224C90 216 74 218 66 230C61 246 63 263 72 270C82 276 94 272 100 264Z'],
      ['isquios', 'M66 276C78 280 90 278 98 273C98 298 94 318 90 330C84 336 74 336 70 330C64 312 63 294 66 276Z'],
      ['gemelos', 'M68 354C75 345 86 345 92 353C96 370 92 389 86 398C82 402 75 400 72 394C65 382 65 366 68 354Z'],
    ],
  };

  // Detalles de anatomía (sin relleno): rodillas, ombligo, codos, columna.
  const LINES = {
    front: 'M72 340C77 346 86 346 90 340M96 188C97 190 99 190 100 188M30 176C32 179 35 180 37 178M79 262C76 286 76 308 80 326M84 330C88 322 90 314 90 306',
    back: 'M100 152V220M74 338C79 342 86 342 90 338M33 176C35 179 38 180 40 178M82 280C82 298 81 314 80 330M80 360C80 374 80 386 80 396',
  };

  const both = (cls, d, extra = '') => `<path class="${cls}" d="${d}"${extra}/><path class="${cls}" d="${d}" transform="${MIRROR}"${extra}/>`;

  function regionsFor(group) {
    return Object.prototype.hasOwnProperty.call(GROUPS, group) ? GROUPS[group] : [];
  }

  // Dibuja una vista. primary / secondary: listas de regiones; tappable: añade botones accesibles;
  // levels: { pecho: 3 } → clase n3, para pintar cuánto se ha trabajado o el nivel de fuerza (muscle-map-ui.js).
  function svg(view, { primary = [], secondary = [], levels = {}, tappable = false, label = '' } = {}) {
    const on = new Set(primary), sec = new Set(secondary.filter(r => !on.has(r)));
    const zones = SHAPES[view].map(([region, d]) => {
      const state = on.has(region) ? ' on' : sec.has(region) ? ' sec' : levels[region] > 0 ? ` n${Math.round(levels[region])}` : '';
      const attrs = ` data-region="${region}"${tappable ? ` role="button" tabindex="0" aria-label="${REGIONS[region]}"` : ''}`;
      return both(`mu${state}`, d, attrs);
    }).join('');
    const title = label ? ` aria-label="${label.replace(/[&<>"']/g, '')}"` : ' aria-hidden="true"';
    return `<svg class="body-map${tappable ? ' tappable' : ''}" viewBox="0 0 ${W} ${H}" role="img"${title}>`
      + both('skin', `${HEAD}Z`) + both('skin', `${BODY}L100 64L86 64Z`)
      + zones + both('outline', HEAD) + both('outline', BODY) + both('detail', LINES[view]) + '</svg>';
  }

  return Object.freeze({ REGIONS, GROUPS, SHAPES, regionsFor, svg });
});
