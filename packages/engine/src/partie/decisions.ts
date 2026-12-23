/**
 * Toutes les décisions du président dans une seule file : jour de match, vestiaire, courrier, histoires, presse, télé,
 * recrue proposée par l'entraîneur. Chaque choix annonce son enjeu (ce qui peut monter ou descendre, avec l'incertitude
 * de la vraie vie) et s'il demande une soirée au président ; la réponse donne ce qui a réellement changé.
 *
 * L'enjeu n'est pas écrit à la main : chaque choix est essayé sur des copies de la partie, avec d'autres tirages au sort
 * que le vrai. Ce qui varie d'un essai à l'autre est annoncé comme incertain, et le résultat réel n'est jamais dévoilé.
 */
import { arbitreDuJour } from './arbitres.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { assurerVie } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVestiaire, ficheSituation, trancher } from './vestiaire.ts';
import { assurerCarriere } from './carriere.ts';
import { nonLues, repondre } from './courrier.ts';
import { choisirHistoire, histoireDuJour } from './histoires.ts';
import { deciderJourMatch, decisionsJourMatch, donnerConsigne, estRoutine, ROUTINES, type CleDecision } from './jourdematch.ts';
import { assurerPresidence, repondreTele } from './presidence.ts';
import { repondrePresse, TONS, type Ton } from './pro.ts';
import { suivreConseil } from './mercato.ts';
import { responsableDe } from './responsables.ts';
import { assurerVillage } from './village.ts';
import { enPro } from './grandclub.ts';
import { acquisActifs, type IdAcquis } from './acquis.ts';
import { affaireEnPersonne, affairesOuvertes, trancherAffaire, voirAffaire } from './entourage.ts';

export type Indicateur = 'caisse' | 'vestiaire' | 'joueur' | 'supporters' | 'comite' | 'commune' | 'benevoles' | 'reputation' | 'terrain' | 'maison';
export const INDICATEURS: Record<Indicateur, string> = {
  caisse: 'Caisse', vestiaire: 'Vestiaire', joueur: 'Moral du joueur', supporters: 'Supporters', comite: 'Comité', commune: 'Commune',
  benevoles: 'Bénévoles', reputation: 'Votre réputation', terrain: 'Terrain', maison: 'À la maison',
};

/** Ce qu'un choix peut changer. `sens` 0 : cela peut tourner dans un sens ou dans l'autre. */
export interface Enjeu { quoi: Indicateur; sens: 1 | -1 | 0; force: 1 | 2 | 3; incertain: boolean; /** Somme connue d'avance (caisse seulement). */ montant?: number }
export interface Effet { quoi: Indicateur; delta: number; /** Joueur concerné. */ qui?: string }
export type SourceDecision = 'match' | 'vestiaire' | 'lettre' | 'histoire' | 'presse' | 'tele' | 'recrue' | 'entourage';
export interface PersonneDecision { nom: string; id: string; genre: 'player' | 'staff' | 'supporter' | 'partner' | 'owner' }

export interface DecisionVue {
  cle: string; source: SourceDecision; categorie: string; titre: string; texte: string;
  qui: PersonneDecision; choix: string[];
  /** Question de routine : la réponse peut valoir pour toute la saison. */
  routine?: boolean;
  /** Dernier jour pour répondre. */
  expire?: string;
  /** Se vit dans un lieu en relief. */
  scene?: 'repas' | 'ceremonie';
  /** Décision passée dont celle-ci est la suite. */
  rappel?: { date: string; choix: string };
}

export interface ChoixVu { label: string; enjeux: Enjeu[]; soiree: boolean; suite: boolean; /** Ce que ce choix ouvrirait au club. */ ouvre: IdAcquis[] }
export interface ResultatDecision { titre: string; choix: string; texte: string; effets: Effet[]; soiree: boolean; suite: boolean; ouvre: IdAcquis[]; qui: PersonneDecision }

/* ---------------------------------------------------------------- soirées du président */

function lundi(date: string): string {
  let d = date;
  while (weekday(d) !== 1) d = addDays(d, -1);
  return d;
}

/** Soirées encore libres cette semaine, sur celles que le président donne au club. */
export function soireesLibres(p: Partie): { prises: number; total: number; libres: number } {
  const pr = assurerPresidence(p);
  const total = pr.reposJusqua && pr.reposJusqua > p.date ? Math.min(1, pr.soirees) : pr.soirees;
  const prises = pr.prises?.semaine === lundi(p.date) ? pr.prises.n : 0;
  return { prises, total, libres: Math.max(0, total - prises) };
}

/** Une soirée de plus au club. Au-delà de ce qui était prévu, c'est la maison qui paie. */
export function prendreSoiree(p: Partie): void {
  const pr = assurerPresidence(p);
  const { prises, libres } = soireesLibres(p);
  pr.prises = { semaine: lundi(p.date), n: prises + 1 };
  if (libres <= 0) pr.tension = Math.min(100, pr.tension + 6);
}

export type SoireeLibre = 'vestiaire' | 'tribune' | 'benevoles' | 'maison';
export const SOIREES_LIBRES: Record<SoireeLibre, { nom: string; texte: string }> = {
  vestiaire: { nom: 'Passer à l’entraînement', texte: 'Un mot à chacun au bord du terrain.' },
  tribune: { nom: 'Boire un verre avec les supporters', texte: 'On refait le match au comptoir.' },
  benevoles: { nom: 'Donner un coup de main', texte: 'Tenir la buvette ou tracer les lignes avec les bénévoles.' },
  maison: { nom: 'Rentrer tôt', texte: 'Une vraie soirée en famille.' },
};

const SOIREES_PRO: Record<SoireeLibre, { nom: string; texte: string }> = {
  vestiaire: { nom: 'Dîner avec les cadres du vestiaire', texte: 'Le capitaine et trois anciens, sans l’entraîneur.' },
  tribune: { nom: 'Soirée avec les clubs de supporters', texte: 'Questions sans filtre, réponses sans micro.' },
  benevoles: { nom: 'Voir les équipes de l’ombre', texte: 'Jardiniers, stewards, billetterie : ceux qu’on ne filme jamais.' },
  maison: SOIREES_LIBRES.maison,
};
/** Ce que le président peut faire d'une soirée, selon la taille du club. */
export const soireesProposees = (p: Partie): Record<SoireeLibre, { nom: string; texte: string }> => (enPro(p) ? SOIREES_PRO : SOIREES_LIBRES);

/** Utiliser une soirée libre, sans attendre qu'on vienne vous chercher. */
export function passerSoiree(p: Partie, quoi: SoireeLibre): { ok: boolean; texte: string; effets: Effet[] } {
  if (soireesLibres(p).libres <= 0) return { ok: false, texte: 'Plus de soirée libre cette semaine.', effets: [] };
  const avant = mesures(p);
  prendreSoiree(p);
  const cl = (x: number) => Math.max(0, Math.min(100, x));
  let texte = '';
  if (quoi === 'vestiaire') { const v = assurerVestiaire(p); v.ambiance = cl(v.ambiance + 2); texte = enPro(p) ? 'On a parlé primes, enfants et avenir. Rien ne sortira de cette table.' : 'Vous restez jusqu’au dernier étirement. Les joueurs aiment voir le président sous la pluie.'; }
  if (quoi === 'tribune') { const s = assurerSupporters(p); s.humeur = cl(s.humeur + 2); texte = enPro(p) ? 'Deux heures de questions, dont trois vraiment gênantes. Ils ont applaudi à la fin.' : 'Trois tournées, quatre compositions idéales et quelques vérités bonnes à entendre.'; }
  if (quoi === 'benevoles') { for (const b of assurerVie(p).benevoles) b.motivation = cl(b.motivation + 2); texte = enPro(p) ? 'Le chef jardinier vous a montré sa pelouse comme on présente un enfant.' : 'Le président derrière le comptoir : les bénévoles en parlent encore.'; }
  if (quoi === 'maison') { const pr = assurerPresidence(p); pr.tension = cl(pr.tension - 6); texte = 'Le téléphone reste dans la voiture. Ça fait du bien à tout le monde.'; }
  return { ok: true, texte, effets: differences(p, avant, mesures(p)) };
}

/** Choix qui se font en personne : ils prennent une soirée. */
const EN_PERSONNE: Record<string, number[]> = {
  'match:invite': [0], 'vestiaire:dispute': [1],
  'lettre:voisin': [0], 'lettre:parent': [0], 'lettre:journal': [0], 'lettre:sponsor': [0], 'lettre:caritatif': [0], 'lettre:anciens': [0],
  'lettre:adjoint': [0], 'lettre:presidentRival': [1], 'lettre:conflitBenevoles': [2], 'lettre:ancienPro': [0],
  'histoire:sponsor': [1], 'histoire:fusion': [0], tele: [0],
  'lettre:proAgentPresse': [0], 'lettre:proUltras': [0], 'lettre:proGreve': [0],
};

/* ---------------------------------------------------------------- mesurer */

interface Mesures { caisse: number; vestiaire: number; supporters: number; comite: number; commune: number; benevoles: number; reputation: number; terrain: number; maison: number; moral: Record<string, number> }

const moyenne = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

function mesures(p: Partie): Mesures {
  const v = assurerVie(p);
  const moral: Record<string, number> = {};
  for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) moral[id] = j.morale; }
  return {
    caisse: v.caisse, vestiaire: assurerVestiaire(p).ambiance, supporters: assurerSupporters(p).humeur, comite: v.comite.confiance,
    commune: v.commune.relation, benevoles: moyenne(v.benevoles.map((b) => b.motivation)), reputation: assurerCarriere(p).reputation,
    terrain: p.stade?.installations.terrain.etat ?? 0, maison: 100 - assurerPresidence(p).tension, moral,
  };
}

function differences(p: Partie, a: Mesures, b: Mesures): Effet[] {
  const out: Effet[] = [];
  const caisse = Math.round(b.caisse - a.caisse);
  if (caisse) out.push({ quoi: 'caisse', delta: caisse });
  const morals = Object.keys(b.moral).filter((id) => a.moral[id] !== undefined).map((id) => ({ id, d: b.moral[id]! - a.moral[id]! }));
  const touches = morals.filter((m) => Math.abs(m.d) >= 3);
  // Un moral de groupe compte pour le vestiaire ; un ou deux joueurs, pour eux seuls.
  const groupe = touches.length > 3 ? moyenne(morals.map((m) => m.d)) : 0;
  const ajout = (quoi: Indicateur, d: number) => { const r = Math.round(d); if (r) out.push({ quoi, delta: r }); };
  ajout('vestiaire', b.vestiaire - a.vestiaire + groupe);
  if (touches.length <= 3) for (const m of touches) { const j = p.players[m.id]; if (j) out.push({ quoi: 'joueur', delta: Math.round(m.d), qui: `${j.firstName} ${j.lastName}` }); }
  ajout('supporters', b.supporters - a.supporters);
  ajout('comite', b.comite - a.comite);
  ajout('commune', b.commune - a.commune);
  ajout('benevoles', b.benevoles - a.benevoles);
  ajout('reputation', b.reputation - a.reputation);
  ajout('terrain', b.terrain - a.terrain);
  ajout('maison', b.maison - a.maison);
  return out;
}

const cloner = <T>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)) as T);

/** Copie faite entrée par entrée, seulement pour ce qui est lu : la partie compte des milliers de joueurs. */
function aLaDemande<T extends object>(source: Record<string, T>): Record<string, T> {
  const copies = new Set<string>();
  return new Proxy({ ...source }, {
    get(o, k) {
      const x = Reflect.get(o, k) as T | undefined;
      if (typeof k !== 'string' || !x || x !== source[k] || copies.has(k)) return x;
      copies.add(k);
      return (o[k] = cloner(x));
    },
  });
}

/** Copie d'essai : tout ce qu'une réponse peut toucher est copié, le reste (les autres clubs) est partagé. */
function copie(p: Partie, graine: string): Partie {
  const partages = new Set(['pyramid', 'players', 'squads', 'coaches', 'matchs', 'historique', 'bilansSaison', 'monde', 'courbes', 'nouvelles']);
  const q = {} as Record<string, unknown>;
  for (const [k, x] of Object.entries(p)) q[k] = partages.has(k) ? x : cloner(x);
  const c = q as unknown as Partie;
  c.seed = graine;
  c.pyramid = { ...p.pyramid };
  c.players = aLaDemande(p.players);
  c.squads = aLaDemande(p.squads);
  c.coaches = aLaDemande(p.coaches);
  c.matchs = [...p.matchs];
  c.nouvelles = [...p.nouvelles];
  return c;
}

/* ---------------------------------------------------------------- la file */

const joueur = (p: Partie, id: string): PersonneDecision | null => { const j = p.players[id]; return j ? { id, nom: `${j.firstName} ${j.lastName}`, genre: 'player' } : null; };
const sansTag = (t: string) => t.replace(/ \[[^\]]*\]$/, '');

function personneDuMatch(p: Partie, cle: CleDecision): PersonneDecision {
  const pole = estRoutine(cle) ? ROUTINES[cle].pole : undefined;
  const m = pole ? responsableDe(p, pole) : undefined;
  if (m) return { id: m.comite ?? m.id, nom: m.nom, genre: 'staff' };
  if (cle === 'invite') {
    const i = p.jourMatch?.decisions.find((d) => d.cle === 'invite')?.invite;
    if (i === 'echevin') return { id: 'village-echevin', nom: assurerVillage(p).habitants.echevin.nom, genre: 'staff' };
    return { id: `invite-${i}`, nom: i === 'ancien' ? 'Une légende du club' : i === 'voisin' ? 'Le président d’en face' : enPro(p) ? 'Un chef d’entreprise' : 'Un commerçant', genre: i === 'ancien' ? 'supporter' : 'partner' };
  }
  if (cle === 'tribune' && enPro(p)) return { id: 'securite', nom: responsableDe(p, 'benevoles')?.nom ?? 'Le responsable de la sécurité', genre: 'staff' };
  if (cle === 'arbitre') { const a = arbitreDuJour(p); return a ? { id: a.id, nom: a.nom, genre: 'staff' } : { id: `arbitre-${p.date}`, nom: 'L’arbitre', genre: 'partner' }; }
  if (cle === 'grand') return { id: 'village-doyen', nom: assurerVillage(p).habitants.doyen.nom, genre: 'supporter' };
  if (cle === 'tribune') return { id: 'securite', nom: 'Le délégué du club', genre: 'staff' };
  if (cle === 'enfants') return { id: 'parents', nom: 'Les parents des jeunes', genre: 'supporter' };
  return { id: `jm-${cle}`, nom: cle === 'pluie' ? 'Le responsable du terrain' : cle === 'programme' ? 'Le secrétaire' : 'La buvette', genre: 'staff' };
}

/** Les décisions ouvertes, la plus pressée d'abord. */
export function decisionsOuvertes(p: Partie): DecisionVue[] {
  const out: DecisionVue[] = [];
  const conf = p.pro?.conference;
  if (conf) out.push({ cle: 'presse', source: 'presse', categorie: 'Conférence de presse', titre: conf.question, texte: 'Les micros sont ouverts. Une phrase suffira pour la une de demain.', qui: { id: 'presse', nom: 'Les journalistes', genre: 'partner' }, choix: (Object.keys(TONS) as Ton[]).map((t) => TONS[t]), expire: conf.jusqua });
  for (const d of decisionsJourMatch(p)) {
    out.push({
      cle: `match:${d.cle}`, source: 'match', categorie: d.apres ? 'Après le match' : 'Avant le coup d’envoi', titre: d.titre, texte: d.texte, qui: personneDuMatch(p, d.cle), choix: d.choix,
      ...(estRoutine(d.cle) ? { routine: true } : {}), expire: d.apres ? addDays(p.jourMatch!.date, 3) : p.date,
    });
  }
  const sit = p.vestiaire?.situation;
  const f = ficheSituation(p);
  if (sit && f) out.push({ cle: `vestiaire:${sit.type}`, source: 'vestiaire', categorie: 'Vestiaire', titre: f.titre, texte: f.texte, qui: (sit.type === 'fete' || sit.type === 'douches' || sit.type === 'cagnotte' || sit.type === 'clans' ? joueur(p, p.vestiaire?.capitaine ?? sit.joueurs[0]!) : joueur(p, sit.joueurs[0]!)) ?? { id: 'capitaine', nom: 'Le capitaine', genre: 'player' }, choix: f.choix, expire: addDays(sit.date, 6) });
  const h = histoireDuJour(p);
  if (h) {
    const vil = assurerVillage(p).habitants;
    const qui: PersonneDecision = (h.joueur ? joueur(p, h.joueur) : null)
      ?? (h.modele === 'filsEchevin' ? { id: 'village-echevin', nom: vil.echevin.nom, genre: 'staff' } : h.modele === 'ancien' ? { id: 'village-ancien', nom: vil.ancien.nom, genre: 'staff' }
        : h.modele === 'enquete' ? { id: 'village-journaliste', nom: vil.journaliste.nom, genre: 'staff' } : { id: `histoire-${h.id}`, nom: h.modele === 'sponsor' ? 'Votre sponsor' : 'Le président voisin', genre: 'partner' });
    out.push({ cle: `histoire:${h.id}`, source: 'histoire', categorie: h.dernier ? 'La suite' : 'Une histoire commence', titre: h.titre, texte: h.texte, qui, choix: h.choix, ...(h.dernier ? { rappel: h.dernier } : {}) });
  }
  for (const a of affairesOuvertes(p)) { const x = voirAffaire(p, a.id); if (x) out.push({ cle: `entourage:${a.id}`, source: 'entourage', ...x, expire: a.jusqua }); }
  const c = p.mercato?.conseil;
  if (c) out.push({ cle: 'recrue', source: 'recrue', categorie: 'L’entraîneur propose une recrue', titre: joueur(p, c.playerId)?.nom ?? 'Une recrue', texte: c.texte, qui: joueur(p, c.playerId) ?? { id: 'recrue', nom: 'La recrue', genre: 'player' }, choix: ['Le faire signer', 'Non merci'], expire: c.jusqua });
  const tele = p.presidence?.tele;
  if (tele) out.push({ cle: 'tele', source: 'tele', categorie: 'Télé régionale', titre: 'Un reportage au club ?', texte: `La télé régionale veut tourner un reportage sur ${tele.sujet}. Ils viendraient un soir de semaine.`, qui: { id: 'tele', nom: 'La journaliste', genre: 'partner' }, choix: ['Accepter', 'Décliner'], expire: tele.expire });
  for (const l of nonLues(p)) {
    const id = /\[([^\]|]+)[^\]]*\]$/.exec(l.objet)?.[1];
    out.push({
      cle: `lettre:${l.id}`, source: 'lettre', categorie: l.origine ? 'La suite de votre décision' : 'Courrier', titre: sansTag(l.objet), texte: l.texte,
      qui: (id ? joueur(p, id) : null) ?? { id: `lettre-${l.modele}`, nom: l.de, genre: 'partner' }, choix: l.choix, expire: addDays(l.date, 21),
      ...(l.origine ? { rappel: { date: l.origine.date, choix: l.origine.choix } } : {}),
    });
  }
  return out;
}

function enPersonne(p: Partie, cle: string, i: number): boolean {
  const [source, id] = cle.split(':');
  if (source === 'entourage') return affaireEnPersonne(p, Number(id), i);
  const k = source === 'lettre' ? `lettre:${p.courrier?.lettres.find((l) => l.id === Number(id))?.modele}` : source === 'histoire' ? histoireSoiree(p, id!) : cle;
  return !!EN_PERSONNE[k]?.includes(i);
}
function histoireSoiree(p: Partie, id: string): string {
  const h = p.histoires?.enCours.find((x) => x.id === id);
  return h && h.etape === 'debut' ? `histoire:${h.modele}` : '';
}

function appliquer(p: Partie, cle: string, i: number): string {
  const [source, id] = cle.split(':');
  switch (source) {
    case 'match': return deciderJourMatch(p, id as CleDecision, i);
    case 'vestiaire': return trancher(p, i) ?? '';
    case 'lettre': return repondre(p, Number(id), i).texte;
    case 'histoire': return choisirHistoire(p, id!, i);
    case 'presse': return repondrePresse(p, (Object.keys(TONS) as Ton[])[i]!).texte;
    case 'entourage': return trancherAffaire(p, Number(id), i);
    case 'recrue': return suivreConseil(p, i === 0).texte;
    case 'tele': return repondreTele(p, i === 0).texte;
    default: return '';
  }
}

const suites = (p: Partie) => (p.courrier?.suites?.length ?? 0) + (p.histoires?.enCours.reduce((a, h) => a + (h.quand > p.date ? 1 : 0), 0) ?? 0);

function executer(p: Partie, cle: string, i: number): { texte: string; effets: Effet[]; suite: boolean; soiree: boolean; ouvre: IdAcquis[] } {
  const avant = mesures(p);
  const s = suites(p), avantAcquis = new Map(acquisActifs(p).map((x) => [x.id, `${x.rang ?? 1}:${x.jusqua ?? ''}`]));
  const soiree = enPersonne(p, cle, i);
  const texte = appliquer(p, cle, i);
  if (soiree) prendreSoiree(p);
  return { texte, effets: differences(p, avant, mesures(p)), suite: suites(p) > s, soiree, ouvre: acquisActifs(p).filter((x) => avantAcquis.get(x.id) !== `${x.rang ?? 1}:${x.jusqua ?? ''}`).map((x) => x.id) };
}

/** Ce qu'une réponse à une lettre ferait sortir de la caisse, essayé sur une copie (0 si elle rapporte ou ne coûte rien). */
export function coutReponse(p: Partie, lettre: number, choix: number): number {
  const c = copie(p, p.seed);
  const total = () => Object.values(assurerVie(c).bilan).reduce((a, x) => a + (x ?? 0), 0);
  const avant = total();
  repondre(c, lettre, choix);
  return Math.max(0, Math.round(avant - total()));
}

const ESSAIS = 5;
const SEUILS: Partial<Record<Indicateur, [number, number]>> = { joueur: [8, 15], reputation: [2, 4], benevoles: [2, 5] };

function force(p: Partie, quoi: Indicateur, x: number): 1 | 2 | 3 {
  if (quoi === 'caisse') { const part = Math.abs(x) / Math.max(1_000, Math.abs(assurerVie(p).caisse)); return part < 0.04 ? 1 : part < 0.15 ? 2 : 3; }
  const [a, b] = SEUILS[quoi] ?? [4, 8];
  return Math.abs(x) < a ? 1 : Math.abs(x) < b ? 2 : 3;
}

/** L'enjeu de chaque choix d'une décision ouverte. */
export function choixAvecEnjeux(p: Partie, cle: string): ChoixVu[] {
  const d = decisionsOuvertes(p).find((x) => x.cle === cle);
  if (!d) return [];
  return d.choix.map((label, i) => {
    const essais = Array.from({ length: ESSAIS }, (_, k) => executer(copie(p, `${p.seed}~essai${k}`), cle, i));
    const enjeux: Enjeu[] = [];
    for (const quoi of Object.keys(INDICATEURS) as Indicateur[]) {
      const x = essais.map((e) => e.effets.filter((f) => f.quoi === quoi).reduce((a, f) => a + f.delta, 0));
      const min = Math.min(...x), max = Math.max(...x);
      if (min === 0 && max === 0) continue;
      const sens = min >= 0 ? 1 : max <= 0 ? -1 : 0;
      const sur = min === max;
      const incertain = quoi === 'caisse' ? !sur : min === 0 || max === 0 || sens === 0;
      enjeux.push({ quoi, sens, force: force(p, quoi, sens === 0 ? Math.max(max, -min) : moyenne(x)), incertain, ...(quoi === 'caisse' && sur ? { montant: min } : {}) });
    }
    return { label, enjeux, soiree: essais[0]!.soiree, suite: essais.some((e) => e.suite), ouvre: [...new Set(essais.flatMap((e) => e.ouvre))] };
  });
}

/** Trancher. `toujours` : la réponse vaut pour toutes les questions de routine du même genre cette saison. */
export function trancherDecision(p: Partie, cle: string, i: number, toujours = false): ResultatDecision | null {
  const d = decisionsOuvertes(p).find((x) => x.cle === cle);
  if (!d || !d.choix[i]) return null;
  const r = executer(p, cle, i);
  const id = cle.split(':')[1] ?? '';
  if (toujours && d.source === 'match' && estRoutine(id)) donnerConsigne(p, id, i);
  return { titre: d.titre, choix: d.choix[i]!, texte: r.texte, effets: r.effets, soiree: r.soiree, suite: r.suite, ouvre: r.ouvre, qui: d.qui };
}
