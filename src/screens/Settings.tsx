import { useEffect, useState } from 'react';
import { Banner, FilePick, Icon, NumField, TopBar, confirmDialog, toast, useData } from '../ui/kit';
import { back, resetTo } from '../nav';
import { requestPersistence, saveSettings, storageError, storageInfo, storageMode } from '../db';
import { buildBackup, checkBackup, restoreBackup, wipeAll, BackupCheck } from '../logic/backup';
import { downloadText } from '../logic/export';
import { deleteDemoData, hasDemoData } from '../logic/program';
import { loadDemo } from '../demo';
import { todayISO } from '../logic/dates';
import { fmtBytes, photoStats } from '../logic/photos';
import { DEFAULT_RULES, RecoveryRules } from '../types';
import { HydrationSettings, SupplementsSettings } from './DailyIntake';

declare const __APP_VERSION__: string;

export function SettingsScreen({ section }: { section?: 'hydration' | 'supplements' }) {
  const data = useData();
  const [info, setInfo] = useState<{ persisted?: boolean; usage?: number; quota?: number }>({});
  const [restore, setRestore] = useState<BackupCheck | null>(null);
  const [restoreErr, setRestoreErr] = useState<string | null>(null);
  const [rules, setRules] = useState<RecoveryRules>(data.settings.rules);
  useEffect(() => { void storageInfo().then(setInfo); }, []);
  useEffect(() => { if (section) requestAnimationFrame(() => document.querySelector(`[data-settings-title="${section}"]`)?.scrollIntoView({ block: 'start' })); }, [section]);
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone);
  const lastBackup = data.settings.lastBackupAt;
  const daysSince = lastBackup ? Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86400000) : null;

  const R: { k: keyof RecoveryRules; l: string; u?: string }[] = [
    { k: 'redPain', l: 'Douleur → ROUGE à partir de', u: '/10' }, { k: 'yellowPain', l: 'Douleur → JAUNE à partir de', u: '/10' },
    { k: 'painTrendSessions', l: 'Aggravation : relevés consécutifs en hausse' }, { k: 'rpeGap', l: 'Écart RPE réel − prévu (jaune)', u: 'pts' },
    { k: 'lowEnergy', l: 'Énergie moyenne basse ≤', u: '/5' }, { k: 'lowSleep', l: 'Sommeil moyen bas ≤', u: '/5' },
    { k: 'highStress', l: 'Stress moyen élevé ≥', u: '/5' }, { k: 'lowMuscleRecovery', l: 'Récup. musculaire basse ≤', u: '/5' },
    { k: 'hrvDropPct', l: 'Baisse HRV vs référence ≥', u: '%' }, { k: 'rhrRise', l: 'Hausse FC repos vs référence ≥', u: 'bpm' },
  ];

  return (
    <div className="screen full">
      <TopBar title="Données & réglages" onBack={back} />

      <div className="section-title"><h3>Stockage</h3></div>
      <div className="card">
        {storageMode === 'indexeddb'
          ? <Banner kind="ok">Données enregistrées localement sur cet appareil (IndexedDB).</Banner>
          : <Banner kind="err">Stockage persistant indisponible ({storageError}). Les données sont seulement en mémoire.</Banner>}
        <div className="small mt12">
          <p>Stockage protégé contre le nettoyage automatique : <b>{info.persisted === true ? 'oui' : info.persisted === false ? 'non' : 'inconnu'}</b>{info.usage !== undefined && <> · utilisé : {(info.usage / 1024 / 1024).toFixed(2)} Mo</>}</p>
          <p className="mt8">Application installée sur l’écran d’accueil : <b>{standalone ? 'oui' : 'non'}</b></p>
        </div>
        {info.persisted !== true && <button className="btn sm mt12" onClick={async () => { const r = await requestPersistence(); setInfo(await storageInfo()); toast(r ? 'Stockage persistant accordé' : 'Le navigateur n’a pas accordé la persistance'); }}>Demander un stockage persistant</button>}
        <details className="mt12">
          <summary className="small bold" style={{ color: 'var(--sage-d)' }}>Limites du stockage local — à lire ›</summary>
          <ul className="small mt8" style={{ paddingLeft: 18 }}>
            <li>Les données ne sont <b>que sur cet appareil</b>, dans ce navigateur. Aucune synchronisation infonuagique dans cette version.</li>
            <li>Sur iPhone, Safari peut effacer les données d’un site non installé après environ 7 jours sans visite. <b>Installez l’application sur l’écran d’accueil</b> (Partager → Sur l’écran d’accueil) : les apps installées ne sont pas soumises à cette règle.</li>
            <li>Effacer l’historique/les données de Safari, désinstaller l’app ou changer de téléphone supprime les données.</li>
            <li>L’app installée et Safari ont des stockages <b>séparés</b>.</li>
            <li>Seule protection fiable : <b>une sauvegarde JSON régulière</b> (ex. chaque dimanche après le bilan), rangée dans Fichiers/iCloud Drive.</li>
          </ul>
        </details>
      </div>

      <div className="section-title mt24"><h3>Sauvegarde & restauration</h3></div>
      <div className="card">
        <p className="small">{lastBackup ? `Dernière sauvegarde : ${new Date(lastBackup).toLocaleString('fr-CA')}` : 'Aucune sauvegarde effectuée.'}</p>
        {(daysSince === null || daysSince > 7) && <div className="mt8"><Banner kind="warn">Pensez à sauvegarder vos données régulièrement.</Banner></div>}
        <button className="btn primary block mt12" onClick={async () => { downloadText(`hybrid2027-sauvegarde-${todayISO()}.json`, JSON.stringify(buildBackup(), null, 2), 'application/json'); await saveSettings({ lastBackupAt: new Date().toISOString() }); toast('Sauvegarde téléchargée'); }}><Icon name="download" /> Sauvegarde complète (JSON)</button>
        {data.foodPhotos.length > 0 && (
          <>
            <p className="xs muted mt8" data-backup-photos>Inclut {photoStats().count} photo(s) de repas ({fmtBytes(photoStats().bytes)}).</p>
            <button className="btn sm block mt8" data-backup-nophotos onClick={async () => { downloadText(`hybrid2027-sauvegarde-sans-photos-${todayISO()}.json`, JSON.stringify(buildBackup({ photos: false }), null, 2), 'application/json'); await saveSettings({ lastBackupAt: new Date().toISOString() }); toast('Sauvegarde sans photos téléchargée'); }}><Icon name="download" /> Sauvegarde sans photos (plus légère)</button>
          </>
        )}
        <div className="mt8"><FilePick accept=".json,application/json" label="Restaurer une sauvegarde" onStart={() => { setRestore(null); setRestoreErr(null); }} onText={(t) => { try { setRestore(checkBackup(JSON.parse(t))); } catch { setRestore({ ok: false, error: 'Fichier JSON illisible.' }); } }} /></div>
        {restore && (
          <div className="mt12">
            {!restore.ok ? <Banner kind="err">{restore.error}</Banner> : (
              <>
                <Banner kind="info">Sauvegarde du {restore.exportedAt ? new Date(restore.exportedAt).toLocaleString('fr-CA') : '?'} : {restore.counts!.programs} programme(s), {restore.counts!.versions} version(s), {restore.counts!.logs} séance(s), {restore.counts!.recovery} check-in(s), {restore.counts!.bodycomp} mesure(s), {restore.counts!.recoveryLogs} activité(s) de récupération, {restore.counts!.symptomEpisodes} épisode(s), {restore.counts!.careVisits} consultation(s), {restore.counts!.rehabPrescriptions} prescription(s), {restore.counts!.restrictions} restriction(s){restore.counts!.nutritionPlans || restore.counts!.nutritionLogs ? `, ${restore.counts!.nutritionPlans} menu(s), ${restore.counts!.nutritionLogs} repas notés, ${restore.counts!.foodPhotos} photo(s)` : ''}{restore.counts!.hydrationLogs || restore.counts!.supplements ? `, ${restore.counts!.hydrationLogs} ajout(s) d’eau, ${restore.counts!.supplements} supplément(s), ${restore.counts!.supplementLogs} prise(s)` : ''}{restore.counts!.mealPreps ? `, ${restore.counts!.mealPreps} préparation(s) culinaire(s)` : ''}.</Banner>
                {!!restore.warnings?.length && <div className="mt8" data-restore-warnings><Banner kind="warn">Contrôle d’intégrité :<br />{restore.warnings.map((w) => <span key={w}>• {w}<br /></span>)}</Banner></div>}
                <button className="btn danger block mt8" onClick={async () => {
                  if (!(await confirmDialog('Remplacer toutes les données ?', 'Les données actuelles de cet appareil seront remplacées par la sauvegarde. Conseil : téléchargez d’abord une sauvegarde de l’état actuel.', { ok: 'Restaurer', danger: true }))) return;
                  try { await restoreBackup(restore.data!); } catch (e: any) { setRestoreErr(e?.name === 'DataError' ? 'un enregistrement de cette sauvegarde a un identifiant invalide.' : e?.message || 'erreur inconnue'); return; }
                  setRestore(null); setRestoreErr(null); toast('Données restaurées'); resetTo('today');
                }}>Restaurer (remplace les données actuelles)</button>
                {restoreErr && <div className="mt8" role="alert" data-restore-error style={{ overflowWrap: 'anywhere' }}><Banner kind="err"><b>Restauration impossible.</b> Vos données actuelles sont inchangées. Réessayez, ou choisissez une autre sauvegarde.<br /><span className="xs">Détail : {restoreErr}</span></Banner></div>}
              </>
            )}
          </div>
        )}
      </div>

      <div className="section-title mt24 settings-anchor" data-settings-title="hydration"><h3>Hydratation</h3></div>
      <HydrationSettings />

      <div className="section-title mt24 settings-anchor" data-settings-title="supplements"><h3>Suppléments</h3></div>
      <SupplementsSettings />

      <div className="section-title mt24"><h3>Signaux de vigilance (Readiness)</h3></div>
      <div className="card">
        <p className="small muted">Règles indicatives, non validées médicalement. Ajustez-les à votre réalité.</p>
        <div className="grid2 mt8">
          {R.map((r) => <NumField key={r.k} label={r.l} unit={r.u} value={rules[r.k]} onChange={(v) => setRules({ ...rules, [r.k]: v ?? DEFAULT_RULES[r.k] })} />)}
        </div>
        <div className="btn-row mt16">
          <button className="btn sm" onClick={() => setRules({ ...DEFAULT_RULES })}>Valeurs par défaut</button>
          <button className="btn sm primary" onClick={async () => { await saveSettings({ rules }); toast('Règles enregistrées'); }}>Enregistrer</button>
        </div>
      </div>

      <div className="section-title mt24"><h3>Démonstration</h3></div>
      <div className="card">
        {hasDemoData()
          ? <button className="btn danger block" onClick={async () => { if (await confirmDialog('Supprimer les données fictives ?', undefined, { ok: 'Supprimer', danger: true })) { await deleteDemoData(); toast('Démo supprimée'); } }}>Supprimer les données de démonstration</button>
          : <button className="btn block" onClick={async () => { await loadDemo(); toast('Démo chargée'); resetTo('today'); }}>Charger la démo (fictive)</button>}
      </div>

      <div className="section-title mt24"><h3>Confidentialité</h3></div>
      <div className="card small">
        <p>Vos données vous appartiennent et restent sur cet appareil. Aucun serveur, aucune publicité, aucun outil d’analyse ou de suivi tiers. Rien n’est transmis sans une action explicite de votre part (copier, télécharger, partager).</p>
        <button className="btn danger block mt12" onClick={async () => {
          if (!(await confirmDialog('Supprimer toutes les données ?', 'Programmes, séances, suivi, mesures et bilans seront définitivement effacés de cet appareil. Cette action est irréversible.', { ok: 'Tout supprimer', danger: true }))) return;
          if (!(await confirmDialog('Dernière confirmation', 'Avez-vous téléchargé une sauvegarde ?', { ok: 'Oui, tout supprimer', danger: true }))) return;
          await wipeAll(); toast('Toutes les données ont été supprimées'); resetTo('today');
        }}><Icon name="trash" /> Supprimer toutes mes données</button>
      </div>
      <p className="xs muted center mt24">HYBRID 2027 · v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'} · schéma de données 1.0</p>
    </div>
  );
}
