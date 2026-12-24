/* Tracking · leer y escribir recorridos GPX y TCX (C19b). Lógica pura, sin DOMParser (funciona en Node).
   Un punto es { lat, lon, ele?, t? } (t en ms), como en geo.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./track-pack.js'));
  else root.Gpx = factory(root.TrackPack);
})(typeof self !== 'undefined' ? self : globalThis, function (TrackPack) {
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

  /* Pulso y cadencia de cada punto (v3.14.0): extensiones de Garmin en GPX (hr, cad) y HeartRateBpm / Cadence en TCX.
     Corriendo o andando muchos relojes cuentan los pasos de un solo pie: se pasa a pasos por minuto. */
  function sampler() {
    const hr = [], cad = [];
    return {
      add(body, t) {
        if (!Number.isFinite(t) || !/hr>|bpm|cad/i.test(body)) return;
        const h = parseFloat(tag(body, 'hr') || tag(tag(body, 'HeartRateBpm') || '', 'Value')), c = parseFloat(tag(body, 'cad') || tag(body, 'RunCadence') || tag(body, 'Cadence'));
        if (h > 20 && h < 260) hr.push([t, h]);
        if (c > 0 && c < 300) cad.push([t, c]);
      },
      result(type) {
        const mean = cad.reduce((s, c) => s + c[1], 0) / (cad.length || 1), oneFoot = type !== 'ride' && mean < (type === 'run' ? 120 : 75);
        const samples = { ...(hr.length ? { hr } : {}), ...(cad.length ? { cad: oneFoot ? cad.map(([t, c]) => [t, c * 2]) : cad } : {}) };
        return Object.keys(samples).length ? { samples } : {};
      },
    };
  }

  function parseGpx(xml) {
    const points = [], extra = sampler();
    const re = /<(?:\w+:)?(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?\1>)/gi;
    let m;
    while ((m = re.exec(xml))) {
      const body = m[3] || '';
      const p = point(attr(m[2], 'lat'), attr(m[2], 'lon'), body ? parseFloat(tag(body, 'ele')) : NaN, body ? time(tag(body, 'time')) : NaN);
      if (valid(p)) { points.push(p); extra.add(body, p.t); }
    }
    const trk = tag(xml, 'trk') || xml, type = guessType(tag(trk, 'type'));
    return { name: tag(trk, 'name') || tag(xml, 'name'), type, points, ...extra.result(type) };
  }
  function parseTcx(xml) {
    const points = [], extra = sampler();
    const re = /<(?:\w+:)?Trackpoint\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Trackpoint>/gi;
    let m;
    while ((m = re.exec(xml))) {
      const b = m[1];
      const p = point(parseFloat(tag(b, 'LatitudeDegrees')), parseFloat(tag(b, 'LongitudeDegrees')), parseFloat(tag(b, 'AltitudeMeters')), time(tag(b, 'Time')));
      if (valid(p)) points.push(p);
      extra.add(b, time(tag(b, 'Time')));
    }
    const sport = /<(?:\w+:)?Activity\b[^>]*\bSport\s*=\s*["']([^"']+)/i.exec(xml), type = guessType(sport && sport[1]);
    return { name: tag(xml, 'Notes') || tag(xml, 'Name'), type, points, ...extra.result(type) };
  }
  // Texto de un archivo .gpx o .tcx → { name, type, points, samples?: { hr, cad } de [[ms, valor]] }. Error si no hay puntos.
  function parseTrackFile(text) {
    const xml = String(text || '');
    const out = /<(?:\w+:)?TrainingCenterDatabase\b/i.test(xml) ? parseTcx(xml) : parseGpx(xml);
    if (out.points.length < 2) throw new Error('El archivo no tiene un recorrido con puntos GPS');
    return out;
  }

  // Pulso y cadencia de un punto en el formato de Garmin, que Strava entiende (la cadencia, de un solo pie menos en bici).
  function extensions(p, type) {
    if (!p.hr && !p.cad) return '';
    return `<extensions><gpxtpx:TrackPointExtension>${p.hr ? `<gpxtpx:hr>${Math.round(p.hr)}</gpxtpx:hr>` : ''}${p.cad ? `<gpxtpx:cad>${Math.round(type === 'ride' ? p.cad : p.cad / 2)}</gpxtpx:cad>` : ''}</gpxtpx:TrackPointExtension></extensions>`;
  }
  // Recorrido → texto GPX 1.1 (para subirlo a mano a Strava u otra app). Los puntos pueden llevar hr y cad.
  function toGpx({ name = 'Actividad', type = 'run', points = [] }) {
    const kind = (TYPES.find(t => t.id === type) || TYPES[0]).gpx, ext = points.some(p => p.hr || p.cad);
    const pts = points.map(p => `      <trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}">`
      + (Number.isFinite(p.ele) ? `<ele>${p.ele.toFixed(1)}</ele>` : '')
      + (Number.isFinite(p.t) ? `<time>${new Date(p.t).toISOString()}</time>` : '') + extensions(p, type) + '</trkpt>').join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Tracking" xmlns="http://www.topografix.com/GPX/1/1"${ext ? ' xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"' : ''}>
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

  // Guardado: [lat, lon, ele|null, t|null] con 6 decimales (~10 cm). TracksStore lo pasa a texto (track-pack.js); unpack lee los dos.
  const pack = points => points.map(p => [Math.round(p.lat * 1e6) / 1e6, Math.round(p.lon * 1e6) / 1e6,
    Number.isFinite(p.ele) ? Math.round(p.ele * 10) / 10 : null, Number.isFinite(p.t) ? p.t : null]);
  const unpack = rows => TrackPack.unpack(rows).map(r => point(r[0], r[1], r[2] == null ? NaN : r[2], r[3] == null ? NaN : r[3])).filter(valid);

  return { TYPES, guessType, parseGpx, parseTcx, parseTrackFile, toGpx, pack, unpack };
});
