/**
 * Moteur de navigateur des tests e2e : Chromium par défaut, WebKit avec PW_ENGINE=webkit
 * (npm run test:webkit). WebKit approche Safari mais ne remplace pas un vrai iPhone (décision DEV-06).
 */
import { chromium, webkit } from 'playwright';
export const engineName = (process.env.PW_ENGINE || 'chromium').toLowerCase() === 'webkit' ? 'webkit' : 'chromium';
export const browser = engineName === 'webkit' ? webkit : chromium;
