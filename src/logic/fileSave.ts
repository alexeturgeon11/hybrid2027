/**
 * Remise d'un fichier généré sur l'appareil (BUG-OF-001, `1.2.4-rc.2`), sans réseau :
 *  1. dans l'aperçu Claude : capacité « downloads » de la page (feuille de partage native dans l'app Claude iOS) ;
 *  2. sur téléphone (Safari, app installée) : feuille de partage iOS avec le fichier (Enregistrer dans Fichiers, AirDrop, Mail, Imprimer) ;
 *  3. sinon : téléchargement classique.
 * Le fichier n'est jamais envoyé ailleurs : il est remis au système de l'appareil, qui demande à l'utilisatrice où le mettre.
 */
type Dl = { save: (r: { filename: string; data: Blob | ArrayBuffer | ArrayBufferView | string }) => Promise<{ status: string }> } | null;
let dl: Dl | undefined;
let dlPromise: Promise<Dl> | null = null;

/** À appeler à l'affichage de l'écran : la capacité de l'aperçu se résout de façon asynchrone (jamais pendant le clic). */
export function prepareFileSave(): Promise<Dl> {
  if (dlPromise) return dlPromise;
  const c = (globalThis as any).claude;
  dlPromise = !c?.use ? Promise.resolve(null) : Promise.race([
    Promise.resolve().then(() => c.use('downloads')).catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), 15000)),
  ]).then((x) => { dl = (x as Dl) || null; return dl; });
  return dlPromise;
}
/** Vrai dans le cadre d'aperçu Claude (impression du navigateur refusée). */
export const inClaudePreview = () => !!(globalThis as any).claude?.use;

export type SaveOutcome = 'saved' | 'shared' | 'downloaded' | 'cancelled';

export async function saveFile(bytes: Uint8Array, filename: string, mime: string, title?: string): Promise<SaveOutcome> {
  const blob = new Blob([bytes as any], { type: mime });
  if (dl) {
    try { await dl.save({ filename, data: blob }); return 'saved'; } catch (e: any) {
      if (e?.code === 'declined') return 'cancelled';
      if (!['unavailable', 'not_granted', 'capability_disabled', 'capability_removed', 'host_unavailable'].includes(e?.code)) throw new Error(e?.message || 'Enregistrement du fichier impossible.');
    }
  }
  const nav: any = typeof navigator !== 'undefined' ? navigator : {};
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (touch && typeof File !== 'undefined' && nav.canShare && nav.share) {
    const file = new File([blob], filename, { type: mime });
    if (nav.canShare({ files: [file] })) {
      try { await nav.share({ files: [file], title: title || filename }); return 'shared'; } catch (e: any) {
        if (e?.name === 'AbortError') return 'cancelled';
        // NotAllowedError (geste expiré) ou autre : on se rabat sur le téléchargement
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'downloaded';
}
