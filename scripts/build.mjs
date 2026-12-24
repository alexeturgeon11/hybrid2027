/**
 * Build de production : un fichier index.html autonome (JS + CSS intégrés),
 * un manifeste PWA, un service worker hors ligne et les icônes.
 *   node scripts/build.mjs          → dist/
 *   node scripts/build.mjs --serve  → build + serveur local http://localhost:5173
 */
import * as esbuild from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const VERSION = pkg.version;
const BUILD_ID = `${VERSION}-${Date.now().toString(36)}`;

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'icons'), { recursive: true });

const result = await esbuild.build({
  entryPoints: [join(root, 'src/main.tsx')],
  bundle: true, minify: true, write: false, format: 'iife', target: ['safari15', 'es2020'],
  jsx: 'automatic', outdir: 'out', loader: { '.css': 'css' },
  define: { 'process.env.NODE_ENV': '"production"', __APP_VERSION__: JSON.stringify(VERSION) },
  legalComments: 'none',
});
const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = result.outputFiles.find((f) => f.path.endsWith('.css'))?.text || '';

const icon = (size, maskable = false) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${maskable ? 0 : 112}" fill="#7C8E76"/>
  <g fill="none" stroke="#F4F2ED" stroke-width="30" stroke-linecap="round">
    <path d="M150 176v160M110 206v100M362 176v160M402 206v100M150 256h212"/>
  </g>
  <text x="256" y="430" text-anchor="middle" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="64" font-weight="700" fill="#F4F2ED" letter-spacing="4">2027</text>
</svg>`;

let haveSharp = false;
try {
  const sharp = (await import('sharp')).default;
  for (const [name, size, mask] of [['apple-touch-icon.png', 180, false], ['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true]]) {
    await sharp(Buffer.from(icon(size, mask))).png().toFile(join(dist, 'icons', name));
  }
  haveSharp = true;
} catch { /* sharp absent : icône SVG seulement */ }
writeFileSync(join(dist, 'icons', 'icon.svg'), icon(512));

const manifest = {
  name: 'HYBRID 2027', short_name: 'HYBRID 2027', description: 'Suivi d’entraînement hybride, récupération et coaching adaptatif',
  lang: 'fr', start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
  background_color: '#F4F2ED', theme_color: '#F4F2ED',
  icons: haveSharp ? [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ] : [{ src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
};
writeFileSync(join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

const page = ({ pwa }) => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>HYBRID 2027</title>
<meta name="description" content="Suivi d’entraînement hybride, récupération et coaching adaptatif — local-first." />
<meta name="theme-color" content="#F4F2ED" />
${pwa ? `<link rel="manifest" href="manifest.webmanifest" />
<link rel="apple-touch-icon" href="icons/${haveSharp ? 'apple-touch-icon.png' : 'icon.svg'}" />
<link rel="icon" href="icons/icon.svg" type="image/svg+xml" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="default" />
<meta name="apple-mobile-web-app-title" content="HYBRID 2027" />` : `<script>window.__NO_SW__ = true;</script>`}
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<noscript>HYBRID 2027 nécessite JavaScript.</noscript>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>`;
writeFileSync(join(dist, 'index.html'), page({ pwa: true }));
mkdirSync(join(root, 'dist-standalone'), { recursive: true });
writeFileSync(join(root, 'dist-standalone', 'index.html'), page({ pwa: false }));

const files = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg', ...(haveSharp ? ['./icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'] : [])];
writeFileSync(join(dist, 'sw.js'), `/* HYBRID 2027 — service worker (hors ligne). Build ${BUILD_ID} */
const CACHE = 'hybrid2027-${BUILD_ID}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Réseau d'abord pour la page (mises à jour), cache en secours (hors ligne)
  if (req.mode === 'navigate') {
    // Page d'erreur du serveur (404, 503…) : jamais mise en cache ; la dernière version enregistrée s'ouvre à la place
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); return r; }
      return r.status >= 400 ? caches.match('./index.html').then((hit) => hit || r) : r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
`);
writeFileSync(join(dist, '.nojekyll'), '');
console.log(`Build ${BUILD_ID} → dist/ (index.html ${(readFileSync(join(dist, 'index.html')).length / 1024).toFixed(0)} Ko, icônes PNG : ${haveSharp ? 'oui' : 'non'})`);

if (process.argv.includes('--serve')) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
  createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = join(dist, p);
    if (!f.startsWith(dist) || !existsSync(f)) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' });
    res.end(readFileSync(f));
  }).listen(5173, () => console.log('→ http://localhost:5173'));
}
