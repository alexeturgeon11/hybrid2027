/**
 * Persistance locale (IndexedDB) + cache mémoire réactif.
 *
 * Toutes les données sont chargées en mémoire au démarrage (volume faible :
 * quelques Mo au maximum), puis chaque écriture est appliquée au cache ET
 * à IndexedDB dans une transaction. Si IndexedDB est indisponible (navigation
 * privée, iframe restreinte), l'application bascule en mode mémoire et
 * l'indique clairement à l'utilisatrice.
 */
import type {
  BodyCompEntry, ProgramRecord, ProgramVersion, RecoveryEntry, ReferenceEntry,
  SessionLog, Settings, WeeklyReviewRecord, RecoveryActivityDef, RecoveryActivityLog, SymptomEpisode, SymptomObservation, CareVisit, RehabPrescription, RehabVersion, RehabCompletion, TrainingRestriction, ReadinessSnapshot, NutritionPlanRecord, PlannedMealRecord, MealConsumptionRecord, FoodPhotoRecord, FoodLibraryEntry, HydrationLog, SupplementDef, SupplementLog, MealPrepRecord,
} from './types';
import { DEFAULT_RULES } from './types';

export const DB_NAME = 'hybrid2027';
/** v2 (app 1.1.1) : ajout des stores recoveryDefs et recoveryLogs. La mise à niveau crée uniquement les stores manquants (non destructive). */
export const DB_VERSION = 11; // v11 (app 1.2.11) : mealPreps ; v10 (app 1.2.6) : hydrationLogs, supplements, supplementLogs ; v9 (app 1.2.3) : foodLibrary ; v8 (app 1.2.2) : foodPhotos ; v7 (app 1.2.1) : nutritionLogs ; v6 (app 1.2.0) : nutritionPlans, nutritionMeals ; v5 (app 1.1.4) : readiness ; v3 (app 1.1.2) : symptomEpisodes, symptomObservations ; v4 (app 1.1.3) : careVisits, rehabPrescriptions, rehabVersions, rehabCompletions, restrictions

export const STORES = {
  programs: 'id',
  versions: 'id',
  logs: 'id',
  recovery: 'date',
  bodycomp: 'id',
  references: 'id',
  reviews: 'id',
  recoveryDefs: 'id',
  recoveryLogs: 'id',
  symptomEpisodes: 'id',
  symptomObservations: 'id',
  careVisits: 'id',
  rehabPrescriptions: 'id',
  rehabVersions: 'id',
  rehabCompletions: 'id',
  restrictions: 'id',
  readiness: 'date',
  nutritionPlans: 'id', // v6 (app 1.2.0) : menus importés (contenu original immuable)
  nutritionMeals: 'id', // v6 (app 1.2.0) : repas prévus (copies de travail modifiables)
  nutritionLogs: 'id', // v7 (app 1.2.1) : consommation réelle (journal alimentaire)
  foodPhotos: 'id', // v8 (app 1.2.2) : photos de repas et d'étiquettes (réduites, locales)
  foodLibrary: 'id', // v9 (app 1.2.3) : bibliothèque alimentaire personnelle
  hydrationLogs: 'id', // v10 (app 1.2.6) : ajouts d'eau
  supplements: 'id', // v10 (app 1.2.6) : routine de suppléments
  supplementLogs: 'id', // v10 (app 1.2.6) : prises confirmées (copie du nom et de la quantité)
  mealPreps: 'id', // v11 (app 1.2.11) : préparations culinaires planifiées
  kv: 'key',
} as const;

export type StoreName = keyof typeof STORES;

export interface DataState {
  programs: ProgramRecord[];
  versions: ProgramVersion[];
  logs: SessionLog[];
  recovery: RecoveryEntry[];
  bodycomp: BodyCompEntry[];
  references: ReferenceEntry[];
  reviews: WeeklyReviewRecord[];
  recoveryDefs: RecoveryActivityDef[];
  recoveryLogs: RecoveryActivityLog[];
  symptomEpisodes: SymptomEpisode[];
  symptomObservations: SymptomObservation[];
  careVisits: CareVisit[];
  rehabPrescriptions: RehabPrescription[];
  rehabVersions: RehabVersion[];
  rehabCompletions: RehabCompletion[];
  restrictions: TrainingRestriction[];
  readiness: ReadinessSnapshot[];
  nutritionPlans: NutritionPlanRecord[];
  nutritionMeals: PlannedMealRecord[];
  nutritionLogs: MealConsumptionRecord[];
  foodPhotos: FoodPhotoRecord[];
  foodLibrary: FoodLibraryEntry[];
  hydrationLogs: HydrationLog[];
  supplements: SupplementDef[];
  supplementLogs: SupplementLog[];
  mealPreps: MealPrepRecord[];
  settings: Settings;
}

type Row = Record<string, any>;

/* Connexion IndexedDB (correctif BUG-NUT-001, 1.2.3-rc.2 ; même code publié en production 1.1.6).
 * Avant : une seule connexion ouverte au démarrage, jamais rouverte. Quand le navigateur la ferme
 * (iOS : app en arrière-plan, sélecteur de photos, visionneuse Claude ; autre onglet qui met la base à niveau),
 * chaque écriture échouait (« The database connection is closing ») et rien n'était enregistré.
 * Maintenant : la connexion est surveillée (close, versionchange), rouverte à la demande, et une transaction
 * refusée pour cause de connexion fermée est rejouée (au plus 2 fois). Les écritures sont idempotentes
 * (put/delete par clé, clear + put), et une transaction annulée n'a rien écrit : la reprise est sûre.
 * La base n'est jamais supprimée ni réinitialisée. */
let db: IDBDatabase | null = null;
let opening: Promise<IDBDatabase> | null = null;
let persistent = false; // vrai dès qu'IndexedDB a été ouverte une fois
export let storageMode: 'indexeddb' | 'memory' = 'memory';
export let storageError: string | undefined;

const state: DataState = {
  programs: [], versions: [], logs: [], recovery: [], bodycomp: [], references: [], reviews: [], recoveryDefs: [], recoveryLogs: [], symptomEpisodes: [], symptomObservations: [], careVisits: [], rehabPrescriptions: [], rehabVersions: [], rehabCompletions: [], restrictions: [], readiness: [], nutritionPlans: [], nutritionMeals: [], nutritionLogs: [], foodPhotos: [], foodLibrary: [], hydrationLogs: [], supplements: [], supplementLogs: [], mealPreps: [],
  settings: { rules: { ...DEFAULT_RULES } },
};

const listeners = new Set<() => void>();
let revision = 0;

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function getRevision() { return revision; }
export function getState(): DataState { return state; }

function emit() {
  revision++;
  listeners.forEach((l) => l());
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB non disponible')); return; }
    let req: IDBOpenDBRequest;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const [name, keyPath] of Object.entries(STORES)) {
        if (!d.objectStoreNames.contains(name)) d.createObjectStore(name, { keyPath });
      }
    };
    let settled = false;
    // Bloquée : une autre page garde une ancienne connexion. On attend qu'elle la libère (versionchange) avant d'abandonner.
    let timer: ReturnType<typeof setTimeout> | undefined;
    req.onblocked = () => { if (!timer) timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error('Base de données bloquée par une autre page de l’application encore ouverte : fermez-la puis rechargez.')); } }, 10000); };
    req.onsuccess = () => { if (timer) clearTimeout(timer); if (settled) { req.result.close(); return; } settled = true; resolve(req.result); };
    req.onerror = () => {
      if (timer) clearTimeout(timer); if (settled) return; settled = true;
      const e = req.error;
      reject(e?.name === 'VersionError' ? new Error('Cette page est une version plus ancienne que vos données : rechargez l’application pour obtenir la dernière version.') : (e || new Error('Ouverture IndexedDB impossible')));
    };
  });
}

function adopt(d: IDBDatabase) {
  db = d;
  // Une autre page (nouvelle version) veut mettre la base à niveau : on libère la connexion ; elle sera rouverte à la prochaine opération.
  d.onversionchange = () => { try { d.close(); } catch { /* déjà fermée */ } if (db === d) db = null; };
  // Fermeture imposée par le navigateur (iOS) : on oublie la connexion.
  (d as any).onclose = () => { if (db === d) db = null; };
}

function forget(d: IDBDatabase) { if (db === d) { db = null; try { d.close(); } catch { /* déjà fermée */ } } }

/** Connexion ouverte (rouverte si le navigateur l'a fermée) ; null en mode mémoire. */
async function connection(): Promise<IDBDatabase | null> {
  if (!persistent) return null;
  if (db) return db;
  if (!opening) opening = openDB().then((d) => { adopt(d); return d; }).finally(() => { opening = null; });
  return opening;
}

/** Erreurs dues à une connexion fermée ou perdue (et non aux données) : on rouvre et on rejoue. */
function isConnectionError(e: any): boolean {
  if (!e) return true; // transaction annulée sans erreur : connexion perdue
  const n = e.name || '';
  return n === 'InvalidStateError' || n === 'UnknownError' || n === 'AbortError' || n === 'TransactionInactiveError' || /closing|closed|connection|server/i.test(e.message || '');
}

async function withRetry<T>(run: (d: IDBDatabase) => Promise<T>, empty: T): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const d = await connection();
    if (!d) return empty;
    try { return await run(d); } catch (e: any) {
      if (!isConnectionError(e)) throw e;
      forget(d);
      if (attempt >= 2) throw new Error(`Enregistrement impossible : la connexion à la base locale a été perdue (${e?.message || 'transaction annulée'}). Rien n’a été modifié ; vos saisies restent à l’écran. Réessayez, ou rechargez l’application.`);
    }
  }
}

/** Au retour au premier plan, vérifier la connexion (iOS peut l'avoir fermée pendant la suspension). */
function checkOnResume() {
  const d = db; if (!d) return;
  try { d.transaction('kv', 'readonly'); } catch { forget(d); }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkOnResume(); });
  addEventListener('pageshow', checkOnResume);
}

function readAll(store: StoreName): Promise<Row[]> {
  return withRetry((d) => readOnce(d, store), [] as Row[]);
}
function readOnce(d: IDBDatabase, store: StoreName): Promise<Row[]> {
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result as Row[]);
    req.onerror = () => reject(req.error);
  });
}

export async function initDB(): Promise<void> {
  try {
    adopt(await openDB());
    persistent = true;
    storageMode = 'indexeddb';
    // Chargement générique : chaque store de STORES alimente la liste de même nom (v1.2.0 : nutritionPlans, nutritionMeals compris).
    const names = Object.keys(STORES) as StoreName[];
    const all = await Promise.all(names.map(readAll));
    let kv: Row[] = [];
    names.forEach((name, i) => { if (name === 'kv') kv = all[i]; else (state as any)[name] = all[i]; });
    const s = kv.find((r) => r.key === 'settings');
    if (s) state.settings = { ...state.settings, ...s.value, rules: { ...DEFAULT_RULES, ...(s.value?.rules || {}) } };
  } catch (e: any) {
    db = null; persistent = false;
    storageMode = 'memory';
    storageError = e?.message || String(e);
  }
  emit();
}

/* ------------------------------ Écritures ------------------------------ */

type ArrayStore = Exclude<StoreName, 'kv'>;
const keyOf = (store: StoreName) => STORES[store];

type TxOp = { store: StoreName; put?: Row[]; del?: string[]; clear?: boolean };
function txWrite(ops: TxOp[]): Promise<void> {
  return withRetry((d) => txOnce(d, ops), undefined);
}
function txOnce(d: IDBDatabase, ops: TxOp[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const names = Array.from(new Set(ops.map((o) => o.store)));
    const tx = d.transaction(names, 'readwrite');
    try {
      for (const op of ops) {
        const os = tx.objectStore(op.store);
        if (op.clear) os.clear();
        op.del?.forEach((k) => os.delete(k));
        op.put?.forEach((r) => os.put(r));
      }
    } catch (e) {
      // Enregistrement refusé (ex. identifiant invalide) : sans annulation explicite, les clear() déjà demandés seraient validés.
      try { tx.abort(); } catch { /* déjà terminée */ }
      reject(e); return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || null);
  });
}

function applyToState(store: ArrayStore, put: Row[] = [], del: string[] = [], clear = false) {
  const k = keyOf(store);
  let arr = (state as any)[store] as Row[];
  if (clear) arr = [];
  if (del.length) arr = arr.filter((r) => !del.includes(r[k]));
  for (const r of put) {
    const i = arr.findIndex((x) => x[k] === r[k]);
    const copy = structuredCloneSafe(r);
    if (i >= 0) arr[i] = copy; else arr.push(copy);
  }
  (state as any)[store] = arr.slice();
}

function structuredCloneSafe<T>(v: T): T {
  try { return structuredClone(v); } catch { return JSON.parse(JSON.stringify(v)); }
}

export interface WriteOp { store: ArrayStore; put?: Row[]; del?: string[]; clear?: boolean }

/** Écriture atomique multi-stores. */
export async function write(ops: WriteOp[]): Promise<void> {
  await txWrite(ops.map((o) => ({ ...o, put: o.put?.map(structuredCloneSafe) })));
  for (const o of ops) applyToState(o.store, o.put, o.del, o.clear);
  emit();
}

export const put = (store: ArrayStore, ...rows: Row[]) => write([{ store, put: rows }]);
export const del = (store: ArrayStore, ...keys: string[]) => write([{ store, del: keys }]);

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  // L'état n'est modifié qu'une fois l'écriture confirmée (comme write()).
  const next = { ...state.settings, ...patch };
  await txWrite([{ store: 'kv', put: [{ key: 'settings', value: structuredCloneSafe(next) }] }]);
  state.settings = next;
  emit();
}

/** Remplace l'intégralité des données (restauration / suppression). */
export async function replaceAll(next: Omit<DataState, 'settings'> & { settings?: Settings }): Promise<void> {
  const ops: { store: StoreName; put?: Row[]; clear?: boolean }[] = [];
  for (const s of Object.keys(STORES) as StoreName[]) {
    if (s === 'kv') continue;
    ops.push({ store: s, clear: true, put: ((next as any)[s] || []).map(structuredCloneSafe) });
  }
  const settings: Settings = { rules: { ...DEFAULT_RULES }, ...(next.settings || {}) };
  ops.push({ store: 'kv', clear: true, put: [{ key: 'settings', value: settings }] });
  await txWrite(ops);
  for (const s of Object.keys(STORES) as StoreName[]) {
    if (s === 'kv') continue;
    (state as any)[s] = ((next as any)[s] || []).map(structuredCloneSafe);
  }
  state.settings = settings;
  emit();
}

/* ------------------------------ Stockage ------------------------------ */

export async function requestPersistence(): Promise<boolean | undefined> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* ignore */ }
  return undefined;
}

export async function storageInfo(): Promise<{ persisted?: boolean; usage?: number; quota?: number }> {
  const out: { persisted?: boolean; usage?: number; quota?: number } = {};
  try {
    if (navigator.storage?.persisted) out.persisted = await navigator.storage.persisted();
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      out.usage = e.usage; out.quota = e.quota;
    }
  } catch { /* ignore */ }
  return out;
}
