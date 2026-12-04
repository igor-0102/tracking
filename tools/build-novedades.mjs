// Genera docs/NOVEDADES.md a partir de changelog.js. Uso: npm run build:novedades
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const Changelog = createRequire(import.meta.url)('../changelog.js');
writeFileSync(join(root, 'docs', 'NOVEDADES.md'), Changelog.toMarkdown());
console.log(`docs/NOVEDADES.md · ${Changelog.VERSIONS.length} versiones`);
