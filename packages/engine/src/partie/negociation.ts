/**
 * Négocier en plusieurs tours : un joueur (prime à la signature), un sponsor (montant par saison), la commune
 * (subside). L'autre partie a une limite cachée et un tempérament : le dur cède peu et s'agace vite, le raisonnable
 * fait des pas, le pressé conclut vite. On propose, il contre-propose ; une offre méprisante l'agace, une dernière
 * offre (ultimatum) se prend ou se laisse.
 */
import { playerAbility } from '../world/positions.ts';
import { corpsSigne } from './clinique.ts';
import { facteurSubsideCommunal } from './commune.ts';
import { Rng } from '../rng.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, offresSponsors, peutPayer, retirerOffre, type Resultat } from './vie.ts';
import { ageDe, assurerMercato, chancesAccord, proposer, sousCouleurs, tempsDeJeu, type RoleJoueur } from './mercato.ts';
import { assurerPro, attraitClub, contratDe, estPro, prolongerAux, salaireDemande, type TermesContrat } from './pro.ts';
import type { Player } from '../world/types.ts';
import { souvenir } from './village.ts';

export type TypeNego = 'joueur' | 'sponsor' | 'commune' | 'contrat';
export type StyleNego = 'dur' | 'raisonnable' | 'presse';
export const CARACTERES_NEGO: Record<StyleNego, { nom: string; cede: number; patience: number }> = {
  dur: { nom: 'dur en affaires', cede: 0.25, patience: 3 },
  raisonnable: { nom: 'raisonnable', cede: 0.45, patience: 4 },
  presse: { nom: 'pressé de conclure', cede: 0.6, patience: 2 },
};

export interface Discussion {
  cle: string; type: TypeNego; nom: string;
  /** Le club paie (joueur) ou reçoit (sponsor, commune). */
  sens: 'payer' | 'recevoir';
  /** Limite cachée : le moins qu'il accepte (payer) ou le plus qu'il donne (recevoir). */
  reserve: number;
  /** Sa position actuelle. */
  position: number;
  patience: number; style: StyleNego;
  lignes: { qui: 'vous' | 'eux'; texte: string }[];
  role?: RoleJoueur; playerId?: string;
  /** Contrat pro : position et limite sont un salaire mensuel ; durée et prime se discutent avec. */
  pro?: { termes: TermesContrat; age: number };
  fin?: 'accord' | 'rupture' | undefined; montant?: number;
}

const ar = (x: number) => Math.max(0, Math.round(x / 10) * 10);
const eur = (x: number) => `${Math.round(x).toLocaleString('fr-BE')} €`;
const echelle = (p: Partie) => Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45));

function styleDe(rng: Rng): StyleNego {
  const x = rng.next();
  return x < 0.3 ? 'dur' : x < 0.8 ? 'raisonnable' : 'presse';
}

export function negociation(p: Partie, cle: string): Discussion | undefined {
  const n = p.negociations?.[cle];
  return n && !n.fin ? n : undefined;
}

function ranger(p: Partie, n: Discussion): Discussion {
  (p.negociations ??= {})[n.cle] = n;
  return n;
}

/* ---------- Ouvrir ---------- */

/** Un joueur repéré : on discute du rôle (fixé) et d'une prime à la signature. */
/**
 * Ce que vaut une offre pour le joueur, en salaire mensuel : la prime s'étale sur la durée ; un ancien cherche la
 * sécurité d'un long contrat, un jeune ne veut pas se lier trop longtemps.
 */
export function valeurOffre(t: TermesContrat, age: number): number {
  const duree = age >= 30 ? [0.88, 1, 1.06, 1.08][t.annees - 1]! : age <= 23 ? [0.97, 1, 0.98, 0.94][t.annees - 1]! : [0.93, 1, 1.03, 1.02][t.annees - 1]!;
  return (t.salaire + t.prime / (12 * t.annees)) * duree;
}

const cent = (x: number) => Math.max(0, Math.round(x / 100) * 100);
const SMIG_PRO = 1_900;

function ouvrirPro(p: Partie, j: Player, type: 'joueur' | 'contrat', chance: number, demande: number, role?: RoleJoueur): Resultat & { nego?: Discussion } {
  const nom = `${j.firstName} ${j.lastName}`;
  const cle = `${type}:${j.id}`;
  const rng = Rng.fromSeed(`nego-pro:${p.seed}:${cle}:${p.date.slice(0, 7)}`);
  const style = styleDe(rng);
  // Peu tenté, il se fait payer ; motivé, il fait un geste.
  const reserve = Math.max(SMIG_PRO, cent(demande * Math.max(0.9, Math.min(1.25, 1 + (65 - chance) / 200))));
  const position = cent(reserve * (1.12 + rng.next() * 0.18));
  const avant = p.negociations?.[cle];
  const patience = avant && avant.fin !== 'accord' ? Math.max(1, avant.patience) : CARACTERES_NEGO[style].patience;
  const age = ageDe(j, p.date);
  const n = ranger(p, {
    cle, type, nom, sens: 'payer', reserve, position, patience, style, playerId: j.id, ...(role ? { role } : {}),
    pro: { termes: { salaire: position, annees: 2, prime: 0 }, age },
    lignes: [{ qui: 'eux', texte: `Mon agent demande ${eur(position)} par mois.${age >= 30 ? ' À mon âge, je cherche un contrat long.' : age <= 23 ? ' Et je ne veux pas me lier trop longtemps.' : ''}` }],
  });
  return { ok: true, texte: `${nom} demande ${eur(position)} par mois.`, nego: n };
}

/** Prolonger un joueur pro : salaire, durée et prime se négocient (contrat qui finit dans l'année). */
export function ouvrirNegoContrat(p: Partie, playerId: string): Resultat & { nego?: Discussion } {
  const j = p.players[playerId];
  const c = contratDe(p, playerId);
  if (!j || !c || !(p.squads[p.clubId] ?? []).includes(playerId)) return { ok: false, texte: 'Pas de contrat à prolonger.' };
  const enCours = negociation(p, `contrat:${playerId}`);
  if (enCours) return { ok: true, texte: 'La discussion est en cours.', nego: enCours };
  if (c.fin > `${p.pyramid.year + 1}-06-30`) return { ok: false, texte: 'Son contrat court encore plus d’un an.' };
  const pr = assurerPro(p);
  if (pr.tentatives[playerId]?.slice(0, 7) === p.date.slice(0, 7)) return { ok: false, texte: 'Son agent ne reviendra pas à la table avant le mois prochain.' };
  const chance = 55 + (j.morale - 50) / 2 + tempsDeJeu(p, playerId) * 25 - Math.max(0, playerAbility(j) - attraitClub(p) - 0.5) * 20;
  return ouvrirPro(p, j, 'contrat', chance, Math.max(c.salaire, salaireDemande(p, j)));
}

/** Offre de contrat pro : salaire mensuel, durée (1 à 4 saisons) et prime à la signature. */
export function proposerContrat(p: Partie, cle: string, offre: TermesContrat, ultimatum = false): Resultat {
  const n = negociation(p, cle);
  if (!n?.pro) return { ok: false, texte: 'Cette discussion est terminée.' };
  const t: TermesContrat = { salaire: Math.max(SMIG_PRO, cent(offre.salaire)), annees: Math.max(1, Math.min(4, Math.round(offre.annees))), prime: cent(offre.prime) };
  n.pro.termes = t;
  n.lignes.push({ qui: 'vous', texte: `${ultimatum ? 'Dernière offre : ' : ''}${eur(t.salaire)} par mois, ${t.annees} an${t.annees > 1 ? 's' : ''}${t.prime ? `, ${eur(t.prime)} à la signature` : ''}.` });
  return repondreOffrePayee(p, n, valeurOffre(t, n.pro.age), ultimatum);
}

export function ouvrirNegoJoueur(p: Partie, playerId: string, role: RoleJoueur): Resultat & { nego?: Discussion } {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === playerId);
  const j = p.players[playerId];
  if (!c || !j) return { ok: false, texte: 'Ce joueur n’est plus sur la liste.' };
  if (c.refus) return { ok: false, texte: 'Il a déjà dit non.' };
  c.suivi = p.date;
  const attente = sousCouleurs(p, c);
  if (attente) return { ok: false, texte: attente };
  const chance = chancesAccord(p, playerId, role);
  const nom = `${j.firstName} ${j.lastName}`;
  if (chance < 12) { c.refus = true; return { ok: false, texte: `${nom} ne veut même pas en discuter : il vise plus haut.` }; }
  if (estPro(p)) return ouvrirPro(p, j, 'joueur', chance, salaireDemande(p, j), role);
  const unite = 60 * echelle(p);
  const reserve = chance >= 85 ? 0 : ar(((85 - chance) / 10) * unite);
  if (reserve === 0) { const r = proposer(p, playerId, role, true); if (r.ok) corpsSigne(p, playerId); return r; }
  const rng = Rng.fromSeed(`nego-joueur:${p.seed}:${playerId}:${role}`);
  const t = styleDe(rng);
  const position = ar(reserve * (1.3 + rng.next() * 0.4) + unite);
  // On revient à une table quittée plus tôt : il n'a pas oublié ce qui s'est dit.
  const avant = p.negociations?.[`joueur:${playerId}`];
  const n = ranger(p, {
    cle: `joueur:${playerId}`, type: 'joueur', nom, sens: 'payer', reserve, position, patience: avant ? Math.max(1, avant.patience) : CARACTERES_NEGO[t].patience, style: t, role, playerId,
    lignes: [{ qui: 'eux', texte: `Je viens comme ${role}, mais je veux une prime à la signature de ${eur(position)}.` }],
  });
  return { ok: true, texte: `${nom} est intéressé et demande ${eur(position)} à la signature.`, nego: n };
}

/** L'offre de sponsor en cours devient une négociation. */
export function ouvrirNegoSponsor(p: Partie): Discussion | undefined {
  const o = assurerVie(p).offre;
  if (!o) return undefined;
  const cle = `sponsor:${o.nom}`;
  const deja = p.negociations?.[cle];
  if (deja && !deja.fin) return deja;
  const rng = Rng.fromSeed(`nego-sponsor:${p.seed}:${o.nom}`);
  const t = styleDe(rng);
  return ranger(p, {
    cle, type: 'sponsor', nom: o.nom, sens: 'recevoir', reserve: o.plafond ?? o.montant, position: o.montant, patience: CARACTERES_NEGO[t].patience, style: t,
    lignes: [{ qui: 'eux', texte: o.renouvelle ? `Notre contrat finit en juin. Je peux continuer à ${eur(o.montant)} par saison.` : `Je vous propose ${eur(o.montant)} par saison.` }],
  });
}

/** Demander un subside à l'échevin : il annonce ce que la commune peut faire, on discute. */
export function ouvrirNegoSubside(p: Partie): Resultat & { nego?: Discussion } {
  const v = assurerVie(p);
  if (v.commune.subsideDemande === p.pyramid.year) return { ok: false, texte: 'La commune a déjà examiné votre demande cette saison.' };
  const cle = `commune:${p.pyramid.year}`;
  const deja = negociation(p, cle);
  if (deja) return { ok: true, texte: 'La discussion avec l’échevin est en cours.', nego: deja };
  const rng = Rng.fromSeed(`nego-commune:${p.seed}:${p.pyramid.year}`);
  const e = ECHELLE[niveau(p)]!;
  if (!rng.chance(0.25 + v.commune.relation / 120)) {
    v.commune.subsideDemande = p.pyramid.year;
    v.commune.relation = Math.max(0, v.commune.relation - 3);
    souvenir(p, 'echevin', 'Une demande de subside refusée', 0);
    return { ok: false, texte: 'L’échevin vous écoute, mais le budget communal est bouclé. Rien cette année.' };
  }
  const reserve = ar(e.subside * facteurSubsideCommunal(p) * (0.75 + v.commune.relation / 80) * (p.realisme ? 0.7 : 1));
  const t = styleDe(rng);
  const position = ar(reserve * (0.55 + rng.next() * 0.15));
  const n = ranger(p, {
    cle, type: 'commune', nom: 'L’échevin des sports', sens: 'recevoir', reserve, position, patience: CARACTERES_NEGO[t].patience, style: t,
    lignes: [{ qui: 'eux', texte: `La commune peut mettre ${eur(position)} cette saison.` }],
  });
  return { ok: true, texte: `L’échevin propose ${eur(position)}.`, nego: n };
}

/** Risque (0 à 0,5) qu'un joueur peu intéressé par le club refuse même si la prime lui convient. */
export function risqueRefus(p: Partie, playerId: string, role: RoleJoueur): number {
  return Math.max(0, Math.min(0.5, (60 - chancesAccord(p, playerId, role)) / 90));
}

/** Son intérêt pour le club, en mots. */
export function interet(p: Partie, playerId: string, role: RoleJoueur): string {
  const c = chancesAccord(p, playerId, role);
  return c >= 85 ? 'il a envie de venir' : c >= 60 ? 'intéressé' : c >= 35 ? 'hésitant : il peut refuser même bien payé' : c >= 12 ? 'peu intéressé : il refusera souvent' : 'pas intéressé';
}

/* ---------- Tours ---------- */

function conclure(p: Partie, n: Discussion, montant: number): string {
  n.fin = 'accord';
  n.montant = montant;
  if (n.type === 'contrat') {
    const r = prolongerAux(p, n.playerId!, n.pro!.termes);
    if (!r.ok) n.fin = undefined;
    return r.texte;
  }
  if (n.type === 'joueur') {
    // L'argent ne suffit pas toujours : au moment de signer, un joueur peu tenté par le projet peut reculer.
    const hesite = risqueRefus(p, n.playerId!, n.role!) * (montant >= n.reserve * 1.5 ? 0.6 : 1);
    if (Rng.fromSeed(`hesite:${p.seed}:${n.playerId}`).chance(hesite)) {
      n.fin = undefined;
      return rompre(p, n, 'Merci pour l’offre, mais j’ai réfléchi : ce n’est pas une question d’argent. Je ne viens pas.');
    }
    if (n.pro) {
      const r = proposer(p, n.playerId!, n.role!, true, n.pro.termes);
      if (!r.ok) { n.fin = undefined; return r.texte; }
      corpsSigne(p, n.playerId!);
      if (n.pro.termes.prime > 0) mouvement(p, 'transferts', -n.pro.termes.prime);
      return r.texte;
    }
    if (montant > 0 && !peutPayer(p, montant)) { n.fin = undefined; return `Il faut ${eur(montant)} en caisse pour la prime.`; }
    const r = proposer(p, n.playerId!, n.role!, true);
    if (!r.ok) { n.fin = undefined; return r.texte; }
    corpsSigne(p, n.playerId!);
    if (montant > 0) mouvement(p, 'transferts', -montant);
    return `${r.texte}${montant > 0 ? ` Prime à la signature : ${eur(montant)}.` : ''}`;
  }
  if (n.type === 'sponsor') {
    const o = offresSponsors(p).find((x) => x.nom === n.nom);
    if (o) { o.montant = montant; o.plafond = montant; }
    return `Accord à ${eur(montant)} par saison : reste à signer.`;
  }
  const v = assurerVie(p);
  v.commune.subsideDemande = p.pyramid.year;
  mouvement(p, 'subsides', montant);
  souvenir(p, 'echevin', `Un subside de ${eur(montant)} accordé au club`, 0);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `La commune accorde un subside de ${eur(montant)}.` });
  return `La commune accorde ${eur(montant)} au club.`;
}

function rompre(p: Partie, n: Discussion, texte: string): string {
  n.fin = 'rupture';
  n.lignes.push({ qui: 'eux', texte });
  if (n.type === 'contrat') { assurerPro(p).tentatives[n.playerId!] = p.date; const j = p.players[n.playerId!]; if (j) j.morale = Math.max(0, j.morale - 3); }
  if (n.type === 'joueur') { const c = assurerMercato(p).candidats.find((x) => x.playerId === n.playerId); if (c) c.refus = true; }
  if (n.type === 'sponsor') retirerOffre(p, n.nom);
  if (n.type === 'commune') { const v = assurerVie(p); v.commune.subsideDemande = p.pyramid.year; v.commune.relation = Math.max(0, v.commune.relation - 4); souvenir(p, 'echevin', 'Une négociation de subside qui a mal tourné', -3); }
  return `${n.nom} : « ${texte} »`;
}

/**
 * Faire une proposition. Pour un joueur : la prime offerte ; pour un sponsor ou la commune : le montant demandé.
 * `ultimatum` : à prendre ou à laisser.
 */
export function proposerMontant(p: Partie, cle: string, montant: number, ultimatum = false): Resultat {
  const n = negociation(p, cle);
  if (!n) return { ok: false, texte: 'Cette discussion est terminée.' };
  if (n.pro) return proposerContrat(p, cle, { ...n.pro.termes, salaire: montant }, ultimatum);
  montant = ar(montant);
  const payer = n.sens === 'payer';
  n.lignes.push({ qui: 'vous', texte: `${ultimatum ? 'Dernière offre : ' : ''}${eur(montant)}${payer ? ' à la signature' : n.type === 'sponsor' ? ' par saison' : ''}.` });
  return repondreOffrePayee(p, n, montant, ultimatum);
}

/** Sa réponse à une offre (`montant` : ce qu'elle vaut pour lui). */
function repondreOffrePayee(p: Partie, n: Discussion, montant: number, ultimatum: boolean): Resultat {
  const payer = n.sens === 'payer';
  const scelle = (final: number, mot: string): Resultat => {
    const t = conclure(p, n, final);
    if ((n.fin as string | undefined) === 'accord') n.lignes.push({ qui: 'eux', texte: mot });
    return { ok: (n.fin as string | undefined) === 'accord', texte: t };
  };
  // Ce qu'il accepte tout de suite.
  const ok = payer ? montant >= n.reserve || montant >= n.position : montant <= n.reserve || montant <= n.position;
  if (ok) return scelle(payer ? Math.min(montant, n.position) : Math.max(montant, n.position), 'Marché conclu.');
  if (ultimatum) {
    // À prendre ou à laisser : il plie s'il est assez près de sa limite.
    const pres = payer ? montant >= n.reserve * 0.9 : montant <= n.reserve * 1.1;
    if (pres) return scelle(montant, 'Bon… d’accord.');
    return { ok: false, texte: rompre(p, n, 'Dans ces conditions, non. On en reste là.') };
  }
  const vexe = payer ? montant < n.reserve * (n.pro ? 0.7 : 0.5) : montant > n.reserve * 1.4;
  n.patience -= vexe ? 2 : 1;
  if (n.patience <= 0) return { ok: false, texte: rompre(p, n, vexe ? 'Vous vous moquez de moi. Au revoir.' : 'On tourne en rond. J’arrête là.') };
  const cede = CARACTERES_NEGO[n.style].cede;
  const mois = n.pro ? ' par mois' : '';
  n.position = payer ? (n.pro ? cent : ar)(Math.max(n.reserve, n.position - (n.position - n.reserve) * cede)) : ar(Math.min(n.reserve, n.position + (n.reserve - n.position) * cede));
  const t = vexe ? `C’est presque insultant. Je descends à ${eur(n.position)}${mois}, pas moins.` : n.patience === 1 ? `Dernier effort : ${eur(n.position)}${mois}. Après, c’est fini.` : `Je peux aller à ${eur(n.position)}${mois}.`;
  const tx = payer ? t : t.replace('descends', 'monte').replace('pas moins', 'pas plus');
  n.lignes.push({ qui: 'eux', texte: tx });
  return { ok: true, texte: `${n.nom} : « ${tx} »` };
}

/** Accepter sa position actuelle. */
export function accepterPosition(p: Partie, cle: string): Resultat {
  const n = negociation(p, cle);
  if (!n) return { ok: false, texte: 'Cette discussion est terminée.' };
  n.lignes.push({ qui: 'vous', texte: 'D’accord.' });
  if (n.pro) n.pro.termes = { salaire: n.position, annees: 2, prime: 0 };
  const t = conclure(p, n, n.position);
  return { ok: n.fin === 'accord', texte: t };
}

/** Quitter la table. */
export function quitterNego(p: Partie, cle: string): Resultat {
  const n = negociation(p, cle);
  if (!n) return { ok: false, texte: 'Cette discussion est terminée.' };
  n.fin = 'rupture';
  if (n.type === 'sponsor') retirerOffre(p, n.nom);
  if (n.type === 'commune') assurerVie(p).commune.subsideDemande = p.pyramid.year;
  return { ok: true, texte: `Vous mettez fin à la discussion avec ${n.nom}.` };
}
