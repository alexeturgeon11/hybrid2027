/**
 * Moteur de navigateur des tests e2e : Chromium par défaut, WebKit avec PW_ENGINE=webkit
 * (npm run test:webkit). WebKit approche Safari mais ne remplace pas un vrai iPhone (décision DEV-06).
 */
import { readdirSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
export const engineName = (process.env.PW_ENGINE || 'chromium').toLowerCase() === 'webkit' ? 'webkit' : 'chromium';
export const browser = engineName === 'webkit' ? webkit : chromium;

/**
 * BUG-IMPORT-001 : WebKit pour Windows arrondit de façon instable la date d'un fichier modifié à une seconde pile (…,000) ;
 * il croit alors que le fichier a changé et refuse la lecture (NotFoundError), environ 4 fois sur 10. Les copies du dépôt
 * faites par tar ou git archive ont toutes des secondes pile. On décale d'une demi-seconde la date des fichiers de test
 * concernés (contenu inchangé). Ce n'est ni un délai ni une nouvelle tentative. Preuve : docs/RAPPORT-TESTS.md.
 */
if (engineName === 'webkit' && process.platform === 'win32') {
  for (const dir of ['examples', 'tests/fixtures']) {
    let names = []; try { names = readdirSync(join(process.cwd(), dir)); } catch { /* lancé hors du dépôt */ }
    for (const n of names.filter((x) => x.endsWith('.json'))) {
      const p = join(process.cwd(), dir, n); const ms = statSync(p).mtimeMs % 1000;
      if (ms < 20 || ms > 980) { const t = Math.floor(statSync(p).mtimeMs / 1000) + 0.5; utimesSync(p, t, t); }
    }
  }
}
