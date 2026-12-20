import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initDB, requestPersistence } from './db';
import { toast } from './ui/kit';
import './styles.css';

// Filet de sécurité (BUG-NUT-001) : une écriture qui échoue sans être interceptée par l'écran
// (enregistrement automatique d'un check-in, mesure…) est signalée au lieu de passer inaperçue.
addEventListener('unhandledrejection', (ev: PromiseRejectionEvent) => {
  const m = (ev.reason && (ev.reason.message || String(ev.reason))) || '';
  if (m) toast(/Enregistrement impossible|IDB|IndexedDB|transaction|database/i.test(m) ? m : `Erreur : ${m}`);
});

async function boot() {
  await initDB();
  // Demande au navigateur de ne pas effacer automatiquement les données (best effort)
  void requestPersistence();
  createRoot(document.getElementById('root')!).render(<App />);
  // Service worker : fonctionnement hors ligne (uniquement sur un vrai domaine, hors iframe)
  try {
    const inFrame = window.self !== window.top;
    // __FORCE_SW__ : uniquement pour les tests automatisés (serveur local http).
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || (window as any).__FORCE_SW__) && !inFrame && !(window as any).__NO_SW__) {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* ignore */ });
    }
  } catch { /* ignore */ }
}
void boot();
