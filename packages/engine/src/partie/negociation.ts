/**
 * Négocier en plusieurs tours : un joueur (prime à la signature), un sponsor (montant par saison), la commune
 * (subside). L'autre partie a une limite cachée et un tempérament : le dur cède peu et s'agace vite, le raisonnable
 * fait des pas, le pressé conclut vite. On propose, il contre-propose ; une offre méprisante l'agace, une dernière
 * offre (ultimatum) se prend ou se laisse.
 */
import { Rng } from '../rng.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, offresSponsors, peutPayer, retirerOffre, type Resultat } from './vie.ts';
import { assurerMercato, chancesAccord, proposer, type RoleJoueur } from './mercato.ts';
import { souvenir } from './village.ts';

export type TypeNego = 'joueur' | 'sponsor' | 'commune';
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
export function ouvrirNegoJoueur(p: Partie, playerId: string, role: RoleJoueur): Resultat & { nego?: Discussion } {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === playerId);
  const j = p.players[playerId];
  if (!c || !j) return { ok: false, texte: 'Ce joueur n’est plus sur la liste.' };
  if (c.refus) return { ok: false, texte: 'Il a déjà dit non.' };
  const chance = chancesAccord(p, playerId, role);
  const nom = `${j.firstName} ${j.lastName}`;
  if (chance < 12) { c.refus = true; return { ok: false, texte: `${nom} ne veut même pas en discuter : le projet ne l’intéresse pas.` }; }
  const unite = 60 * echelle(p);
  const reserve = chance >= 85 ? 0 : ar(((85 - chance) / 10) * unite);
  if (reserve === 0) return proposer(p, playerId, role, true);
  const rng = Rng.fromSeed(`nego-joueur:${p.seed}:${playerId}:${role}`);
  const t = styleDe(rng);
  const position = ar(reserve * (1.3 + rng.next() * 0.4) + unite);
  const n = ranger(p, {
    cle: `joueur:${playerId}`, type: 'joueur', nom, sens: 'payer', reserve, position, patience: CARACTERES_NEGO[t].patience, style: t, role, playerId,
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
  const reserve = ar(e.subside * (0.75 + v.commune.relation / 80) * (p.realisme ? 0.7 : 1));
  const t = styleDe(rng);
  const position = ar(reserve * (0.55 + rng.next() * 0.15));
  const n = ranger(p, {
    cle, type: 'commune', nom: 'L’échevin des sports', sens: 'recevoir', reserve, position, patience: CARACTERES_NEGO[t].patience, style: t,
    lignes: [{ qui: 'eux', texte: `La commune peut mettre ${eur(position)} cette saison.` }],
  });
  return { ok: true, texte: `L’échevin propose ${eur(position)}.`, nego: n };
}

/* ---------- Tours ---------- */

function conclure(p: Partie, n: Discussion, montant: number): string {
  n.fin = 'accord';
  n.montant = montant;
  if (n.type === 'joueur') {
    if (montant > 0 && !peutPayer(p, montant)) { n.fin = undefined; return `Il faut ${eur(montant)} en caisse pour la prime.`; }
    const r = proposer(p, n.playerId!, n.role!, true);
    if (!r.ok) { n.fin = undefined; return r.texte; }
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
  montant = ar(montant);
  const payer = n.sens === 'payer';
  n.lignes.push({ qui: 'vous', texte: `${ultimatum ? 'Dernière offre : ' : ''}${eur(montant)}${payer ? ' à la signature' : n.type === 'sponsor' ? ' par saison' : ''}.` });
  // Ce qu'il accepte tout de suite.
  const ok = payer ? montant >= n.reserve || montant >= n.position : montant <= n.reserve || montant <= n.position;
  if (ok) { const t = conclure(p, n, payer ? Math.min(montant, n.position) : Math.max(montant, n.position)); n.lignes.push({ qui: 'eux', texte: 'Marché conclu.' }); return { ok: n.fin === 'accord', texte: t }; }
  if (ultimatum) {
    // À prendre ou à laisser : il plie s'il est assez près de sa limite.
    const pres = payer ? montant >= n.reserve * 0.9 : montant <= n.reserve * 1.1;
    if (pres) { const t = conclure(p, n, montant); n.lignes.push({ qui: 'eux', texte: 'Bon… d’accord.' }); return { ok: n.fin === 'accord', texte: t }; }
    return { ok: false, texte: rompre(p, n, 'Dans ces conditions, non. On en reste là.') };
  }
  const vexe = payer ? montant < n.reserve * 0.5 : montant > n.reserve * 1.4;
  n.patience -= vexe ? 2 : 1;
  if (n.patience <= 0) return { ok: false, texte: rompre(p, n, vexe ? 'Vous vous moquez de moi. Au revoir.' : 'On tourne en rond. J’arrête là.') };
  const cede = CARACTERES_NEGO[n.style].cede;
  n.position = payer ? ar(Math.max(n.reserve, n.position - (n.position - n.reserve) * cede)) : ar(Math.min(n.reserve, n.position + (n.reserve - n.position) * cede));
  const t = vexe ? `C’est presque insultant. Je descends à ${eur(n.position)}, pas plus.` : n.patience === 1 ? `Dernier effort : ${eur(n.position)}. Après, c’est fini.` : `Je peux aller à ${eur(n.position)}.`;
  const tx = payer ? t : t.replace('descends', 'monte');
  n.lignes.push({ qui: 'eux', texte: tx });
  return { ok: true, texte: `${n.nom} : « ${tx} »` };
}

/** Accepter sa position actuelle. */
export function accepterPosition(p: Partie, cle: string): Resultat {
  const n = negociation(p, cle);
  if (!n) return { ok: false, texte: 'Cette discussion est terminée.' };
  n.lignes.push({ qui: 'vous', texte: 'D’accord.' });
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
