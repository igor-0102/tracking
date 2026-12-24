/* Prueba de humo · v3.16.0: servidor local para tools/smoke.cjs. Sirve la web y prepara lo mismo que el service worker al
   instalarse: la página con un solo archivo de scripts, con las funciones de sw.js. */
'use strict';
const fs = require('fs'), http = require('http'), path = require('path'), vm = require('vm');

const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp' };

/* Lo que guarda sw.js: { página, app-junto.js }. */
function joined(root) {
  const read = f => fs.readFileSync(path.join(root, f), 'utf8');
  const context = vm.createContext({ self: { addEventListener() {} }, location: new URL('http://localhost/sw.js'), URL, console });
  vm.runInContext(`${read('sw.js')}\n;globalThis.api = { scriptNames, joinScripts, pageWithJoined };`, context);
  const { scriptNames, joinScripts, pageWithJoined } = context.api, html = read('index.html'), names = scriptNames(html);
  return { page: pageWithJoined(html), code: joinScripts(names, names.map(read)) };
}

/* «/» es la página con todo junto; «/suelta/…», la web tal cual está en el repo (para probar la instalación). */
async function startServer(root) {
  const { page, code } = joined(root), asked = [];
  const send = (res, status, type, body) => { res.writeHead(status, { 'content-type': `${type}; charset=utf-8` }); res.end(body); };
  const server = http.createServer((req, res) => {
    asked.push(req.url);
    const file = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1).replace(/^suelta\//, '') || 'index.html';
    if (file === 'app-junto.js') return send(res, 200, TYPES.js, code);
    if (file === 'index.html' && !req.url.startsWith('/suelta/')) return send(res, 200, TYPES.html, page);
    const full = path.join(root, file);
    if (file.includes('..') || !fs.existsSync(full) || fs.statSync(full).isDirectory()) return send(res, 404, 'text/plain', '');
    return send(res, 200, TYPES[file.split('.').pop()] || 'application/octet-stream', fs.readFileSync(full));
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { base: `http://127.0.0.1:${server.address().port}/`, hits: test => asked.filter(url => url.startsWith('/suelta/') && test(url)).length, close: () => { server.closeAllConnections(); server.close(); } };
}

module.exports = { startServer };
