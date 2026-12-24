/* Tracking · v3.16.0 · carreras compactas: los puntos del mapa y las series (pulso, ritmo, cadencia, distancia) pasan de una
   lista de listas a un texto corto. Ocupan ~5 veces menos en el móvil y en las copias, y la app abre antes: leer un texto
   es inmediato; crear cientos de miles de listas pequeñas, no.
   Cada columna (latitud, longitud…) va aparte y guarda solo lo que cambia de una fila a la siguiente, en base 64.
   Nunca se pierde nada: si al leerlo no sale exactamente lo mismo, se deja como estaba. Lógica pura con tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TrackPack = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', HALF = 32, NONE = '.', SEP = '~', MAX_DIGITS = 7;
  const CODE = new Map([...ABC].map((c, i) => [c.charCodeAt(0), i]));

  /* Entero → 1 o más letras (5 bits por letra; las 32 últimas del abecedario avisan de que sigue). */
  function write(n) {
    let v = n < 0 ? -n * 2 - 1 : n * 2, out = '';
    while (v >= HALF) { out += ABC[HALF + (v % HALF)]; v = Math.floor(v / HALF); }
    return out + ABC[v];
  }

  // Decimales que hacen falta para guardar todos los valores sin cambiar ninguno (null si no llega con MAX_DIGITS).
  function digitsOf(values) {
    for (let d = 0; d <= MAX_DIGITS; d++) { const k = 10 ** d; if (values.every(v => v == null || Math.round(v * k) / k === v)) return d; }
    return null;
  }

  /* Columna → «decimales» + «unidad» (1 = todo va de 1000 en 1000, como las horas en ms de segundo en segundo) + diferencias. */
  function column(values) {
    const digits = digitsOf(values);
    if (digits == null) return null;
    const k = 10 ** digits, ints = values.map(v => (v == null ? null : Math.round(v * k))), steps = [];
    let prev = null;
    for (const n of ints) if (n != null) { steps.push(prev == null ? n : n - prev); prev = n; }
    const unit = steps.length > 1 && steps.slice(1).every(n => n % 1000 === 0) ? 1000 : 1;
    let i = 0;
    return `${digits}${unit > 1 ? 1 : 0}${ints.map(n => (n == null ? NONE : write(i++ ? steps[i - 1] / unit : steps[0]))).join('')}`;
  }
  function values(text) {
    const k = 10 ** Number(text[0]), unit = text[1] === '1' ? 1000 : 1, out = [];
    let sum = 0, first = true, v = 0, scale = 1;
    for (let i = 2; i < text.length; i++) {
      if (text[i] === NONE) { out.push(null); continue; }
      const c = CODE.get(text.charCodeAt(i));
      v += (c % HALF) * scale;
      if (c >= HALF) { scale *= HALF; continue; }
      const n = v % 2 ? -(v + 1) / 2 : v / 2;
      sum += first ? n : n * unit;
      out.push(sum / k);
      first = false; v = 0; scale = 1;
    }
    return out;
  }

  /* Texto (o lista antigua, tal cual) → filas. Lo que no sea ninguna de las dos cosas, []. */
  function unpack(data) {
    if (typeof data !== 'string') return Array.isArray(data) ? data : [];
    const cols = data.split(SEP).slice(1).map(values);
    return cols.length ? cols[0].map((_, i) => cols.map(c => c[i])) : [];
  }
  const sameRows = (a, b) => a.length === b.length && a.every((r, i) => r.length === b[i].length && r.every((v, k) => v === b[i][k]));

  /* Filas → texto. Se queda la lista si tiene menos de 2 filas, si no son números o si no se recupera idéntica. */
  function pack(rows) {
    if (!Array.isArray(rows) || rows.length < 2) return rows;
    const width = Array.isArray(rows[0]) ? rows[0].length : 0;
    if (!width || !rows.every(r => Array.isArray(r) && r.length === width && r.every(v => v === null || Number.isFinite(v)))) return rows;
    const cols = Array.from({ length: width }, (_, k) => column(rows.map(r => r[k])));
    if (cols.includes(null)) return rows;
    const text = SEP + cols.join(SEP);
    return sameRows(unpack(text), rows) ? text : rows;
  }

  const mapValues = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fn(v)]));
  // Series de un recorrido, siempre como listas (vengan como vengan).
  const series = s => mapValues(s || {}, unpack);

  /* Recorrido entero compacto. pk: 1 → ya está hecho (los de versiones anteriores no lo llevan). */
  const track = t => ({ ...t, points: pack(t.points), ...(t.series ? { series: mapValues(t.series, pack) } : {}), pk: 1 });
  const done = t => !!t && t.pk === 1;

  return { pack, unpack, series, track, done };
});
