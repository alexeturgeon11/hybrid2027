/**
 * Copie l'application compilée (dist/) à la racine du dépôt, pour GitHub Pages (« Deploy from a branch », main, / (root)).
 *   npm run build && npm run deploy:root
 * Copie : index.html, sw.js, manifest.webmanifest, icons/ ; crée .nojekyll (désactive Jekyll, inutile ici).
 * Ne touche à aucune donnée : les données de l'utilisatrice restent dans son navigateur (IndexedDB).
 */
import { cpSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
if (!existsSync(join(dist, 'index.html'))) { console.error('dist/ absent : lancez d’abord « npm run build ».'); process.exit(1); }
for (const f of ['index.html', 'sw.js', 'manifest.webmanifest']) cpSync(join(dist, f), join(root, f));
cpSync(join(dist, 'icons'), join(root, 'icons'), { recursive: true });
writeFileSync(join(root, '.nojekyll'), '');
const build = (readFileSync(join(root, 'sw.js'), 'utf8').match(/Build ([^ ]+)/) || [])[1];
console.log(`Application ${build} copiée à la racine (index.html, sw.js, manifest.webmanifest, icons/, .nojekyll).`);
