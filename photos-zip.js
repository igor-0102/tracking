/* Tracking · ZIP de las fotos de progreso (C18c): crear y leer ZIP y nombres de archivo. Lógica pura.
   Se usa en el navegador (window.PhotosZip) y en los tests de Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PhotosZip = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const POSTURES = ['frente', 'perfil', 'espalda'];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // Nombre dentro del ZIP: una carpeta por año → «2026/2026-03-01_frente.jpg».
  const zipName = photo => `${photo.date.slice(0, 4)}/${photo.date}_${photo.posture}.jpg`;
  // De un nombre (con o sin carpeta) a { date, posture }; null si no es una foto de Tracking.
  function parseName(path) {
    const m = /(?:^|\/)(\d{4}-\d{2}-\d{2})_([a-z]+)\.jpe?g$/i.exec(String(path || ''));
    if (!m) return null;
    const posture = m[2].toLowerCase(), date = m[1];
    const d = new Date(`${date}T00:00:00Z`);
    if (!POSTURES.includes(posture) || isNaN(d) || d.toISOString().slice(0, 10) !== date) return null;
    return { date, posture, id: `${date}_${posture}` };
  }
  // Una foto del ZIP ya está si hay otra con el mismo id y el mismo tamaño.
  const isDuplicate = (existing, candidate) => existing.some(p => p.id === candidate.id && p.size === candidate.size);

  function header(sig, fields) {
    const out = new Uint8Array(4 + fields.reduce((s, [n]) => s + n, 0));
    const v = new DataView(out.buffer);
    v.setUint32(0, sig, true);
    let o = 4;
    for (const [n, val] of fields) { n === 2 ? v.setUint16(o, val, true) : v.setUint32(o, val, true); o += n; }
    return out;
  }
  const concat = parts => {
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };
  // files: [{ name, data: Uint8Array }] → ZIP sin comprimir (las fotos JPEG ya van comprimidas).
  function buildZip(files) {
    const local = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
      const common = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc], [4, n], [4, n], [2, name.length], [2, 0]];
      const head = concat([header(0x04034b50, common), name, f.data]);
      central.push(concat([header(0x02014b50, [[2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), name]));
      local.push(head);
      offset += head.length;
    }
    const dir = concat(central);
    const end = header(0x06054b50, [[2, 0], [2, 0], [2, central.length], [2, central.length], [4, dir.length], [4, offset], [2, 0]]);
    return concat([...local, dir, end]);
  }
  // ZIP → [{ name, method, size, data }] (data comprimida si method = 8; se descomprime fuera).
  function readZip(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let e = bytes.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('No es un archivo ZIP');
    const count = v.getUint16(e + 10, true);
    let p = v.getUint32(e + 16, true);
    const out = [];
    for (let i = 0; i < count; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP dañado');
      const method = v.getUint16(p + 10, true), comp = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const name = dec.decode(bytes.subarray(p + 46, p + 46 + nl));
      const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
      if (!name.endsWith('/')) out.push({ name, method, size, data: bytes.subarray(start, start + comp) });
      p += 46 + nl + xl + cl;
    }
    return out;
  }

  return { crc32, zipName, parseName, isDuplicate, buildZip, readZip };
});
