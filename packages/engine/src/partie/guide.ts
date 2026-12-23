/**
 * Guidage des trois premières semaines : une découverte à la fois, désactivable à la création ou à tout moment.
 * Semaine 1 : l'accueil, le courrier, la caisse, l'objectif. Semaine 2 : l'effectif et le match. Semaine 3 : déléguer.
 */
import { enPro } from './grandclub.ts';
import type { Partie } from './types.ts';
import { nonLues } from './courrier.ts';

export interface Guide { debut: string; vus: string[]; masque?: boolean }

export interface EtapeGuide {
  id: string;
  semaine: 1 | 2 | 3;
  titre: string;
  texte: string;
  fait: boolean;
  /** Où aller pour la faire (menu et onglet de l'interface). */
  menu?: 'accueil' | 'effectif' | 'competition' | 'club' | 'president';
  onglet?: string;
}

const jours = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function etapesGuide(p: Partie): EtapeGuide[] {
  const g = p.guide;
  if (!g) return [];
  const vu = (id: string) => g.vus.includes(id);
  const total = p.mode === 'total';
  return [
    { id: 'accueil', semaine: 1, titre: 'Lire l’accueil', texte: 'En haut, ce qu’il faut décider maintenant. Puis la semaine, l’état du club et ce qu’il y a à lire. Le bouton Continuer avance jusqu’au prochain rendez-vous.', fait: vu('accueil') },
    { id: 'courrier', semaine: 1, titre: 'Traiter le courrier', texte: 'Lettres et courriels attendent une réponse : chacune a des conséquences.', fait: vu('courrier') || (p.courrier ? nonLues(p).length === 0 && p.courrier.lettres.length > 0 : false) },
    { id: 'caisse', semaine: 1, titre: 'Comprendre la caisse', texte: enPro(p) ? 'Ce qui rentre (billets, sponsors, droits TV) et ce qui sort, mois par mois.' : 'Ce qui rentre (buvette, cotisations, sponsors) et ce qui sort, mois par mois.', fait: vu('caisse'), menu: 'club', onglet: 'caisse' },
    { id: 'objectif', semaine: 1, titre: 'Fixer l’objectif avec le comité', texte: 'Le comité propose un objectif pour la saison : vous pouvez viser plus haut ou plus prudent.', fait: !!p.comite && !p.comite.negociation },
    { id: 'effectif', semaine: 2, titre: 'Vérifier l’effectif', texte: 'Forme, moral, blessés et joueurs qui travaillent : qui sera là dimanche ?', fait: vu('effectif'), menu: 'effectif', onglet: 'joueurs' },
    { id: 'match', semaine: 2, titre: total ? 'Préparer le match' : 'Le match, c’est l’entraîneur', texte: total ? 'Composition, entraînement des trois soirs et causerie : vous décidez de tout.' : 'En président seul, l’entraîneur compose l’équipe. Vous pouvez reprendre la main dans Président.', fait: vu('match'), menu: 'effectif', onglet: total ? 'compo' : 'joueurs' },
    { id: 'feuille', semaine: 2, titre: 'Lire la feuille de match', texte: 'Après le match : buteurs, notes, cartons, et ce que le résultat change (moral, caisse, public).', fait: p.matchs.length > 0 },
    { id: 'semaine', semaine: 2, titre: 'Choisir ses jours', texte: 'Entre deux matchs, le club vit. Dans « Cette semaine », touchez « Y être » pour vous y rendre. Sinon, Continuer va droit au match.', fait: vu('semaine') },
    { id: 'responsable', semaine: 3, titre: 'Nommer un responsable', texte: enPro(p) ? 'Formation, partenaires, communication… Un bon responsable vous fait gagner du temps.' : 'Buvette, bénévoles, communication… Un bon responsable vous fait gagner du temps.', fait: vu('responsable'), menu: 'club', onglet: 'responsables' },
    { id: 'delegation', semaine: 3, titre: 'Déléguer avec une enveloppe', texte: '« Je décide », « Il propose » ou « Il gère seul », dans un budget pour la saison.', fait: vu('delegation'), menu: 'club', onglet: 'responsables' },
    { id: 'rapport', semaine: 3, titre: 'Lire le rapport du lundi', texte: 'Chaque lundi, vos responsables disent ce qu’ils ont fait, dépensé et demandé.', fait: vu('rapport') || !!p.responsables?.rapport && jours(g.debut, p.date) >= 14 },
  ];
}

/** Étapes à montrer maintenant : celles de la semaine en cours et les précédentes pas encore faites. */
export function guideDuJour(p: Partie): { semaine: number; etapes: EtapeGuide[] } | null {
  const g = p.guide;
  if (!g || g.masque) return null;
  // Quatre semaines suffisent : ensuite le guide se retire de lui-même, même si une étape n'a pas été ouverte.
  if (jours(g.debut, p.date) >= 28) return null;
  const semaine = Math.min(3, Math.floor(jours(g.debut, p.date) / 7) + 1);
  const etapes = etapesGuide(p).filter((e) => e.semaine <= semaine && (!e.fait || e.semaine === semaine));
  if (!etapes.some((e) => !e.fait) && semaine === 3) return null;
  return { semaine, etapes };
}

export function guideVu(p: Partie, id: string): void {
  if (p.guide && !p.guide.vus.includes(id)) p.guide.vus.push(id);
}

export function masquerGuide(p: Partie, masque = true): void {
  if (p.guide) p.guide.masque = masque;
  else if (!masque) p.guide = { debut: p.date, vus: [] };
}
