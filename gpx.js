/* Tracking · leer y escribir recorridos GPX y TCX (C19b). Lógica pura, sin DOMParser (funciona en Node).
   Un punto es { lat, lon, ele?, t? } (t en ms), como en geo.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Gpx = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const TYPES = [
    { id: 'run', label: 'Correr', exercise: 'Correr', gpx: 'running' },
    { id: 'walk', label: 'Caminar', exercise: 'Caminar', gpx: 'walking' },
    { id: 'ride', label: 'Bici', exercise: 'Bicicleta', gpx: 'cycling' },
    { id: 'hike', label: 'Senderismo', exercise: 'Senderismo', gpx: 'hiking' },
  ];
  // Tipo a partir del texto del archivo (<type> de GPX o Sport de TCX), en inglés o en español.
  function guessType(text) {
    const s = String(text || '').toLowerCase();
    if (/bik|cycl|ride|bici/.test(s)) return 'ride';
    if (/hik|sender|trek/.test(s)) return 'hike';
    if (/walk|camin/.test(s)) return 'walk';
    return 'run';
  }
  const unescapeXml = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
  const escapeXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const tag = (xml, name) => {
    const m = new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${name}>`, 'i').exec(xml);
    return m ? unescapeXml(m[1]) : '';
  };
  const attr = (open, name) => {
    const m = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i').exec(open);
    return m ? Number(m[1]) : NaN;
  };
  const time = s => { const t = Date.parse(s); return Number.isFinite(t) ? t : undefined; };
  const point = (lat, lon, ele, t) => ({ lat, lon, ...(Number.isFinite(ele) ? { ele } : {}), ...(Number.isFinite(t) ? { t } : {}) });
  const valid = p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

  function parseGpx(xml) {
    const points = [];
    const re = /<(?:\w+:)?(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?\1>)/gi;
    let m;
    while ((m = re.exec(xml))) {
      const body = m[3] || '';
      const p = point(attr(m[2], 'lat'), attr(m[2], 'lon'), body ? parseFloat(tag(body, 'ele')) : NaN, body ? time(tag(body, 'time')) : NaN);
      if (valid(p)) points.push(p);
    }
    const trk = tag(xml, 'trk') || xml;
    return { name: tag(trk, 'name') || tag(xml, 'name'), type: guessType(tag(trk, 'type')), points };
  }
  function parseTcx(xml) {
    const points = [];
    const re = /<(?:\w+:)?Trackpoint\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Trackpoint>/gi;
    let m;
    while ((m = re.exec(xml))) {
      const b = m[1];
      const p = point(parseFloat(tag(b, 'LatitudeDegrees')), parseFloat(tag(b, 'LongitudeDegrees')), parseFloat(tag(b, 'AltitudeMeters')), time(tag(b, 'Time')));
      if (valid(p)) points.push(p);
    }
    const sport = /<(?:\w+:)?Activity\b[^>]*\bSport\s*=\s*["']([^"']+)/i.exec(xml);
    return { name: tag(xml, 'Notes') || tag(xml, 'Name'), type: guessType(sport && sport[1]), points };
  }
  // Texto de un archivo .gpx o .tcx → { name, type, points }. Error si no hay puntos.
  function parseTrackFile(text) {
    const xml = String(text || '');
    const out = /<(?:\w+:)?TrainingCenterDatabase\b/i.test(xml) ? parseTcx(xml) : parseGpx(xml);
    if (out.points.length < 2) throw new Error('El archivo no tiene un recorrido con puntos GPS');
    return out;
  }

  // Recorrido → texto GPX 1.1 (para subirlo a mano a Strava u otra app).
  function toGpx({ name = 'Actividad', type = 'run', points = [] }) {
    const kind = (TYPES.find(t => t.id === type) || TYPES[0]).gpx;
    const pts = points.map(p => `      <trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}">`
      + (Number.isFinite(p.ele) ? `<ele>${p.ele.toFixed(1)}</ele>` : '')
      + (Number.isFinite(p.t) ? `<time>${new Date(p.t).toISOString()}</time>` : '') + '</trkpt>').join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Tracking" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${escapeXml(name)}</name>
    <type>${kind}</type>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
  }

  // Guardado compacto: [lat, lon, ele|null, t|null] con 6 decimales (~10 cm).
  const pack = points => points.map(p => [Math.round(p.lat * 1e6) / 1e6, Math.round(p.lon * 1e6) / 1e6,
    Number.isFinite(p.ele) ? Math.round(p.ele * 10) / 10 : null, Number.isFinite(p.t) ? p.t : null]);
  const unpack = rows => (Array.isArray(rows) ? rows : []).map(r => point(r[0], r[1], r[2] == null ? NaN : r[2], r[3] == null ? NaN : r[3])).filter(valid);

  return { TYPES, guessType, parseGpx, parseTcx, parseTrackFile, toGpx, pack, unpack };
});
