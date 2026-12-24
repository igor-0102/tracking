// Prepara www/, lo único de la web que va dentro del .apk: el aviso de «Sin conexión» de la primera vez.
// La app abre la web de GitHub Pages (server.url en capacitor.config.json) y sw.js la guarda en el móvil. Hasta la 3.15.0
// iba aquí la web entera con las fotos: 8,5 MB que la app nunca leía.
// Uso: npm run build:www
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
// offline.html es el errorPath de Capacitor; index.html solo está porque «cap sync» no sigue sin él.
for (const name of ['offline.html', 'index.html']) cpSync(join(root, 'native', 'offline.html'), join(out, name));
console.log('www/ lista: solo el aviso de «Sin conexión»');
