/**
 * « J'ai faim » (V1.2.5) — pastille d'accès (Aujourd'hui et Nutrition › Journal) et feuille de suggestions.
 * Aucun questionnaire, aucune valeur nutritionnelle dans la sélection, rien d'enregistré avant une confirmation explicite.
 * Repas prévu → sa fiche habituelle (confirmation du menu) ; entrée de ma bibliothèque → ajout rapide habituel (portion, instantané).
 */
import { useState } from 'react';
import { Icon, Sheet, useData } from '../ui/kit';
import { go } from '../nav';
import { todayISO } from '../logic/dates';
import { categoryLabel } from '../logic/nutrition';
import { Moment, Suggestion, defaultCategory, hungryNow } from '../logic/hungry';
import { RecipeTile } from './NutritionFamily';

const FIRST = 3, MORE = 6;
const MOMENT_TEXT: Record<Moment, string> = { breakfast: 'des déjeuners', snack: 'des collations', lunch: 'des dîners', dinner: 'des soupers' };

export function HungryPill({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className="hungry-pill" data-hungry-open onClick={onOpen}><Icon name="apple" size={16} /> J’ai faim</button>;
}

/** Repères courts : menu du jour, temps connus (jamais inventés), favori. Les valeurs nutritionnelles restent dans la fiche. */
function Meta({ s }: { s: Suggestion }) {
  const favorite = s.kind === 'library' && s.entry.favorite;
  return (
    <>
      {s.kind === 'planned' && <span>Prévu · {categoryLabel(s.meal.category)}{s.meal.time ? ` ${s.meal.time}` : ''}</span>}
      {s.kind === 'planned' && s.meal.leftoverFrom && <span>restants</span>}
      {typeof s.prepMin === 'number' && <span data-hungry-prep={s.prepMin}>préparation {s.prepMin} min</span>}
      {typeof s.cookMin === 'number' && s.cookMin > 0 && <span>cuisson {s.cookMin} min</span>}
      {favorite && <span>favori</span>}
    </>
  );
}

export function HungrySheet({ shown = FIRST, onShow, onPick, onOther, onClose }: { shown?: number; onShow: (n: number) => void; onPick: (s: Suggestion) => void; onOther: () => void; onClose: () => void }) {
  const data = useData();
  const [now] = useState(() => new Date());
  const { moment, next, list } = hungryNow(now);
  const hasLibrary = data.foodLibrary.some((e) => !e.archived);
  return (
    <Sheet title="J’ai faim" onClose={onClose}>
      <div data-hungry-sheet={list.length} data-hungry-moment={moment || 'any'}>
        {list.length > 0 && <p className="small muted">{moment ? `À cette heure-ci, ${MOMENT_TEXT[moment]} d’abord. ` : 'Repas ou collation, selon votre envie. '}Tout le reste demeure possible.</p>}
        {next && <p className="xs muted mt8" data-hungry-next={next.id}>Prochain repas prévu : <b style={{ color: 'var(--ink-2)' }}>{categoryLabel(next.category)}{next.time ? ` ${next.time}` : ''} · {next.name}</b></p>}
        {list.length > 0 ? (
          <div className="recipe-grid mt12" data-hungry-list>
            {list.slice(0, shown).map((s) => <RecipeTile key={s.key} data-hungry-item={s.key} data-hungry-kind={s.kind} name={s.name} meta={<Meta s={s} />} onClick={() => onPick(s)} />)}
          </div>
        ) : (
          <div className="mt12" data-hungry-empty>
            <p className="small">Rien à proposer pour l’instant : les suggestions viennent de votre menu du jour et des repas, recettes et favoris de votre bibliothèque.</p>
            <button className="btn block mt12" data-hungry-other onClick={onOther}><Icon name="plus" /> Noter ce que je mange</button>
          </div>
        )}
        <div className="stack mt12">
          {list.length > shown && <button className="btn sm block" data-hungry-more onClick={() => onShow(shown + MORE)}>Voir d’autres suggestions</button>}
          <button className="btn sm block ghost" data-hungry-library onClick={() => { onClose(); go(hasLibrary ? { name: 'nutritionLibrary', pick: { date: todayISO(), category: defaultCategory(now), preferPlanned: true } } : { name: 'nutritionLibrary' }); }}><Icon name="book" /> {hasLibrary ? 'Chercher dans ma bibliothèque' : 'Ouvrir ma bibliothèque'}</button>
        </div>
        {list.length > 0 && <p className="xs muted mt12">Des idées seulement : l’app ne sait pas ce que vous avez à la maison, et rien n’est noté avant votre confirmation.</p>}
      </div>
    </Sheet>
  );
}
