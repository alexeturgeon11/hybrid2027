/**
 * Photos de repas et d'étiquettes (V1.2.2).
 *
 *  • Conservées UNIQUEMENT sur l'appareil (store foodPhotos), jamais envoyées automatiquement.
 *  • Réduites à l'enregistrement : côté le plus long ≤ 1280 px, JPEG qualité 0,72 (≈ 100 à 300 Ko).
 *  • Au plus 6 photos par repas ; jamais intégrées aux JSON d'échange : la demande d'analyse cite leur nom de fichier (ref),
 *    l'utilisatrice les joint elle-même à sa conversation avec le coach.
 *  • Supprimées avec le repas ; suppression groupée possible pour les repas déjà analysés.
 */
import type { FoodPhotoRecord, MealConsumptionRecord } from '../types';
import { getState, write } from '../db';
import { uid } from './dates';

export const MAX_PHOTOS_PER_MEAL = 6;
export const MAX_SIDE = 1280;
export const JPEG_QUALITY = 0.72;

export type PhotoDraft = Omit<FoodPhotoRecord, 'logId'> & { logId?: string };

export const photosOf = (log: Pick<MealConsumptionRecord, 'photoIds'>): FoodPhotoRecord[] => {
  const all = getState().foodPhotos;
  return (log.photoIds || []).map((id) => all.find((p) => p.id === id)).filter(Boolean) as FoodPhotoRecord[];
};
export const missingPhotos = (log: Pick<MealConsumptionRecord, 'photoIds'>) => (log.photoIds || []).length - photosOf(log).length;

export function photoStats() {
  const ph = getState().foodPhotos;
  return { count: ph.length, bytes: ph.reduce((a, p) => a + (p.bytes || 0), 0) };
}
export const fmtBytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} Ko` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`);

/** Taille réelle d'une data URL base64. */
export const dataUrlBytes = (u: string) => { const i = u.indexOf(','); const b = i >= 0 ? u.length - i - 1 : u.length; return Math.round((b * 3) / 4); };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Image illisible (format non pris en charge).')); im.src = src; });
}
function readDataUrl(file: Blob): Promise<string> {
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '')); fr.onerror = () => rej(new Error('Impossible de lire cette photo. Choisissez-la de nouveau.')); fr.readAsDataURL(file); });
}

/** Lit une image choisie ou photographiée et la réduit (aucun envoi réseau). */
export async function preparePhoto(file: File, kind: 'meal' | 'label'): Promise<PhotoDraft> {
  if (!/^image\//.test(file.type || 'image/')) throw new Error('Ce fichier n’est pas une image.');
  const src = await readDataUrl(file);
  let dataUrl = src; let width = 0; let height = 0;
  try {
    const im = await loadImage(src);
    const s = Math.min(1, MAX_SIDE / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
    width = Math.max(1, Math.round((im.naturalWidth || 1) * s)); height = Math.max(1, Math.round((im.naturalHeight || 1) * s));
    const c = document.createElement('canvas'); c.width = width; c.height = height;
    const ctx = c.getContext('2d');
    if (ctx) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); ctx.drawImage(im, 0, 0, width, height); dataUrl = c.toDataURL('image/jpeg', JPEG_QUALITY); }
  } catch (e: any) {
    throw new Error(e?.message || 'Image illisible.');
  }
  const id = uid('ph');
  return { id, kind, ref: `hyb-${id}.jpg`, dataUrl, width, height, bytes: dataUrlBytes(dataUrl), createdAt: new Date().toISOString() };
}

/** Supprime des photos (et les retire des repas qui les citent), en une seule transaction. */
export async function deletePhotos(ids: string[]) {
  if (!ids.length) return;
  const set = new Set(ids);
  const logs = getState().nutritionLogs.filter((l) => (l.photoIds || []).some((p) => set.has(p)))
    .map((l) => ({ ...l, photoIds: (l.photoIds || []).filter((p) => !set.has(p)), updatedAt: new Date().toISOString() }));
  await write([{ store: 'foodPhotos', del: ids }, ...(logs.length ? [{ store: 'nutritionLogs' as const, put: logs }] : [])]);
}

/** Photos des repas déjà analysés (libérer de l'espace sans toucher aux valeurs). */
export function analyzedPhotoIds(): string[] {
  return getState().nutritionLogs.filter((l) => l.analysis?.status === 'analyzed').flatMap((l) => l.photoIds || []).filter((id) => getState().foodPhotos.some((p) => p.id === id));
}

/** Fichier image prêt à partager ou télécharger (nom = référence citée dans la demande). */
export async function photoFile(p: FoodPhotoRecord): Promise<File> {
  const blob = await (await fetch(p.dataUrl)).blob();
  return new File([blob], p.ref, { type: 'image/jpeg' });
}

export function downloadPhoto(p: FoodPhotoRecord) {
  const a = document.createElement('a'); a.href = p.dataUrl; a.download = p.ref; document.body.appendChild(a); a.click();
  setTimeout(() => a.remove(), 500);
}

/** Partage natif (feuille de partage iOS) des photos ; repli : téléchargement un par un. */
export async function sharePhotos(list: FoodPhotoRecord[]): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (!list.length) return 'cancelled';
  try {
    const files = await Promise.all(list.map(photoFile));
    const nav = navigator as any;
    if (nav.share && nav.canShare?.({ files })) { await nav.share({ files, title: 'Photos pour l’analyse' }); return 'shared'; }
  } catch (e: any) { if (e?.name === 'AbortError') return 'cancelled'; }
  list.forEach(downloadPhoto);
  return 'downloaded';
}

export const newPhotoRecords = (drafts: PhotoDraft[], logId: string): FoodPhotoRecord[] => drafts.map((d) => ({ ...d, logId }));
