/* Prueba del APK · piezas: el móvil virtual (adb), la web servida desde el ordenador y las órdenes a la página de la app.
   La usa tools/prueba-apk.cjs. Solo sirve con un emulador de Android de pruebas: necesita permisos de administrador (root). */
'use strict';
const { execFileSync } = require('child_process');
const crypto = require('crypto'), fs = require('fs'), https = require('https'), os = require('os'), path = require('path');

const PKG = 'io.github.igor0102.tracking', HOST = 'igor-0102.github.io', WEB_PORT = 8443, DEBUG_PORT = 9333;
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp' };
const wait = ms => new Promise(done => setTimeout(done, ms));
/* ¿Llega a cumplirse en esos segundos? */
async function eventually(check, seconds) {
  for (let i = 0; i < seconds; i++) { if (check()) return true; await wait(1000); }
  return check();
}

/* ---------- El móvil ---------- */
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 256e6, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const shell = command => adb('shell', command);
/* Igual que shell, pero si la orden no vale en este Android devuelve ''. */
function tryShell(command) {
  try { return shell(command); } catch (error) { console.log(`  (no disponible: ${command} · ${String(error.stderr || error.message).trim().split('\n')[0]})`); return ''; }
}
const screenshot = file => fs.writeFileSync(file, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
const topActivity = () => (tryShell('dumpsys activity activities').match(/(?:topResumedActivity|ResumedActivity)[^\n]*?\s([\w.]+\/[\w.$]+)/) || [])[1] || '';
const kilobytes = paths => tryShell(`du -skc ${paths} 2>/dev/null | tail -1`).split(/\s/)[0] * 1 || 0;

/* ---------- La web, con la misma dirección que GitHub Pages ---------- */
function certificate() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tracking-cert-')), key = path.join(dir, 'k.pem'), cert = path.join(dir, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', `/CN=${HOST}`, '-addext', `subjectAltName=DNS:${HOST}`, '-keyout', key, '-out', cert], { stdio: 'ignore' });
  const pem = { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
  fs.rmSync(dir, { recursive: true, force: true });
  const spki = new crypto.X509Certificate(pem.cert).publicKey.export({ type: 'spki', format: 'der' });
  return { ...pem, hash: crypto.createHash('sha256').update(spki).digest('base64') };
}

/* web.root es la carpeta que se sirve; web.online = false es como quedarse sin internet. */
async function startWeb(root) {
  const { key, cert, hash } = certificate(), web = { root, online: true, hash, asked: [] };
  const server = https.createServer({ key, cert }, (req, res) => {
    if (!web.online) return req.socket.destroy();
    web.asked.push(req.url);
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/tracking\//, '') || 'index.html', full = path.join(web.root, name);
    const found = req.url.startsWith('/tracking/') && !name.includes('..') && fs.existsSync(full) && fs.statSync(full).isFile();
    res.writeHead(found ? 200 : 404, { 'content-type': `${TYPES[name.split('.').pop()] || 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'max-age=600' });
    res.end(found ? fs.readFileSync(full) : 'no está');
  });
  server.on('tlsClientError', () => { web.tlsErrors = (web.tlsErrors || 0) + 1; });
  await new Promise(done => server.listen(WEB_PORT, '127.0.0.1', done));
  web.close = () => { server.closeAllConnections(); server.close(); };
  return web;
}

/* El móvil virtual pide la web de GitHub Pages y se la da este ordenador. El APK no se toca: son opciones que el navegador
   de Android solo lee en móviles de pruebas. */
async function prepareDevice(web) {
  adb('root'); await wait(3000); adb('wait-for-device');
  tryShell('setenforce 0');
  adb('reverse', `tcp:${WEB_PORT}`, `tcp:${WEB_PORT}`);
  const file = path.join(os.tmpdir(), 'webview-command-line');
  fs.writeFileSync(file, `webview --host-resolver-rules="MAP ${HOST} 127.0.0.1:${WEB_PORT}" --ignore-certificate-errors-spki-list=${web.hash}\n`);
  adb('push', file, '/data/local/tmp/webview-command-line');
  shell('chmod 644 /data/local/tmp/webview-command-line');
}

/* ---------- La página de la app ---------- */
async function pageAddress() {
  const pid = shell(`pidof ${PKG} || true`).split(/\s/)[0];
  if (!pid) throw new Error('la app no está abierta');
  adb('forward', `tcp:${DEBUG_PORT}`, `localabstract:webview_devtools_remote_${pid}`);
  const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`, { signal: AbortSignal.timeout(5000) })).json();
  const page = list.find(p => p.type === 'page' && p.webSocketDebuggerUrl);
  if (!page) throw new Error('la app no tiene página');
  return page.webSocketDebuggerUrl;
}

/* run(función o texto, ...datos) lo ejecuta en la página y devuelve el resultado. Los datos y el resultado van en JSON. */
function pageRunner(socket) {
  let last = 0; const waiting = new Map();
  socket.onmessage = event => { const m = JSON.parse(event.data), done = waiting.get(m.id); if (done) { waiting.delete(m.id); done(m); } };
  const send = (method, params) => new Promise((resolve, reject) => {
    const id = ++last, timer = setTimeout(() => { waiting.delete(id); reject(new Error(`sin respuesta: ${method}`)); }, 60000);
    waiting.set(id, m => { clearTimeout(timer); if (m.error) reject(new Error(m.error.message)); else resolve(m.result); });
    socket.send(JSON.stringify({ id, method, params }));
  });
  return async (what, ...data) => {
    const expression = typeof what === 'function' ? `(${what})(...${JSON.stringify(data)})` : what;
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  };
}

async function connect() {
  let problem = null;
  for (let i = 0; i < 60; i++) {
    try {
      const socket = new WebSocket(await pageAddress());
      await new Promise((done, bad) => { socket.onopen = done; socket.onerror = () => bad(new Error('no conecta con la página')); });
      return { run: pageRunner(socket), close: () => socket.close() };
    } catch (error) { problem = error; await wait(1000); }
  }
  throw problem;
}

/* Espera a que `check` dé algo en la página (que puede estar recargándose). */
async function until(app, check, what, ms = 60000) {
  const end = Date.now() + ms; let problem = '';
  while (Date.now() < end) {
    try { const value = await app.run(check); if (value) return value; } catch (error) { problem = error.message; }
    await wait(500);
  }
  throw new Error(`${what}: no llega en ${ms / 1000} s ${problem}`);
}

const stop = () => shell(`am force-stop ${PKG}`);
/* Abre la app desde cero. Devuelve también los milisegundos que dice Android que tarda en enseñar algo. */
async function open() {
  stop(); await wait(1000);
  const ms = +(shell(`am start -W -n ${PKG}/.MainActivity`).match(/TotalTime: (\d+)/) || [])[1] || 0;
  return { ...(await connect()), ms };
}

module.exports = { PKG, adb, shell, tryShell, screenshot, topActivity, kilobytes, wait, eventually, startWeb, prepareDevice, connect, until, open, stop };
