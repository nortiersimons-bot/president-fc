/**
 * Le président au stade le jour d'un match à domicile : deux petites décisions avant le coup d'envoi (pluie,
 * buvette, tribune, invité, entrée des enfants), puis, après le match, l'arbitre à recevoir. Sans réponse, ce qui
 * se fait d'habitude se fait.
 */
import { seriesTable } from '../pyramid/season.ts';
import { bouger } from './acquis.ts';
import { arbitreDuJour, noterArbitre } from './arbitres.ts';
import { Rng } from '../rng.ts';
import { enMilliers, enPro, somme } from './grandclub.ts';
import { addDays } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { assurerVie, demarcherSponsor, ECHELLE, emplacementsLibres, mouvement, niveau, peutPayer } from './vie.ts';
import { meteoDu } from './coupes.ts';
import { assurerStade } from './stade.ts';
import { assurerBuvette, commander, PRODUITS, type Produit } from './buvette.ts';
import { previsionBuvette, responsableDe, type Pole } from './responsables.ts';
import { noterSujet, semaineChargee } from './rythme.ts';
import { assurerCarriere } from './carriere.ts';
import { estDerby } from './rivalites.ts';
import { assurerSupporters } from './supporters.ts';
import { souvenir } from './village.ts';
import { effetGeste } from './gestes.ts';
import { entourageMatch } from './entourage.ts';

export type CleDecision = 'pluie' | 'rupture' | 'tribune' | 'invite' | 'enfants' | 'arbitre' | 'grand' | 'vin' | 'programme' | 'diffusion' | 'saison';
export type Invite = 'echevin' | 'commercant' | 'ancien' | 'voisin';
export interface DecisionMatch { cle: CleDecision; titre: string; texte: string; choix: string[]; apres?: boolean; invite?: Invite }

/** Questions de routine : le président répond une fois pour la saison, ou le responsable du pôle s'en occupe. */
export type Routine = 'pluie' | 'rupture' | 'vin' | 'saison' | 'programme' | 'enfants' | 'diffusion';
export const ROUTINES: Record<Routine, { nom: string; pole?: Pole; choix: string[] }> = {
  pluie: { nom: 'Terrain gorgé d’eau', pole: 'materiel', choix: ['Bâcher et sabler', 'Jouer tel quel'] },
  rupture: { nom: 'Buvette bientôt à court', pole: 'buvette', choix: ['Courir chez le grossiste', 'Faire avec'] },
  vin: { nom: 'Grand froid', pole: 'buvette', choix: ['Vin chaud et soupe', 'Carte habituelle'] },
  saison: { nom: 'Bières de saison', pole: 'buvette', choix: ['En commander', 'Carte habituelle'] },
  programme: { nom: 'Programme de match', pole: 'communication', choix: ['Imprimer', 'Pas de programme'] },
  enfants: { nom: 'Entrée des enfants', choix: ['Gratuite', 'Tarif normal'] },
  diffusion: { nom: 'Match en ligne', pole: 'communication', choix: ['Gratuit', 'Payant (2 €)', 'Pas de diffusion'] },
};
export const estRoutine = (c: string): c is Routine => c in ROUTINES;

/** Index du choix, ou « responsable » quand le pôle décide au cas par cas. */
export interface Consignes { annee: number; choix: Partial<Record<Routine, number | 'responsable'>> }

export interface JourMatch {
  date: string; adversaire: string;
  decisions: DecisionMatch[];
  /** Choix faits (index), par décision. */
  faits: Partial<Record<CleDecision, number>>;
  /** Effets pour le match : affluence, part payante, risque d'incident. */
  affluence: number; payants: number; securite: number;
  /** Ce qui s'est réglé tout seul, selon les consignes ou par un responsable. */
  auto?: { nom: string; texte: string; par: string }[];
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const echelle = (p: Partie) => Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45));
const ar = (x: number) => Math.round(x / 10) * 10;

export function consignes(p: Partie): Consignes {
  if (p.consignes?.annee !== p.pyramid.year) p.consignes = { annee: p.pyramid.year, choix: {} };
  return p.consignes!;
}

/** Donner (ou retirer) une consigne pour toute la saison. */
export function donnerConsigne(p: Partie, r: Routine, c: number | 'responsable' | null): void {
  const k = consignes(p);
  if (c === null) delete k.choix[r]; else k.choix[r] = c;
}

/** Le responsable du pôle, s'il existe et s'il gère seul. */
function gereSeul(p: Partie, r: Routine): string | null {
  const pole = ROUTINES[r].pole;
  const m = pole ? responsableDe(p, pole) : undefined;
  return m && p.responsables?.poles[pole!]?.delegation === 'seul' ? m.nom : null;
}

/** Le choix d'un responsable : raisonnable, selon le temps qu'il fait et ce que le club peut payer. */
function avisResponsable(p: Partie, r: Routine): number {
  const m = meteoDu(p, p.date);
  if (r === 'vin') return m.temperature <= 5 ? 0 : 1;
  if (r === 'saison') return m.type === 'pluie' || !peutPayer(p, ar(60 * echelle(p))) ? 1 : 0;
  if (r === 'programme') return estDerby(p, p.jourMatch?.adversaire ?? '') ? 0 : 1;
  if (r === 'diffusion') return 0;
  return 0;
}

/** Ce qui fait d'un match une affiche : le classement et le calendrier le disent, pas le hasard. */
export function affiche(p: Partie, awayId: string): { titre: string; mot: string } | null {
  const nom = p.pyramid.clubs[awayId]?.short ?? 'L’adversaire';
  if (!p.pyramid.series[p.seriesId]?.clubIds.includes(awayId)) return null;
  const table = seriesTable(p.pyramid, p.seriesId), rang = (id: string) => table.findIndex((r) => r.clubId === id) + 1;
  const nous = rang(p.clubId), eux = rang(awayId), joues = table[nous - 1]?.played ?? 0;
  if (joues >= 6 && nous <= 4 && eux <= 4) return { titre: 'Choc au sommet', mot: `${nous === 1 ? 'Premier' : `${nous}e`} contre ${eux === 1 ? 'premier' : `${eux}e`} : tout le monde en parle depuis lundi.` };
  if (joues >= 6 && eux === 1) return { titre: 'Le premier arrive', mot: `${nom} n’a peur de personne. C’est le moment de montrer que vous non plus.` };
  const reste = (p.pyramid.rounds[p.seriesId] ?? []).flatMap((r) => r.matches).filter((m) => m[2] < 0 && m[0] === p.clubId).length;
  if (joues >= 6 && reste === 1) return { titre: 'Dernier match à la maison', mot: 'Après, le terrain se repose jusqu’en août. On se quitte comment ?' };
  return null;
}

/** Préparé quand le jour d'un match à domicile arrive. */
/** Un jour de match en football professionnel : ni pluie à bâcher ni fûts à commander, d'autres soucis. */
function sujetsPro(p: Partie, awayId: string, rng: Rng): DecisionMatch[] {
  const out: DecisionMatch[] = [];
  const derby = estDerby(p, awayId);
  if (derby) out.push({ cle: 'tribune', titre: 'Derby : match à haut risque', texte: 'La police annonce deux mille supporters adverses et propose un dispositif renforcé.', choix: [`Doubler les stewards (${somme(enMilliers(p, 45))})`, 'Garder le dispositif habituel'] });
  if (rng.chance(0.2)) {
    const invite = rng.pick(['echevin', 'commercant', 'ancien', 'voisin'] as const);
    out.push({
      cle: 'invite', invite, titre: 'Un invité dans votre loge', choix: ['Passer le match avec lui', 'Le confier à l’équipe d’accueil'],
      texte: {
        echevin: 'L’échevin des sports vient voir le match. Il a glissé qu’il aimerait parler des abords du stade.',
        commercant: 'Le patron d’un grand groupe visite le stade pour la première fois. Il cherche une équipe à soutenir.',
        ancien: 'Le buteur des grandes années revient au stade. Il n’y avait plus mis les pieds depuis son départ.',
        voisin: `Le président de ${p.pyramid.clubs[awayId]?.short ?? 'l’adversaire'} est dans le salon d’honneur. Il voudrait parler d’un de vos joueurs.`,
      }[invite],
    });
  }
  const grand = derby ? { titre: '', mot: '' } : affiche(p, awayId);
  if (grand) out.push({ cle: 'grand', titre: derby ? 'Derby : faire trembler le stade' : grand.titre, texte: `${grand.mot} Les supporters préparent un tifo sur toute la tribune et demandent un coup de main. On peut aussi offrir les dernières places aux jeunes.`.trim(), choix: [`Financer le tifo et la marche des supporters (${somme(enMilliers(p, 30))})`, 'Offrir les dernières places aux moins de 25 ans', 'Rien de spécial'] });
  return out;
}

export function preparerJourMatch(p: Partie, homeId: string, awayId: string): void {
  if (homeId !== p.clubId || p.jourMatch?.date === p.date) return;
  const rng = Rng.fromSeed(`jour-match:${p.seed}:${p.date}`);
  const possibles: DecisionMatch[] = [];
  const l = niveau(p);
  const meteo = meteoDu(p, p.date);
  const terrain = assurerStade(p).installations.terrain;
  if (l <= 2) possibles.push(...sujetsPro(p, awayId, rng));
  else {
    if ((meteo.type === 'pluie' || meteo.type === 'neige') && terrain.niveau < 2) possibles.push({ cle: 'pluie', titre: 'Le terrain est gorgé d’eau', texte: 'Il a plu toute la nuit. Le terrain souffrira si on joue tel quel.', choix: ['Rappeler les bénévoles pour bâcher et sabler', 'Jouer tel quel'] });
    const b = p.buvette;
    if (b && l >= 2) {
      const prev = previsionBuvette(p, 1);
      const manque = (Object.keys(PRODUITS) as Produit[]).filter((x) => b.stock[x] < prev.besoin[x] * 0.7);
      if (manque.length) possibles.push({ cle: 'rupture', titre: 'La buvette va manquer', texte: `Avec le monde attendu, il manquera ${manque.map((x) => PRODUITS[x].nom.toLowerCase()).join(', ')}.`, choix: ['Courir chez le grossiste (plus cher)', 'Tant pis, on fera avec'] });
    }
    if (estDerby(p, awayId)) possibles.push({ cle: 'tribune', titre: 'Derby : les visiteurs arrivent nombreux', texte: 'Les supporters adverses sont annoncés en nombre. L’ambiance peut chauffer.', choix: [`Renforcer l’accueil et la sécurité (${ar(80 * echelle(p))} €)`, 'Faire confiance'] });
    if (rng.chance(0.18)) {
      const invite = rng.pick(['echevin', 'commercant', 'ancien', 'voisin'] as const);
      possibles.push({
        cle: 'invite', invite, titre: 'Un invité en tribune', choix: ['L’accueillir vous-même', 'Le laisser au bar'],
        texte: { echevin: 'L’échevin des sports vient voir le match. Il a glissé qu’il aimerait parler du terrain.', commercant: 'Un commerçant intéressé par un panneau vient au match, avec ses deux enfants.', ancien: 'Le buteur de la grande époque revient au stade pour la première fois depuis des années.', voisin: `Le président de ${p.pyramid.clubs[awayId]?.short ?? 'l’adversaire'} est venu avec son équipe. Il cherche votre place au bord du terrain.` }[invite],
      });
    }
    if (l >= 3 && rng.chance(0.18)) possibles.push({ cle: 'enfants', titre: 'Entrée gratuite pour les enfants ?', texte: rng.pick(['Les parents de l’école des jeunes demandent l’entrée gratuite pour les enfants.', 'L’institutrice du village a parlé du match en classe. Vingt enfants veulent venir.', 'Les petits ont fabriqué des drapeaux au club. Ils aimeraient les agiter en tribune.', 'Un grand-père demande si ses quatre petits-enfants doivent vraiment payer.']), choix: ['Oui, entrée gratuite pour les enfants', 'Non, tarif normal'] });
    const mois = Number(p.date.slice(5, 7));
    const grand = estDerby(p, awayId) ? { titre: 'Derby', mot: '' } : affiche(p, awayId);
    if (grand) possibles.push({ cle: 'grand', titre: `${grand.titre} : faire de ce match une fête`, texte: `${grand.mot} Les supporters proposent un tifo et un cortège jusqu’au stade. On peut aussi ouvrir les portes gratuitement pour remplir les tribunes.`.trim(), choix: [`Tifo et cortège avec les supporters (${ar(120 * echelle(p))} €)`, 'Entrée gratuite pour tous', 'Rien de spécial'] });
    if (l >= 3 && (mois >= 11 || mois <= 2) && p.buvette) possibles.push({ cle: 'vin', titre: 'Il fait froid en tribune', texte: `${meteo.temperature} °C annoncés. La buvette propose du vin chaud et de la soupe à l’oignon : il faut avancer les courses et trouver des bras pour servir.`, choix: [`Vin chaud et soupe (${ar(40 * echelle(p))} €)`, 'Carte habituelle'] });
    const md = p.date.slice(5);
    if (l >= 3 && p.buvette && md >= '12-01' && md <= '12-31') possibles.push({ cle: 'saison', titre: 'Bière de Noël', texte: 'Le dépositaire propose des bières de Noël pour les fêtes : plus chères à l’achat, très demandées.', choix: [`En commander (${ar(60 * echelle(p))} €)`, 'Pas cette année'] });
    if (l >= 3 && p.buvette && md >= '03-15' && md <= '05-15' && rng.chance(0.5)) possibles.push({ cle: 'saison', titre: 'Bières de printemps', texte: 'Le brasseur propose ses bières de saison et un fût de blanche pour la terrasse. S’il pleut, elles resteront au frigo.', choix: [`En commander (${ar(50 * echelle(p))} €)`, 'Carte habituelle'] });
    if (l >= 3 && rng.chance(0.35)) possibles.push({ cle: 'programme', titre: 'Un programme de match ?', texte: 'Le secrétaire propose d’imprimer un livret pour le match : compositions, mot du président, publicités des commerçants. Il faut encore les vendre, ces publicités.', choix: [`Imprimer le programme (${ar(40 * echelle(p))} €)`, 'Pas de programme'] });
    if (p.stade?.equipements?.camera) possibles.push({ cle: 'diffusion', titre: 'Diffuser le match en ligne ?', texte: 'La caméra du club peut filmer le match en direct sur internet.', choix: ['Diffusion gratuite', 'Diffusion payante (2 € le match)', 'Pas de diffusion'] });
  }
  const j: JourMatch = { date: p.date, adversaire: awayId, decisions: [], faits: {}, affluence: 1, payants: 1, securite: 1 };
  p.jourMatch = j;
  // Derby préparé d'avance (courrier) ou joué à midi sans visiteurs : l'accueil est déjà réglé.
  const q = p.quotidien;
  if (q && estDerby(p, awayId) && (q.midi || q.derbyPrevu !== undefined)) {
    j.securite = q.midi ? 0.4 : q.derbyPrevu!;
    delete q.derbyPrevu;
    const k = possibles.findIndex((d) => d.cle === 'tribune');
    if (k >= 0) possibles.splice(k, 1);
  }
  entourageMatch(p, j);
  // La routine d'abord : une consigne ou un responsable qui gère seul, et le président n'est pas dérangé.
  const aPoser: DecisionMatch[] = [];
  for (const d of possibles) {
    if (!estRoutine(d.cle)) { aPoser.push(d); continue; }
    const c = consignes(p).choix[d.cle];
    const qui = gereSeul(p, d.cle);
    if (c === undefined && !qui) { aPoser.push(d); continue; }
    const i = typeof c === 'number' ? Math.min(c, d.choix.length - 1) : avisResponsable(p, d.cle);
    j.decisions.push(d);
    const texte = deciderJourMatch(p, d.cle, i);
    if (j.faits[d.cle] === undefined) { deciderJourMatch(p, d.cle, d.choix.length - 1); continue; } // la caisse ne suit pas : on fait sans
    if (i !== d.choix.length - 1) (j.auto ??= []).push({ nom: ROUTINES[d.cle].nom, texte, par: typeof c === 'number' ? 'votre consigne' : qui ?? 'le responsable' });
  }
  // Un seul sujet avant un match ordinaire, deux pour un derby.
  const ordre = (d: DecisionMatch) => (d.cle === 'tribune' || d.cle === 'grand' ? 0 : 1);
  const repos = (d: DecisionMatch) => (d.cle === 'grand' ? (estDerby(p, awayId) ? 0 : 45) : ['enfants', 'invite', 'programme'].includes(d.cle) ? 28 : 0);
  const poses = p.sujetsMatch ?? {}, neufs = aPoser.filter((d) => !poses[d.cle] || addDays(poses[d.cle]!, repos(d)) <= p.date);
  const retenus = rng.shuffle(neufs).sort((x, y) => ordre(x) - ordre(y)).slice(0, estDerby(p, awayId) || neufs.some((d) => d.cle === 'grand') ? 2 : semaineChargee(p) ? 0 : 1);
  if (retenus.length) { noterSujet(p); p.sujetsMatch = { ...poses, ...Object.fromEntries(retenus.map((d) => [d.cle, p.date])) }; }
  j.decisions.push(...retenus);
}

/** Les décisions encore ouvertes (avant le match le jour même, après le match pendant trois jours). */
export function decisionsJourMatch(p: Partie): DecisionMatch[] {
  const j = p.jourMatch;
  if (!j) return [];
  const joue = p.matchs.some((m) => m.date === j.date);
  return j.decisions.filter((d) => j.faits[d.cle] === undefined && (d.apres ? joue && addDays(j.date, 3) >= p.date : !joue && p.date === j.date));
}

/** Celui qu'on n'est pas allé saluer s'en souvient, un peu. */
function ignorerInvite(p: Partie, qui: Invite): void { if (qui === 'ancien') bouger(p, 'supporters', -1); else bouger(p, 'reputation', -0.4); }

function invitePro(p: Partie, qui: Invite, oui: boolean): string {
  if (!oui) {
    if (qui === 'echevin') { souvenir(p, 'echevin', 'Le président ne l’a pas salué au match', -2); return 'L’échevin a eu sa photo et son verre. Pas votre poignée de main.'; }
    ignorerInvite(p, qui);
    return qui === 'ancien' ? 'Il signe des autographes au salon et repart avant la fin.' : qui === 'voisin' ? 'Il a laissé sa carte. Son directeur sportif rappellera le vôtre.' : 'Visite guidée, coupe de champagne, carte de visite : il a trouvé l’accueil impeccable et un peu froid.';
  }
  if (qui === 'echevin') { souvenir(p, 'echevin', 'Le président l’a reçu dans sa loge', effetGeste(p, 'accueil:echevin', 4)); return 'Entre deux occasions, vous parlez parking, trams et nuisances. Il repart avec le dossier sous le bras.'; }
  if (qui === 'ancien') { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 4); return 'Vous le faites entrer sur la pelouse à la mi-temps : tout le stade se lève et chante son nom.'; }
  if (qui === 'voisin') { const k = assurerCarriere(p); k.reputation = clamp(k.reputation + 1); return 'Il voulait votre meilleur joueur, il repart avec un café. Entre présidents, on se respecte.'; }
  const libre = emplacementsLibres(p)[0];
  if (libre && !assurerVie(p).offre && Rng.fromSeed(`invite:${p.seed}:${p.date}`).chance(0.5)) { const r = demarcherSponsor(p, libre); if (r.ok) return `Il est conquis. ${r.texte}`; }
  bouger(p, 'reputation', 0.5); return 'Il a posé de bonnes questions. Votre directeur commercial le rappellera lundi.';
}

/** Pas assez en caisse : la question reste ouverte, un autre choix est possible. */
function tropCher(j: JourMatch, cle: CleDecision): string {
  delete j.faits[cle];
  return 'La caisse ne le permet pas.';
}

export function deciderJourMatch(p: Partie, cle: CleDecision, index: number): string {
  const j = p.jourMatch;
  if (!j || j.faits[cle] !== undefined) return '';
  j.faits[cle] = index;
  const v = assurerVie(p);
  const oui = index === 0;
  switch (cle) {
    case 'pluie': {
      const t = assurerStade(p).installations.terrain;
      if (oui) { for (const b of v.benevoles) b.motivation = clamp(b.motivation - 3); t.etat = clamp(t.etat - 4); return 'Bâches et sable : le terrain tient, les bénévoles ont les mains gelées.'; }
      t.etat = clamp(t.etat - 15);
      return 'On joue tel quel : le terrain en gardera des traces.';
    }
    case 'rupture': {
      if (!oui) return 'On fera avec : il y aura des déçus au comptoir.';
      const b = assurerBuvette(p);
      const prev = previsionBuvette(p, 1);
      const achats: string[] = [];
      for (const x of Object.keys(PRODUITS) as Produit[]) {
        const manque = prev.besoin[x] - b.stock[x];
        if (manque > 0 && commander(p, x, manque).ok) { achats.push(PRODUITS[x].nom.toLowerCase()); mouvement(p, 'achats buvette', -Math.round(manque * 0.2)); }
      }
      return achats.length ? `Aller-retour au grossiste : ${achats.join(', ')}.` : 'Le grossiste était fermé.';
    }
    case 'tribune': {
      if (!oui) { j.securite = 1.6; return 'Vous faites confiance aux supporters.'; }
      const c = enPro(p) ? enMilliers(p, 45) : ar(80 * echelle(p));
      if (!peutPayer(p, c)) return tropCher(j, cle);
      mouvement(p, 'personnel', -c);
      j.securite = 0.3;
      return 'Accueil renforcé : chacun à sa place.';
    }
    case 'invite': {
      const qui = j.decisions.find((d) => d.cle === 'invite')?.invite ?? 'commercant';
      if (enPro(p)) return invitePro(p, qui, oui);
      if (!oui) {
        if (qui === 'echevin') { souvenir(p, 'echevin', 'Le président ne l’a pas salué au match', -2); return 'L’échevin boit un verre au bar, seul. Il a remarqué que vous n’êtes pas passé.'; }
        ignorerInvite(p, qui);
        if (qui === 'ancien') return 'Les anciens lui paient un verre. Il demande où est le président.';
        return qui === 'voisin' ? 'Le président d’en face regarde le match de son côté.' : 'Le commerçant boit un verre au bar et repart à la mi-temps.';
      }
      if (qui === 'echevin') { souvenir(p, 'echevin', 'Le président l’a accueilli personnellement au match', effetGeste(p, 'accueil:echevin', 4)); return 'Vous faites le tour du propriétaire avec l’échevin : il repart conquis.'; }
      if (qui === 'ancien') { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 3); return 'Vous le menez au centre du terrain avant le coup d’envoi : toute la tribune se lève.'; }
      if (qui === 'voisin') { const k = assurerCarriere(p); k.reputation = clamp(k.reputation + 1); return 'Vous partagez un café et quelques vérités sur l’arbitrage. Entre présidents, on se comprend.'; }
      const libre = emplacementsLibres(p)[0];
      if (libre && Rng.fromSeed(`invite:${p.seed}:${p.date}`).chance(0.5)) { const r = demarcherSponsor(p, libre); if (r.ok) return `Le commerçant est séduit. ${r.texte}`; }
      bouger(p, 'reputation', 0.5); return 'Le commerçant a passé un bon moment ; il vous rappellera.';
    }
    case 'enfants': {
      if (oui) { j.affluence = 1.12; j.payants = 0.8; const s = assurerSupporters(p); s.humeur = clamp(s.humeur + effetGeste(p, 'entree:enfants', 2)); return 'Entrée gratuite pour les enfants : les familles viennent en nombre.'; }
      j.affluence = Math.min(j.affluence, 0.97); return 'Tarif normal. Deux familles ont compté leurs pièces au guichet, puis sont reparties.';
    }
    case 'grand': {
      const sup = assurerSupporters(p);
      if (index === 0) { const c = enPro(p) ? enMilliers(p, 30) : ar(120 * echelle(p)); if (!peutPayer(p, c)) return tropCher(j, cle); mouvement(p, 'supporters', -c); j.affluence = 1.1; sup.humeur = clamp(sup.humeur + effetGeste(p, 'grand:tifo', 6)); for (const id of p.squads[p.clubId] ?? []) { const pl = p.players[id]; if (pl) pl.morale = clamp(pl.morale + 4); } return 'Un tifo aux couleurs du club, un cortège dans les rues : les joueurs ont des frissons à l’entrée.'; }
      if (index === 1 && enPro(p)) { j.affluence = 1.08; j.payants = 0.95; sup.humeur = clamp(sup.humeur + effetGeste(p, 'grand:entree', 4)); return 'Trois mille jeunes de plus en tribune : on les a entendus du parking.'; }
      if (index === 1) { j.affluence = 1.3; j.payants = 0; sup.humeur = clamp(sup.humeur + effetGeste(p, 'grand:entree', 4)); sup.noyau = Math.round(sup.noyau * 1.02); return 'Entrée gratuite : les tribunes sont pleines, la buvette compensera.'; }
      sup.humeur = clamp(sup.humeur - 2); return 'Un match comme un autre. Les supporters avaient déjà acheté la peinture.';
    }
    case 'vin': {
      if (!oui) { bouger(p, 'supporters', -0.4); return 'Carte habituelle. Au bout du comptoir, on en avait déjà parlé.'; }
      const t = meteoDu(p, p.date).temperature;
      const c = ar(40 * echelle(p));
      if (!peutPayer(p, c)) return tropCher(j, cle);
      const f = (t <= 2 ? 2.4 : t <= 6 ? 1.7 : 0.8) * (0.85 + Rng.fromSeed(`vin:${p.seed}:${p.date}`).next() * 0.3);
      mouvement(p, 'achats buvette', -c); mouvement(p, 'buvette', ar(c * f));
      for (const b of v.benevoles.filter((x) => x.role === 'buvette')) b.motivation = clamp(b.motivation - 2);
      return f >= 1.8 ? 'Le vin chaud part comme des petits pains.' : f >= 1.1 ? 'Le vin chaud se vend bien, sans plus.' : 'Il ne fait pas si froid : la moitié du vin chaud finit à l’évier.';
    }
    case 'saison': {
      if (!oui) { bouger(p, 'supporters', -0.4); return 'Carte habituelle. Au bout du comptoir, on en avait déjà parlé.'; }
      const hiver = p.date.slice(5, 7) === '12';
      const c = ar((hiver ? 60 : 50) * echelle(p));
      if (!peutPayer(p, c)) return tropCher(j, cle);
      const meteo = meteoDu(p, p.date).type;
      const f = hiver ? 2.1 : meteo === 'soleil' ? 2.3 : meteo === 'pluie' ? 1.1 : 1.7;
      mouvement(p, 'achats buvette', -c); mouvement(p, 'buvette', ar(c * f));
      return hiver ? 'Les bières de Noël partent avant la mi-temps : les habitués en redemandent.' : f > 2 ? 'Grand soleil : la terrasse est pleine, les bières de saison s’arrachent.' : f < 1.5 ? 'Il pleut : les bières de saison restent au frigo.' : 'Les bières de saison se vendent bien.';
    }
    case 'programme': {
      if (!oui) { const s = assurerSupporters(p); s.humeur = clamp(s.humeur - 0.6); return 'Pas de programme. Les collectionneurs, ils sont trois, vous l’ont fait remarquer.'; }
      const c = ar(40 * echelle(p));
      if (!peutPayer(p, c)) return tropCher(j, cle);
      mouvement(p, 'matériel', -c); const f = 0.5 + Rng.fromSeed(`prog:${p.seed}:${p.date}`).next() * 1.4;
      mouvement(p, 'sponsors', ar(c * f)); assurerSupporters(p).humeur = clamp(assurerSupporters(p).humeur + 1);
      return f >= 1.1 ? 'Le programme est vendu à l’entrée, les publicités des commerçants le paient.' : 'Beau livret, mais trop peu de publicités : il coûte plus qu’il ne rapporte. Les supporters le gardent en souvenir.';
    }
    case 'diffusion': {
      if (index === 0) { if (p.courrier) p.courrier.reseau.abonnes += Math.round(8 * echelle(p)); return 'Diffusion gratuite : les expatriés et les grands-parents suivent le match.'; }
      if (index === 1) { mouvement(p, 'droits TV', ar(25 * echelle(p) * (0.6 + Rng.fromSeed(`diff:${p.seed}:${p.date}`).next()))); j.affluence = Math.min(j.affluence, 0.97); return 'Quelques dizaines d’abonnés paient le match. Certains sont restés chez eux.'; }
      if (p.courrier) p.courrier.reseau.abonnes = Math.max(0, p.courrier.reseau.abonnes - Math.round(3 * echelle(p))); return 'Pas de diffusion. Quelques abonnés partis loin se désabonnent.';
    }
    case 'arbitre': {
      const sifflet = arbitreDuJour(p); if (sifflet && index < 2) noterArbitre(p, sifflet, oui ? 0.8 : -1.5);
      const perdu = j.decisions.find((d) => d.cle === 'arbitre')?.texte.includes('défaite');
      if (index === 2) { if (sifflet) noterArbitre(p, sifflet, -0.4); return 'Il finit son verre seul et s’en va. Il a retenu l’accueil.'; }
      if (oui) { if (perdu) { const s = assurerSupporters(p); s.humeur = clamp(s.humeur - 2); } const k = assurerCarriere(p); k.reputation = clamp(k.reputation + 1); return perdu ? 'Vous trinquez avec lui. Au comptoir, certains supporters ont tourné le dos.' : 'Un verre avec l’arbitre et ses assistants : on se quitte bons amis.'; }
      const rng = Rng.fromSeed(`arbitre:${p.seed}:${p.date}`);
      const s = assurerSupporters(p);
      s.humeur = clamp(s.humeur + 3);
      if (rng.chance(0.4)) { const a = ar(60 * echelle(p)); mouvement(p, 'arbitrage', -a); return `Vous lui dites ce que vous pensez… le rapport arrive à la fédération : ${a} € d’amende.`; }
      return 'Vous lui dites ce que vous pensez. Les supporters ont apprécié. Votre interlocuteur, lui, a pris note.';
    }
  }
}

/** Avant le match : les décisions non prises reçoivent le choix par défaut (le dernier). */
export function avantCoupEnvoi(p: Partie): void {
  const j = p.jourMatch;
  if (!j || j.date !== p.date) return;
  for (const d of j.decisions) if (!d.apres && j.faits[d.cle] === undefined) deciderJourMatch(p, d.cle, d.choix.length - 1);
}

/** Après un match à domicile : l'arbitre, surtout après une défaite. */
export function apresMatchDomicile(p: Partie, perdu: boolean): void {
  const j = p.jourMatch;
  if (!j || j.date !== p.date) return;
  if (niveau(p) <= 2 || semaineChargee(p)) return; // en pro, les arbitres ne passent pas au bar
  if (!Rng.fromSeed(`arbitre-q:${p.seed}:${p.date}`).chance(perdu ? 0.35 : 0.08)) return;
  noterSujet(p);
  j.decisions.push({ cle: 'arbitre', apres: true, titre: 'L’arbitre au bar', texte: perdu ? 'Après la défaite, l’arbitre passe au bar. Des supporters le regardent de travers et attendent de voir ce que vous faites.' : 'L’arbitre et ses assistants passent au bar après le match.', choix: ['Lui offrir un verre', 'Lui dire ce que vous pensez de son match', 'Le laisser tranquille'] });
}
