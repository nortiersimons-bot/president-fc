/**
 * Courrier du club (lettres et courriels avec des réponses qui comptent), gazette locale du lundi et réseaux sociaux.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, type Resultat } from './vie.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerCarriere } from './carriere.ts';
import { adversairesAmicaux, programmerAmical } from './coupes.ts';
import { arrive } from './benevoles.ts';
import { souvenir } from './village.ts';
import { situations } from './situations.ts';
import { situationsPro } from './situationsPro.ts';
import { enPro } from './grandclub.ts';
import { acquerir, aDeja, bouger } from './acquis.ts';
import { CARTES, cartes, CARTES_PRO } from './cartes.ts';
import { effetGeste, motUsure } from './gestes.ts';
import { inscrireEnfants } from './jeunes.ts';
import { assurerFederation } from './federation.ts';
import { matchRecent, noterSujet, semaineChargee } from './rythme.ts';

export interface Lettre { id: number; modele: string; date: string; de: string; objet: string; texte: string; choix: string[]; reponse?: number; resultat?: string; /** Décision passée dont cette lettre est la suite. */ origine?: Origine }

export interface Origine { date: string; objet: string; choix: string }

export interface Reseau { abonnes: number; derniere?: string; parType?: Partial<Record<Publication, string>>; billetterie?: string; publications: { date: string; type: Publication; texte: string }[] }

export interface Courrier { lettres: Lettre[]; nextId: number; vus: Record<string, string>; reseau: Reseau; /** Lettres qui viendront plus tard, en suite d'une réponse. */ suites?: { modele: string; date: string; info?: string; origine?: Origine }[] }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NOMS = ['Mme Lejeune', 'M. Hubert', 'Mme Collard', 'M. Pirson', 'Mme Bastin', 'M. Delvaux'];

function echelle(p: Partie): number {
  return Math.max(1, ECHELLE[niveau(p)]!.spect / 45);
}

export function assurerCourrier(p: Partie): Courrier {
  if (p.courrier) return p.courrier;
  p.courrier = { lettres: [], nextId: 1, vus: {}, reseau: { abonnes: Math.round(ECHELLE[niveau(p)]!.spect * (niveau(p) === 1 ? 18 : niveau(p) === 2 ? 8 : 2.2)), publications: [] } };
  return p.courrier;
}

export interface Modele {
  possible: (p: Partie) => boolean;
  ecrire: (p: Partie, rng: Rng, info?: string) => { de: string; objet: string; texte: string; choix: string[] };
  repondre: (p: Partie, choix: number, rng: Rng, l: Lettre) => string;
  /** Ce qui arrive si personne ne répond dans les trois semaines. */
  silence?: (p: Partie, l: Lettre) => string;
  /** Lettre de suite : n'arrive jamais d'elle-même. */
  suite?: boolean;
  /** Jours avant que le même genre de lettre revienne (75 par défaut). */
  delai?: number;
}

/** Une suite arrivera dans `jours` jours. */
function programmer(p: Partie, modele: string, jours: number, info?: string): void {
  (assurerCourrier(p).suites ??= []).push({ modele, date: addDays(p.date, jours), ...(info ? { info } : {}) });
}

/** Les équipes de jeunes jouent (et l'école est ouverte) de septembre à mai. */
const saisonJeunes = (p: Partie) => { const m = Number(p.date.slice(5, 7)); return m >= 9 || m <= 5; };
const sansFilets = (p: Partie) => !p.stade?.equipements?.filets;

const MODELES: Record<string, Modele> = {
  voisin: {
    possible: (p) => !p.stade?.equipements?.filets,
    ecrire: (p, rng) => ({ de: `${rng.pick(NOMS)}, voisine du terrain`, objet: 'Encore des ballons dans mon jardin', texte: 'Trois ballons cette semaine, et mes tulipes n’ont rien demandé. J’en ai parlé à l’échevin.', choix: ['S’excuser et lui offrir deux entrées', 'Promettre des filets pare-ballons', 'Ne pas répondre'] }),
    repondre: (p, c) => {
      const v = assurerVie(p);
      if (c === 0) { v.commune.relation = clamp(v.commune.relation + 2); return 'Elle viendra peut-être au prochain match.'; }
      if (c === 1) { v.commune.relation = clamp(v.commune.relation + 4); programmer(p, 'voisinRappel', 45); return 'L’échevin a eu écho de votre promesse : à vous de la tenir (Stade › Équipements).'; }
      v.commune.relation = clamp(v.commune.relation - 5); return 'Elle est allée se plaindre à la commune.';
    },
    silence: (p) => { const v = assurerVie(p); v.commune.relation = clamp(v.commune.relation - 5); return 'la voisine est allée se plaindre à la commune.'; },
  },
  voisinRappel: {
    suite: true, possible: () => true,
    ecrire: (p, rng) => sansFilets(p)
      ? { de: `${rng.pick(NOMS)}, voisine du terrain`, objet: 'Et ces filets ?', texte: 'Vous m’aviez promis des filets il y a un mois et demi. J’ai encore ramassé deux ballons hier.', choix: ['S’excuser : ils arrivent', 'Lui expliquer que le budget ne suit pas'] }
      : { de: `${rng.pick(NOMS)}, voisine du terrain`, objet: 'Merci pour les filets', texte: 'Plus un seul ballon dans mes tulipes. Merci d’avoir tenu parole, je viendrai voir un match.', choix: ['Lui envoyer deux entrées'] },
    repondre: (p, c) => {
      const v = assurerVie(p);
      if (!sansFilets(p)) { v.commune.relation = clamp(v.commune.relation + 3); souvenir(p, 'echevin', 'Le club a tenu parole pour les filets.', 3); return 'Elle était au match dimanche, à la buvette.'; }
      v.commune.relation = clamp(v.commune.relation - (c === 0 ? 3 : 2));
      souvenir(p, 'echevin', 'Les filets promis n’ont jamais été posés.', -4);
      return c === 0 ? 'Elle vous laisse encore une chance, mais l’échevin est au courant.' : 'Elle comprend, à moitié. L’échevin note que la promesse n’est pas tenue.';
    },
    silence: (p) => { if (!sansFilets(p)) return 'elle est passée remercier à la buvette.'; const v = assurerVie(p); v.commune.relation = clamp(v.commune.relation - 6); souvenir(p, 'echevin', 'Le club a ignoré la voisine après lui avoir promis des filets.', -5); return 'promesse non tenue, la commune s’en souvient.'; },
  },
  parent: {
    possible: (p) => saisonJeunes(p) && (p.jeunes?.equipes.length ?? 0) > 0,
    ecrire: (p, rng) => {
      const e = rng.pick(p.jeunes!.equipes);
      return { de: `Un parent des ${e.cat}`, objet: 'Mon fils ne joue jamais', texte: `Mon fils reste sur le banc chez les ${e.cat}. Je paie la cotisation comme tout le monde. Je veux une explication.`, choix: ['Recevoir le parent avec le formateur', 'Soutenir le formateur sans discuter', 'Rappeler que tous les enfants jouent'] };
    },
    repondre: (p, c) => {
      const v = assurerVie(p);
      const f = v.benevoles.filter((b) => b.role === 'formateur');
      if (c === 0) { for (const b of f) b.motivation = clamp(b.motivation - 2); programmer(p, 'parentAide', 20); acquerir(p, 'cercleParents', 'Un parent mécontent'); return 'Discussion franche. Le parent repart rassuré, parle d’aider le samedi, et d’autres parents demandent la même réunion.'; }
      if (c === 1) { for (const b of f) b.motivation = clamp(b.motivation + 5); return 'Les formateurs apprécient votre soutien. Le parent, beaucoup moins.'; }
      acquerir(p, 'rotation', 'Tous les enfants jouent');
      for (const b of f) b.motivation = clamp(b.motivation - 4);
      return 'Consigne donnée : jusqu’à l’été, chaque enfant aura sa mi-temps. Les formateurs grincent, les petits non.';
    },
  },
  parentAide: {
    suite: true, possible: () => true,
    ecrire: () => ({ de: 'Le parent que vous avez reçu', objet: 'Je peux donner un coup de main', texte: 'Merci pour l’autre jour. J’ai mes samedis libres : je peux aider au bord du terrain ou à la buvette.', choix: ['L’accueillir comme bénévole', 'Le remercier, sans plus'] }),
    repondre: (p, c, rng) => {
      if (c === 1) { for (const b of assurerVie(p).benevoles) b.motivation = clamp(b.motivation - 1); return 'Il reste un parent parmi d’autres. Les bénévoles, qui cherchent des bras, n’ont pas compris.'; }
      const b = arrive(p, rng, 'parent des jeunes', 'parent', rng.chance(0.5) ? 'buvette' : 'terrain');
      return `${b.nom} rejoint les bénévoles.`;
    },
  },
  journal: {
    possible: () => true,
    ecrire: () => ({ de: 'Le correspondant du journal local', objet: 'Demande d’interview', texte: 'Je prépare un portrait du club pour l’édition régionale. Vous auriez une demi-heure cette semaine ?', choix: ['Accepter avec plaisir', 'Décliner poliment'] }),
    repondre: (p, c) => {
      if (c === 1) { souvenir(p, 'journaliste', 'Le président n’a pas eu une demi-heure pour moi.', -5); assurerCarriere(p).reputation = clamp(assurerCarriere(p).reputation - 1); return 'Le portrait se fera sans vous : c’est le président voisin qui pose devant son but.'; }
      const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 3);
      const k = assurerCarriere(p); k.reputation = clamp(k.reputation + 1);
      assurerCourrier(p).reseau.abonnes += Math.round(15 * echelle(p));
      programmer(p, 'journalSuite', 30);
      souvenir(p, 'journaliste', 'Le président m’a ouvert ses portes pour le portrait.', 5);
      return 'Un beau portrait en page régionale : on en parle au bar.';
    },
  },
  journalSuite: {
    suite: true, possible: () => true,
    ecrire: () => ({ de: 'Le correspondant du journal local', objet: 'Une rubrique sur le club ?', texte: 'Le portrait a bien marché. Ma rédaction propose une rubrique régulière sur le club, si vous me donnez des nouvelles chaque mois.', choix: ['Accepter la rubrique', 'Rester discret'] }),
    repondre: (p, c) => {
      if (c === 1) { souvenir(p, 'journaliste', 'Le président préfère qu’on parle peu du club.', -3); return 'Le journaliste reviendra pour les grandes occasions. En attendant, il écrit sur les autres.'; }
      assurerCourrier(p).reseau.abonnes += Math.round(25 * echelle(p));
      const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 2);
      souvenir(p, 'journaliste', 'Le club joue le jeu avec la presse locale.', 6);
      acquerir(p, 'rubrique', 'Une rubrique sur le club ?');
      return 'Première rubrique dans huit jours. Les commerçants la lisent avant de signer.';
    },
  },
  amical: {
    possible: (p) => p.date.slice(5, 7) === '07' && (p.coupes?.amicaux.length ?? 0) < 4,
    ecrire: (p, rng) => {
      const adv = rng.pick(adversairesAmicaux(p).slice(0, 60));
      return { de: `Le président de ${p.pyramid.clubs[adv]!.short}`, objet: `Un amical chez nous ? [${adv}]`, texte: `Nous cherchons un adversaire pour un match de préparation. Vous seriez les bienvenus chez nous un samedi.`, choix: ['Accepter', 'Décliner'] };
    },
    repondre: (p, c, _rng, l) => {
      if (c === 1) { bouger(p, 'reputation', -1); return 'Il a trouvé un autre adversaire. Il ne vous rappellera pas l’an prochain.'; }
      const adv = /\[(.+)\]$/.exec(l.objet)?.[1];
      return adv && p.pyramid.clubs[adv] ? programmerAmical(p, adv, false).texte : 'L’amical n’a pas pu être calé.';
    },
  },
  amende: {
    possible: (p) => !!matchRecent(p),
    ecrire: () => ({ de: 'Le secrétariat de la fédération', objet: 'Amende administrative', texte: 'La feuille de match de votre dernière rencontre était incomplète (numéro d’affiliation manquant). Amende : 25 €.', choix: ['Payer', 'Contester'] }),
    repondre: (p, c, rng) => {
      if (c === 0) { mouvement(p, 'arbitrage', -25); return 'Amende payée.'; }
      if (rng.chance(0.5)) { bouger(p, 'comite', 2); return 'Contestation acceptée : votre secrétaire avait gardé une copie. Amende annulée, et il en parle au comité comme d’une finale.'; }
      mouvement(p, 'arbitrage', -40); return 'Contestation rejetée : l’amende passe à 40 € avec les frais.';
    },
    silence: (p) => { mouvement(p, 'arbitrage', -50); return 'rappel de la fédération, l’amende passe à 50 €.'; },
  },
  fete: {
    possible: (p) => ['05', '06', '08', '09'].includes(p.date.slice(5, 7)),
    ecrire: () => ({ de: 'L’échevin des fêtes', objet: 'Fête du village', texte: 'La commune organise la fête du village dans trois semaines. Le club tiendrait-il un stand de boissons ?', choix: ['Tenir un stand', 'Décliner'] }),
    repondre: (p, c) => {
      const v = assurerVie(p);
      if (c === 1) { v.commune.relation = clamp(v.commune.relation - 2); return 'La commune note votre absence.'; }
      souvenir(p, 'cafetier', 'Le club a tenu un stand à la fête du village.', 3);
      const dispo = v.benevoles.filter((b) => b.motivation >= 35);
      if (dispo.length < 3) { v.commune.relation = clamp(v.commune.relation - 3); return 'Faute de bénévoles, le stand a fermé à 20 h. Pas glorieux.'; }
      for (const b of dispo.slice(0, 4)) b.motivation = clamp(b.motivation - 4);
      const gain = Math.round(300 * Math.sqrt(echelle(p)));
      mouvement(p, 'événements', gain);
      v.commune.relation = clamp(v.commune.relation + 5);
      return `Stand plein toute la soirée : ${gain} € pour le club et une commune ravie.`;
    },
    silence: (p) => { const v = assurerVie(p); v.commune.relation = clamp(v.commune.relation - 3); return 'la commune a attendu votre réponse pour rien.'; },
  },
  anciens: {
    possible: () => true,
    ecrire: (_p, rng) => ({ de: `${rng.pick(['Jojo', 'Fredo', 'Bébert', 'Mimile'])}, ancien capitaine`, objet: 'Match des anciens', texte: 'Les anciens de la grande époque voudraient rejouer un match au club, avec un barbecue après. On s’occupe de tout.', choix: ['Avec plaisir', 'Pas cette saison'] }),
    repondre: (p, c) => {
      if (c === 1) { souvenir(p, 'ancien', 'Le club n’avait pas de place pour ses anciens.', -4); return 'Ils ont rejoué ensemble, sur le terrain du voisin.'; }
      const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 4); s.noyau += 2;
      mouvement(p, 'buvette', Math.round(180 * Math.sqrt(echelle(p))));
      acquerir(p, 'plaques', 'Match des anciens');
      return 'Belle journée : des larmes, une buvette qui a bien tourné, et une photo de plus sur le mur des anciens.';
    },
  },
  sponsor: {
    possible: (p) => (p.vie?.sponsors.length ?? 0) > 0,
    ecrire: (p, rng) => {
      const s = rng.pick(p.vie!.sponsors);
      return { de: s.nom, objet: `Inauguration [${s.id}]`, texte: enPro(p) ? rng.pick(['Nous inaugurons notre nouveau siège jeudi soir. Votre présence, avec un ou deux joueurs, nous ferait plaisir.', 'Nous recevons nos plus gros clients vendredi. Un mot du président du club, et la soirée est réussie.', 'Nos deux mille employés fêtent les trente ans de l’entreprise. Ils rêvent de vous poser des questions.']) : 'Nous inaugurons notre nouveau magasin samedi. Votre présence nous ferait plaisir.', choix: ['Y aller', 'S’excuser'] };
    },
    repondre: (p, c, _rng, l) => {
      const id = /\[(.+)\]$/.exec(l.objet)?.[1];
      const s = p.vie?.sponsors.find((x) => x.id === id);
      if (c === 1) { if (s) s.fidele = false; bouger(p, 'reputation', -0.5); return 'Le sponsor comprend, mais il retient.'; }
      if (s) s.fidele = true;
      bouger(p, 'reputation', 1); bouger(p, 'abonnes', 1);
      return 'Une poignée de main, une photo, un verre : ce sponsor renouvellera sans discuter.';
    },
    silence: (p, l) => { const id = /\[(.+)\]$/.exec(l.objet)?.[1]; const s = p.vie?.sponsors.find((x) => x.id === id); if (s) s.fidele = false; return 'le sponsor s’est senti oublié.'; },
  },
  ecole: {
    possible: (p) => saisonJeunes(p) && (p.jeunes?.equipes.length ?? 0) > 0 && !aDeja(p, 'ecoleVoisine'),
    ecrire: () => ({ de: 'La directrice de l’école communale', objet: 'Initiation au football', texte: 'Nos élèves de 3e primaire aimeraient une matinée d’initiation au football. Un de vos formateurs pourrait-il venir ?', choix: ['Envoyer un formateur', 'Pas le temps'] }),
    repondre: (p, c) => {
      if (c === 1) { programmer(p, 'gardeRancune', 35); return 'L’école ira voir le club de la commune voisine.'; }
      acquerir(p, 'ecoleVoisine', 'Initiation au football');
      const n = inscrireEnfants(p, 3);
      return n ? `Matinée réussie, et la directrice veut un rendez-vous chaque mois : ${n === 1 ? 'un enfant s’inscrit' : `${n} enfants s’inscrivent`} au club.` : 'Matinée réussie, mais nos équipes sont complètes : les enfants sont sur la liste d’attente.';
    },
  },
  banc: {
    possible: (p) => {
      const m = matchRecent(p, 5);
      if (!m) return false;
      const dom = m.homeId === p.clubId;
      return (dom ? m.result.homeGoals < m.result.awayGoals : m.result.awayGoals < m.result.homeGoals);
    },
    ecrire: () => ({ de: 'Le comité provincial', objet: 'Comportement de votre banc', texte: 'L’arbitre signale des propos déplacés de votre banc lors du dernier match. Vos explications sont attendues.', choix: ['Rappeler le staff à l’ordre', 'Défendre son staff'] }),
    repondre: (p, c) => {
      if (c === 0) { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance - 2); return 'Le dossier est classé. Le staff fait la tête.'; }
      mouvement(p, 'arbitrage', -50); const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + 3); return 'Amende de 50 €, mais le vestiaire a vu que vous les défendiez.';
    },
    silence: (p) => { mouvement(p, 'arbitrage', -75); return 'faute d’explications, le comité provincial inflige 75 € d’amende.'; },
  },
  arbitre: {
    delai: 300,
    possible: (p) => niveau(p) >= 5,
    ecrire: () => ({ de: 'La commission des arbitres', objet: 'Manque d’arbitres', texte: 'La province manque d’arbitres. Chaque club est invité à présenter un candidat au cours d’arbitrage. Les clubs qui n’en présentent aucun participent aux frais.', choix: ['Convaincre un bénévole de suivre le cours', 'Payer la participation'] }),
    repondre: (p, c, rng) => {
      const v = assurerVie(p);
      if (c === 1) { const k = Math.round(120 * Math.sqrt(echelle(p))); mouvement(p, 'arbitrage', -k); return `Participation payée : ${k} €.`; }
      const b = v.benevoles.filter((x) => x.motivation >= 50 && x.role !== 'formateur');
      if (!b.length) { mouvement(p, 'arbitrage', -150); return 'Personne n’a voulu s’y coller : participation de 150 € avec la pénalité.'; }
      const choisi = rng.pick(b);
      v.benevoles = v.benevoles.filter((x) => x !== choisi);
      assurerFederation(p).arbitres++;
      return `${choisi.nom} quitte ${choisi.role === 'buvette' ? 'la buvette' : choisi.role === 'terrain' ? 'le terrain' : 'son poste'} pour le sifflet : un bénévole de moins, mais un arbitre de plus pour la fédération.`;
    },
    silence: (p) => { mouvement(p, 'arbitrage', -150); return 'aucun candidat : participation de 150 € avec la pénalité.'; },
  },
  assurance: {
    delai: 330,
    possible: () => true,
    ecrire: () => ({ de: 'Votre courtier en assurances', objet: 'Renouvellement du contrat', texte: 'La compagnie augmente la prime de l’assurance responsabilité civile et accidents du club de 12 %. Je peux chercher ailleurs, sans garantie.', choix: ['Accepter la hausse', 'Faire jouer la concurrence'] }),
    repondre: (p, c, rng) => {
      const k = Math.round(ECHELLE[niveau(p)]!.fixes * 0.012);
      if (c === 0) { mouvement(p, 'frais fixes', -k); return `Hausse acceptée : ${k} € de plus cette saison.`; }
      if (rng.chance(0.6)) { mouvement(p, 'frais fixes', Math.round(k * 0.4)); bouger(p, 'comite', 1); return `Le courtier a trouvé moins cher ailleurs : ${Math.round(k * 0.4)} € gagnés, et le trésorier vous sourit.`; }
      mouvement(p, 'frais fixes', -Math.round(k * 1.3)); return 'Rien de mieux ailleurs, et la compagnie a fait payer l’hésitation.';
    },
    silence: (p) => { const k = Math.round(ECHELLE[niveau(p)]!.fixes * 0.012); mouvement(p, 'frais fixes', -k); return `renouvellement tacite avec la hausse (${k} €).`; },
  },
  caritatif: {
    delai: 150,
    possible: (p) => assurerVie(p).benevoles.length >= 4,
    ecrire: () => ({ de: 'Une association du village', objet: 'Un match pour la bonne cause', texte: 'Nous récoltons des fonds pour la recherche contre le cancer. Le club accepterait-il d’organiser un match de gala, la recette pour nous ?', choix: ['Organiser le match', 'Proposer un don symbolique', 'Décliner'] }),
    repondre: (p, c) => {
      const v = assurerVie(p);
      if (c === 2) { souvenir(p, 'doyen', 'Le club n’a pas voulu aider l’association.', -3); return 'L’association ira voir ailleurs.'; }
      if (c === 1) { mouvement(p, 'événements', -100); souvenir(p, 'doyen', 'Le club a fait un petit geste pour l’association.', 2); return 'Don de 100 € : l’association remercie.'; }
      for (const b of v.benevoles.slice(0, 5)) b.motivation = clamp(b.motivation - 3);
      const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 4);
      v.commune.relation = clamp(v.commune.relation + 3);
      souvenir(p, 'doyen', 'Quel beau match de gala pour la bonne cause.', 6);
      mouvement(p, 'buvette', Math.round(150 * Math.sqrt(echelle(p))));
      return 'Un après-midi plein : l’association repart avec un beau chèque, la buvette a tourné.';
    },
  },
  radio: {
    delai: 330,
    possible: (p) => niveau(p) <= 7 && !aDeja(p, 'antenne'),
    ecrire: () => ({ de: 'Une radio locale', objet: 'Commenter vos matchs à domicile', texte: 'Nous aimerions commenter vos matchs à domicile en direct. Il nous faut une place en tribune et une prise électrique.', choix: ['Accepter gratuitement', 'Demander une participation'] }),
    repondre: (p, c, rng) => {
      if (c === 0) { assurerCourrier(p).reseau.abonnes += Math.round(30 * echelle(p)); const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 2); acquerir(p, 'antenne', 'Commenter vos matchs à domicile'); return 'Une table, un micro, un commentateur enroué : les anciens qui ne viennent plus suivent le club.'; }
      if (rng.chance(0.5)) { const k = Math.round(250 * Math.sqrt(echelle(p))); mouvement(p, 'sponsors', k); acquerir(p, 'antenne', 'Commenter vos matchs à domicile'); return `La radio accepte de payer ${k} € pour la saison.`; }
      bouger(p, 'abonnes', -3); bouger(p, 'supporters', -2);
      return 'La radio n’a pas de budget : elle couvrira le club voisin. Vos anciens l’écoutent quand même.';
    },
  },
};
Object.assign(MODELES, situations(programmer));
Object.assign(MODELES, cartes(programmer, CARTES));
const PRO = { ...situationsPro(programmer), ...cartes(programmer, CARTES_PRO) };
Object.assign(MODELES, PRO);
/** Sujets communs aux petits et aux grands clubs. */
const COMMUNS = new Set(['capitainePresse', 'matchTruque', 'presidentRival', 'sponsor']);
const auNiveau = (p: Partie, k: string) => (enPro(p) ? k in PRO || COMMUNS.has(k) : !(k in PRO));

/** Toutes les lettres du jeu, pour les essayer une à une dans les tests. */
export const MODELES_COURRIER: Readonly<Record<string, Modele>> = MODELES;
export const lettrePro = (k: string): boolean => k in PRO;

/** Mardi et vendredi : il peut arriver du courrier. Les lettres sans réponse expirent après trois semaines, avec leurs conséquences. */
export function courrierJour(p: Partie): void {
  const c = assurerCourrier(p);
  for (const l of c.lettres) {
    if (l.reponse !== undefined || l.resultat || addDays(l.date, 21) >= p.date) continue;
    const effet = MODELES[l.modele]?.silence?.(p, l);
    l.resultat = effet ? `Sans réponse : ${effet}` : 'Sans réponse.';
    if (effet) p.nouvelles.push({ date: p.date, type: 'club', texte: `Courrier resté sans réponse (« ${l.objet.replace(/ \[.*\]$/, '')} ») : ${effet}` });
  }
  if (c.lettres.length > 40) c.lettres = c.lettres.slice(-40);
  // Les suites arrivent à leur date, quel que soit le jour.
  for (const s of (c.suites ?? []).filter((x) => x.date <= p.date)) {
    const m = MODELES[s.modele];
    if (m) c.lettres.push({ id: c.nextId++, modele: s.modele, date: p.date, ...m.ecrire(p, Rng.fromSeed(`suite:${p.seed}:${p.date}:${s.modele}`), s.info), ...(s.origine ? { origine: s.origine } : {}) });
    if (m) noterSujet(p);
  }
  c.suites = (c.suites ?? []).filter((x) => x.date > p.date);
  const j = weekday(p.date);
  if (j !== 2 && j !== 5) return;
  const rng = Rng.fromSeed(`courrier:${p.seed}:${p.date}`);
  if (!rng.chance(p.realisme ? 0.6 : 0.4) || nonLues(p).length >= 3 || semaineChargee(p)) return;
  const ids = Object.keys(MODELES).filter((k) => auNiveau(p, k) && !MODELES[k]!.suite && MODELES[k]!.possible(p) && (!c.vus[k] || addDays(c.vus[k]!, MODELES[k]!.delai ?? 75) <= p.date));
  if (!ids.length) return;
  const k = rng.pick(ids);
  const e = MODELES[k]!.ecrire(p, rng);
  c.lettres.push({ id: c.nextId++, modele: k, date: p.date, ...e });
  c.vus[k] = p.date;
  noterSujet(p);
}

export function nonLues(p: Partie): Lettre[] {
  return (p.courrier?.lettres ?? []).filter((l) => l.reponse === undefined && !l.resultat);
}

export function repondre(p: Partie, id: number, choix: number): Resultat {
  const c = assurerCourrier(p);
  const l = c.lettres.find((x) => x.id === id);
  if (!l || l.reponse !== undefined || l.resultat) return { ok: false, texte: 'Ce courrier est déjà traité.' };
  l.reponse = choix;
  const suitesAvant = new Set(c.suites ?? []);
  const r = MODELES[l.modele]!.repondre(p, choix, Rng.fromSeed(`reponse:${p.seed}:${l.id}`), l);
  l.resultat = r;
  for (const s of c.suites ?? []) if (!suitesAvant.has(s)) s.origine = { date: p.date, objet: l.objet.replace(/ \[.*\]$/, ''), choix: l.choix[choix] ?? '' };
  return { ok: true, texte: r };
}

/* ---------- Réseaux sociaux du club ---------- */

export type Publication = 'resultat' | 'coulisses' | 'sponsors' | 'benevoles' | 'billetterie';
export const PUBLICATIONS: Record<Publication, { nom: string; effet: string }> = {
  resultat: { nom: 'Le résultat du week-end', effet: 'Plus d’abonnés après une victoire.' },
  coulisses: { nom: 'Les coulisses du club', effet: 'Les supporters se sentent proches du club.' },
  sponsors: { nom: 'Merci à nos sponsors', effet: 'Les sponsors apprécient d’être cités.' },
  benevoles: { nom: 'Appel aux bénévoles', effet: 'Le prochain appel aux bénévoles a plus de chances.' },
  billetterie: { nom: 'Venez nombreux dimanche', effet: 'Un peu plus de public au prochain match à domicile.' },
};

export function publier(p: Partie, type: Publication): Resultat {
  const c = assurerCourrier(p);
  const r = c.reseau;
  // Plusieurs publications possibles ; le même sujet deux fois en deux jours lasse.
  const parType = (r.parType ??= {});
  if (parType[type] && addDays(parType[type]!, 2) > p.date) return { ok: false, texte: 'Ce sujet vient d’être publié : variez.' };
  const recent = !!parType[type] && addDays(parType[type]!, 14) > p.date;
  parType[type] = p.date;
  const lasse = !!r.derniere && addDays(r.derniere, 1) > p.date; // trop de messages le même jour : moins d'effet
  r.derniere = p.date;
  const rng = Rng.fromSeed(`reseau:${p.seed}:${p.date}:${type}`);
  const m = p.matchs.at(-1);
  const victoire = !!m && (m.homeId === p.clubId ? m.result.homeGoals > m.result.awayGoals : m.result.awayGoals > m.result.homeGoals);
  let gain = Math.round(r.abonnes * (0.004 + rng.next() * 0.006)) + 2;
  if (lasse) gain = Math.round(gain / 2);
  let texte = '';
  if (type === 'resultat') { if (victoire) gain *= 3; texte = victoire ? 'Victoire partagée, likes en pagaille.' : 'Le résultat est publié, sans enthousiasme.'; }
  if (type === 'coulisses') { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + (recent ? 0.3 : 2)); texte = recent ? 'Encore des photos du vestiaire, si peu de temps après les dernières : les supporters les regardent à peine.' : 'Photos du vestiaire et du bar : les supporters adorent.'; }
  if (type === 'sponsors') { for (const s of p.vie?.sponsors ?? []) s.visibilite = (s.visibilite ?? 0) + 1; texte = 'Les sponsors ont partagé la publication.'; }
  if (type === 'benevoles') { const v = assurerVie(p); v.bonusAppel = p.date; texte = 'Publication partagée par les parents : lancez votre appel cette semaine.'; }
  if (type === 'billetterie') { r.billetterie = p.date; texte = 'L’événement est créé : on attend du monde dimanche.'; }
  r.abonnes += gain;
  r.publications.push({ date: p.date, type, texte });
  if (r.publications.length > 20) r.publications = r.publications.slice(-20);
  return { ok: true, texte: `${texte} (+${gain} abonnés)` };
}

/** Bonus d'affluence d'une publication « Venez nombreux » : elle vaut pour le prochain match à domicile. */
export function bonusReseau(p: Partie): number {
  return p.courrier?.reseau.billetterie ? 1.05 : 1;
}

/* ---------- Gazette locale ---------- */

export interface Gazette { date: string; une: { titre: string; texte: string }; breves: string[]; ailleurs: string[] }

/** Place du club au classement avec les seuls matchs joués avant une date (0 si aucun match joué). */
function positionAu(p: Partie, avant: string): number {
  const pts = new Map<string, [number, number, number, number]>(p.pyramid.series[p.seriesId]!.clubIds.map((id) => [id, [0, 0, 0, 0]]));
  let joues = 0;
  for (const r of p.pyramid.rounds[p.seriesId] ?? []) {
    if (r.date >= avant) continue;
    for (const [h, a, hg, ag] of r.matches) {
      if (hg < 0) continue;
      const H = pts.get(h), A = pts.get(a);
      if (!H || !A) continue;
      if (h === p.clubId || a === p.clubId) joues++;
      H[1] += hg - ag; A[1] += ag - hg; H[2] += hg; A[2] += ag;
      if (hg > ag) { H[0] += 3; H[3]++; } else if (hg < ag) { A[0] += 3; A[3]++; } else { H[0]++; A[0]++; }
    }
  }
  if (!joues) return 0;
  const tri = [...pts.entries()].sort((x, y) => y[1][0] - x[1][0] || y[1][3] - x[1][3] || y[1][1] - x[1][1] || y[1][2] - x[1][2] || x[0].localeCompare(y[0]));
  return tri.findIndex(([id]) => id === p.clubId) + 1;
}

/** La gazette du lundi, tirée de ce qui s'est passé au club et dans la série. */
export function gazette(p: Partie): Gazette | null {
  let lundi = p.date;
  while (weekday(lundi) !== 1) lundi = addDays(lundi, -1);
  const debut = addDays(lundi, -7);
  const club = p.pyramid.clubs[p.clubId]!;
  const m = [...p.matchs].reverse().find((x) => x.date >= addDays(lundi, -10) && x.date < lundi);
  const breves = p.nouvelles.filter((n) => n.date >= debut && n.date < lundi && !/^Absents|^Comité ·|^Indisponibles/.test(n.texte)).slice(-5).map((n) => n.texte);
  let une: Gazette['une'];
  if (m) {
    const dom = m.homeId === p.clubId;
    const pour = dom ? m.result.homeGoals : m.result.awayGoals, contre = dom ? m.result.awayGoals : m.result.homeGoals;
    const adv = p.pyramid.clubs[dom ? m.awayId : m.homeId]!.short;
    // Classement tel qu'il était le lundi de parution (pas celui d'aujourd'hui).
    const pos = positionAu(p, lundi);
    const ecart = pour - contre;
    const coupe = m.seriesId.startsWith('coupe:');
    const europe = !coupe && !p.pyramid.series[m.seriesId];
    const tab = m.result.penalties ? (dom ? [m.result.penalties.home, m.result.penalties.away] : [m.result.penalties.away, m.result.penalties.home]) : null;
    const qualifie = ecart > 0 || (ecart === 0 && !!tab && tab[0]! > tab[1]!);
    const titre = coupe
      ? (qualifie ? `${club.short} passe en coupe face à ${adv}` : `${club.short} sorti de la coupe par ${adv}`)
      : ecart >= 3 ? `${club.short} écrase ${adv}` : ecart > 0 ? `${club.short} s’impose face à ${adv}` : ecart === 0 ? `Partage des points entre ${club.short} et ${adv}` : ecart <= -3 ? `Lourde défaite de ${club.short}` : `${club.short} chute contre ${adv}`;
    const buteurs: string[] = [];
    for (const e of m.result.events) if (e.type === 'goal' && e.side === (dom ? 'home' : 'away')) { const j = p.players[e.playerId]; if (j) buteurs.push(j.lastName); }
    const score = `${pour}-${contre}${m.result.extraTime ? ' après prolongation' : ''}${tab ? ` (${tab[0]}-${tab[1]} aux tirs au but)` : ''}`;
    une = { titre, texte: `${score}${buteurs.length ? `, ${buteurs.length > 1 ? 'buts' : 'but'} de ${[...new Set(buteurs)].join(', ')}` : ''}.${pos && !europe ? ` Le club pointe à la ${pos === 1 ? '1re' : `${pos}e`} place${pos === 1 ? ', en tête' : ''}.` : ''}` };
  } else if (!breves.length) return null;
  else une = { titre: `Semaine calme du côté de ${club.short}`, texte: 'Pas de match, mais le club ne chôme pas.' };
  // Ailleurs dans la série : les scores de la dernière journée.
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  const r = [...rounds].reverse().find((x) => x.date >= debut && x.date < lundi);
  const ailleurs = (r?.matches ?? []).filter((x) => x[2] >= 0 && x[0] !== p.clubId && x[1] !== p.clubId).slice(0, 5)
    .map((x) => `${p.pyramid.clubs[x[0]]!.short} ${x[2]}-${x[3]} ${p.pyramid.clubs[x[1]]!.short}`);
  return { date: lundi, une, breves, ailleurs };
}
