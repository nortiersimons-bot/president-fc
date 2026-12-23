/**
 * La commune et le terrain : élections communales (deuxième dimanche d'octobre, tous les six ans : 2030, 2036…),
 * bail emphytéotique (droit réel sur le terrain, utile pour porter seul un dossier de subside), cohabitation avec un
 * autre occupant, drainage du terrain, économies d'énergie, et proposition de fusion d'un club voisin.
 * Délais propres à chaque cible : une mesure d'énergie par type, un soutien par candidat.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { generatePlayer } from '../world/generate.ts';
import type { Position } from '../world/types.ts';
import { arrive } from './benevoles.ts';
import { EFFECTIF_MAX, distance } from './mercato.ts';
import { totalEnfants } from './jeunes.ts';
import { rendementSolaire } from './protege.ts';
import { assurerStade, FICHES, projetsEnCours, type Installation } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import { assurerVillage, souvenir } from './village.ts';

export type MesureEnergie = 'douches' | 'led' | 'solaire' | 'pac';

export const MESURES: Record<MesureEnergie, { nom: string; texte: string; cout: number; economie: number; subsidiable: boolean }> = {
  douches: { nom: 'Minuteries et pommeaux économes', texte: 'Les douches ne coulent plus pendant une heure après le match.', cout: 600, economie: 0.1, subsidiable: false },
  led: { nom: 'Éclairage LED du terrain', texte: 'Deux à trois fois moins de courant que les vieux projecteurs.', cout: 28_000, economie: 0.3, subsidiable: true },
  solaire: { nom: 'Panneaux solaires sur la buvette', texte: 'Le courant de la journée est produit sur place.', cout: 9_000, economie: 0.2, subsidiable: false },
  pac: { nom: 'Pompe à chaleur pour l’eau chaude', texte: 'Remplace la vieille chaudière au mazout des vestiaires.', cout: 11_000, economie: 0.15, subsidiable: false },
};
export const MESURES_ENERGIE = Object.keys(MESURES) as MesureEnergie[];

/** Part de l'énergie dans les frais fixes d'un club amateur (éclairage, eau chaude, chauffage du clubhouse). */
const PART_ENERGIE = 0.35;

export interface CandidatElection { nom: string; sortant: boolean; promesse: string }

export interface Commune {
  bail: { type: 'convention' | 'emphyteose'; fin?: number };
  drainage?: number;
  energie: Partial<Record<MesureEnergie, string>>;
  cohabitation?: { qui: string; loyer: number; jusqua: string };
  demandeCohabitation?: { qui: string; loyer: number; expire: string };
  election?: { annee: number; candidats: CandidatElection[]; soutien?: number; resultat?: number; /** L'élu a-t-il tenu sa promesse ? (réglé au printemps suivant) */ tenue?: boolean };
  /** Promesse tenue qui dure jusqu'aux élections suivantes. */
  mandat?: { promesse: string; jusqua: number };
  /** Hall omnisports de la commune : date d'ouverture. */
  hall?: string;
  /** Le terrain annexe est vendu : tout se passe sur le terrain principal. */
  annexeVendue?: boolean;
  fusion?: { clubId: string; nom: string; expire: string; acceptee?: boolean };
  fusionsVues?: number;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function assurerCommune(p: Partie): Commune {
  p.commune ??= { bail: { type: 'convention' }, energie: {} };
  return p.commune;
}

/** Le club peut-il porter seul un dossier de subside (droit réel sur le terrain) ? */
export function emphyteose(p: Partie): boolean {
  return p.commune?.bail.type === 'emphyteose';
}

/** Facteur sur les frais fixes : les économies d'énergie (clubs amateurs). */
export function facteurEnergie(p: Partie): number {
  const c = p.commune;
  if (!c || niveau(p) <= 2) return 1;
  let eco = 0;
  for (const m of MESURES_ENERGIE) if (c.energie[m]) eco += MESURES[m].economie * (m === 'solaire' ? rendementSolaire(p) : 1);
  return 1 - PART_ENERGIE * Math.min(0.7, eco);
}

/** Terrain drainé : moins de matchs remis l'hiver. */
export function facteurDrainage(p: Partie): number {
  return p.commune?.drainage ? 0.35 : 1;
}

/* ---------------------------------------------------------------- bail */

export const COUT_EMPHYTEOSE = 1_800;

export function demanderEmphyteose(p: Partie): Resultat {
  const c = assurerCommune(p);
  if (c.bail.type === 'emphyteose') return { ok: false, texte: 'Le club a déjà un bail emphytéotique.' };
  const v = assurerVie(p);
  if (v.commune.relation < 55) return { ok: false, texte: 'Le collège communal ne confiera pas son terrain pour trente ans à un club avec qui la relation est tiède.' };
  if (!peutPayer(p, COUT_EMPHYTEOSE)) return { ok: false, texte: `Il faut ${COUT_EMPHYTEOSE.toLocaleString('fr-BE')} € pour l’acte chez le notaire.` };
  mouvement(p, 'frais fixes', -COUT_EMPHYTEOSE);
  c.bail = { type: 'emphyteose', fin: p.pyramid.year + 30 };
  souvenir(p, 'echevin', 'Un bail de trente ans signé avec le club', 4);
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'Bail emphytéotique signé : le club a le terrain pour trente ans.' });
  return { ok: true, texte: 'Bail emphytéotique de trente ans signé chez le notaire. Le club peut désormais porter seul ses dossiers de subsides.' };
}

/* ---------------------------------------------------------------- drainage et énergie */

export function coutDrainage(p: Partie): { cout: number; subside: number } {
  const cout = 35_000;
  const porte = emphyteose(p) || assurerVie(p).commune.relation >= 45;
  return { cout, subside: porte ? Math.round(cout * 0.5) : 0 };
}

export function drainer(p: Partie): Resultat {
  const c = assurerCommune(p);
  if (c.drainage) return { ok: false, texte: 'Le terrain est déjà drainé.' };
  if (assurerStade(p).installations.terrain.niveau >= 2) return { ok: false, texte: 'Un synthétique n’a pas besoin de drainage.' };
  const { cout, subside } = coutDrainage(p);
  if (!peutPayer(p, cout - subside)) return { ok: false, texte: `Il faut ${(cout - subside).toLocaleString('fr-BE')} € en caisse.` };
  mouvement(p, 'travaux', -(cout - subside));
  c.drainage = p.pyramid.year;
  const t = assurerStade(p).installations.terrain;
  t.etat = clamp(t.etat + 15);
  return { ok: true, texte: `Terrain drainé${subside ? ` (subside de ${subside.toLocaleString('fr-BE')} €)` : ''} : l’eau s’évacue, moins de matchs remis l’hiver.` };
}

export function coutMesure(p: Partie, m: MesureEnergie): number {
  const f = MESURES[m];
  const porte = emphyteose(p) || assurerVie(p).commune.relation >= 45;
  return f.subsidiable && porte ? Math.round(f.cout * 0.5) : f.cout;
}

export function investirEnergie(p: Partie, m: MesureEnergie): Resultat {
  const c = assurerCommune(p);
  if (c.energie[m]) return { ok: false, texte: 'C’est déjà fait.' };
  const cout = coutMesure(p, m);
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout.toLocaleString('fr-BE')} € en caisse.` };
  mouvement(p, 'travaux', -cout);
  c.energie[m] = p.date;
  return { ok: true, texte: `${MESURES[m].nom} : c’est installé. La facture d’énergie baisse.` };
}

/** Économie annuelle estimée d'une mesure (pour l'affichage). */
export function economieAnnuelle(p: Partie, m: MesureEnergie): number {
  const fixes = ({ 9: 7_200, 8: 8_600, 7: 9_500, 6: 15_500, 5: 21_000, 4: 74_000, 3: 105_000 } as Record<number, number>)[niveau(p)] ?? 0;
  return Math.round(fixes * PART_ENERGIE * MESURES[m].economie / 10) * 10;
}

/* ---------------------------------------------------------------- cohabitation */

const OCCUPANTS = ['l’école communale (cours de gym)', 'un club de rugby sans terrain', 'un club voisin dont le terrain est en travaux', 'une équipe de football américain', 'un club de jeunes du quartier'];

export function repondreCohabitation(p: Partie, accepter: boolean): Resultat {
  const c = assurerCommune(p);
  const d = c.demandeCohabitation;
  if (!d) return { ok: false, texte: 'Plus de demande en cours.' };
  delete c.demandeCohabitation;
  const v = assurerVie(p);
  if (accepter) {
    c.cohabitation = { qui: d.qui, loyer: d.loyer, jusqua: `${p.pyramid.year + 1}-06-30` };
    v.commune.relation = clamp(v.commune.relation + 8);
    souvenir(p, 'echevin', 'Le club a accepté de partager son terrain', 4);
    return { ok: true, texte: `Vous partagez le terrain avec ${d.qui} cette saison : ${d.loyer} € par mois, mais la pelouse va souffrir.` };
  }
  v.commune.relation = clamp(v.commune.relation - (c.bail.type === 'convention' ? 12 : 5));
  souvenir(p, 'echevin', 'Le club a refusé de partager le terrain', -5);
  return { ok: true, texte: c.bail.type === 'convention' ? 'Refus : l’échevin rappelle sèchement que le terrain appartient à la commune.' : 'Refus : avec le bail emphytéotique, la commune ne peut rien imposer, mais elle s’en souviendra.' };
}

/* ---------------------------------------------------------------- élections */

/** Année des prochaines élections communales (2030, puis tous les six ans). */
export function anneeElection(annee: number): number {
  return annee <= 2030 ? 2030 : 2030 + Math.ceil((annee - 2030) / 6) * 6;
}

/** Deuxième dimanche d'octobre. */
export function dateElection(annee: number): string {
  let d = `${annee}-10-01`;
  while (weekday(d) !== 0) d = addDays(d, 1);
  return addDays(d, 7);
}

const PROMESSES = ['un nouveau synthétique', 'la rénovation des vestiaires', 'doubler les subsides aux clubs', 'un hall omnisports', 'la gratuité du terrain pour les jeunes', 'des économies partout, sport compris'];

function preparerElection(p: Partie): void {
  const c = assurerCommune(p);
  const an = Number(p.date.slice(0, 4));
  if (an !== anneeElection(an) || c.election?.annee === an) return;
  const rng = Rng.fromSeed(`election:${p.seed}:${an}`);
  const ech = assurerVillage(p).habitants.echevin;
  const NOMS = ['Véronique Dethier', 'Olivier Gilson', 'Sophie Marchal', 'Benoît Lemaire', 'Nathalie Fiévet', 'Xavier Collin'];
  c.election = {
    annee: an,
    candidats: [
      { nom: ech.nom, sortant: true, promesse: rng.pick(PROMESSES) },
      { nom: rng.pick(NOMS), sortant: false, promesse: rng.pick(PROMESSES) },
    ],
  };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Élections communales le ${dateElection(an).split('-').reverse().join('/')} : les candidats viennent à la buvette (Club › Commune).` });
}

/** Soutenir un candidat (affiche à la buvette, mot dans la gazette du club) ou rester neutre (index -1). */
export function soutenirCandidat(p: Partie, index: number): Resultat {
  const e = assurerCommune(p).election;
  if (!e || e.resultat != null) return { ok: false, texte: 'Pas de campagne en cours.' };
  if (e.soutien != null) return { ok: false, texte: 'Le club a déjà pris position.' };
  e.soutien = index;
  if (index < 0) return { ok: true, texte: 'Le club reste neutre : personne ne pourra vous le reprocher, personne ne vous devra rien.' };
  const cand = e.candidats[index]!;
  const s = assurerSupporters(p);
  s.humeur = clamp(s.humeur - 2);
  return { ok: true, texte: `Le club soutient ${cand.nom} (promesse : ${cand.promesse}). Certains membres n’aiment pas qu’on fasse de la politique.` };
}

function jourElection(p: Partie): void {
  const c = assurerCommune(p);
  const e = c.election;
  if (!e || e.resultat != null || p.date !== dateElection(e.annee)) return;
  const rng = Rng.fromSeed(`vote:${p.seed}:${e.annee}`);
  const v = assurerVie(p);
  // Le poids du club : ses membres, ses supporters, ses familles.
  const poids = Math.min(0.12, (assurerSupporters(p).noyau + (p.jeunes?.equipes.length ?? 0) * 25) / 4000);
  let pSortant = 0.55;
  if (e.soutien === 0) pSortant += poids;
  if (e.soutien === 1) pSortant -= poids;
  e.resultat = rng.chance(pSortant) ? 0 : 1;
  const elu = e.candidats[e.resultat]!;
  const ech = assurerVillage(p).habitants.echevin;
  let txt = `${elu.nom} ${elu.sortant ? 'est reconduit' : 'devient échevin des sports'}.`;
  if (!elu.sortant) { ech.nom = elu.nom; ech.souvenirs = []; ech.relation = 50; v.commune.relation = Math.round((v.commune.relation + 50) / 2); }
  if (e.soutien === e.resultat) { v.commune.relation = clamp(v.commune.relation + 15); ech.relation = clamp(ech.relation + 15); txt += ' Le club l’a soutenu : il s’en souviendra.'; }
  else if (e.soutien != null && e.soutien >= 0) { v.commune.relation = clamp(v.commune.relation - 18); ech.relation = clamp(ech.relation - 18); txt += ' Le club avait soutenu l’autre camp : les années qui viennent seront froides.'; }
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Élections communales : ${txt}` });
}

/** L'élu tient-il parole ? Bien plus souvent quand le club l'a soutenu. */
export function tenirPromesseElectorale(p: Partie, e: NonNullable<Commune['election']>): boolean {
  return Rng.fromSeed(`promesse:${p.seed}:${e.annee}`).chance(e.soutien === e.resultat ? 0.66 : 0.25);
}

/** Ce que la promesse tenue change aux subsides de la commune, jusqu'aux élections suivantes. */
export function facteurSubsideCommunal(p: Partie): number {
  const m = p.commune?.mandat;
  if (!m || p.date >= dateElection(m.jusqua)) return 1;
  return m.promesse === 'doubler les subsides aux clubs' ? 2 : m.promesse.startsWith('des économies') ? 0.6 : 1;
}

/** La commune rénove à ses frais ; si l'installation est déjà au meilleur niveau, elle la remet à neuf. */
function chantierCommunal(p: Partie, i: Installation): void {
  const e = assurerStade(p).installations[i];
  if (e.niveau >= 2) { e.etat = 100; return; }
  const liste = projetsEnCours(p);
  const k = liste.findIndex((x) => x.installation === i);
  if (k >= 0 && liste[k]!.etape === 'travaux') { e.etat = 100; return; }
  if (k >= 0) liste.splice(k, 1);
  const cout = FICHES[i].couts.slice(e.niveau).reduce((a, x) => a + x, 0);
  liste.push({ installation: i, niveauVise: 2, cout, subside: 0, partCommune: cout, partClub: 0, etape: 'travaux', fin: addDays(p.date, FICHES[i].durees[1]!) });
}

/** Le printemps qui suit l'élection : la promesse est tenue, ou oubliée. */
function reglerPromesse(p: Partie): void {
  const c = assurerCommune(p);
  const e = c.election;
  if (!e || e.resultat == null || e.tenue !== undefined || p.date < `${e.annee + 1}-03-01`) return;
  const elu = e.candidats[e.resultat]!;
  const promesse = elu.promesse;
  const eco = promesse.startsWith('des économies');
  e.tenue = tenirPromesseElectorale(p, e);
  const dire = (texte: string) => p.nouvelles.push({ date: p.date, type: 'club', texte });
  if (!e.tenue) { dire(eco ? `${elu.nom} n’applique pas sa promesse d’économies : le sport garde son budget.` : `${elu.nom} n’a pas tenu sa promesse : ${promesse}, ce ne sera pas pour cette fois.`); return; }
  const tient = `${elu.nom} tient sa promesse`;
  switch (promesse) {
    case 'un nouveau synthétique': chantierCommunal(p, 'terrain'); dire(`${tient} : la commune s’occupe du terrain, à ses frais.`); return;
    case 'la rénovation des vestiaires': chantierCommunal(p, 'vestiaires'); dire(`${tient} : la commune s’occupe des vestiaires, à ses frais.`); return;
    case 'un hall omnisports': c.hall = `${e.annee + 2}-09-01`; dire(`${tient} : le hall omnisports est voté. Dès septembre ${e.annee + 2}, plus d’entraînement annulé l’hiver.`); return;
    default:
      c.mandat = { promesse, jusqua: e.annee + 6 };
      dire(eco ? `${tient} : la commune coupe dans les subsides, sport compris.` : promesse.startsWith('la gratuité') ? `${tient} : le terrain est gratuit pour les jeunes, la commune rembourse chaque rentrée.` : `${tient} : les subsides aux clubs doublent jusqu’aux prochaines élections.`);
  }
}

/* ---------------------------------------------------------------- fusion */

export function repondreFusion(p: Partie, accepter: boolean): Resultat {
  const c = assurerCommune(p);
  const f = c.fusion;
  if (!f || f.acceptee != null) return { ok: false, texte: 'Plus de proposition en cours.' };
  if (!accepter) { delete c.fusion; return { ok: true, texte: `Vous déclinez la fusion avec ${f.nom}.` }; }
  f.acceptee = true;
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Fusion avec ${f.nom} acceptée : elle prendra effet au 1er juillet.` });
  return { ok: true, texte: `Accord de fusion avec ${f.nom}, à déposer à la fédération : effet au 1er juillet. Il quitte le championnat ; ses meilleurs joueurs, ses bénévoles et une partie de ses membres rejoignent le club.` };
}

function proposerFusion(p: Partie): void {
  const c = assurerCommune(p);
  if (p.date.slice(5) !== '03-01' || c.fusion || niveau(p) < 4 || c.fusionsVues === p.pyramid.year) return;
  c.fusionsVues = p.pyramid.year;
  const rng = Rng.fromSeed(`fusion:${p.seed}:${p.pyramid.year}`);
  if (!rng.chance(0.15)) return;
  const l = niveau(p);
  const voisins: string[] = [];
  for (const s of Object.values(p.pyramid.series)) if (s.level >= l && s.level <= l + 1) for (const id of s.clubIds) if (id !== p.clubId && !p.pyramid.clubs[id]?.reserveOf) voisins.push(id);
  const proches = voisins.sort((a, b) => distance(p, p.clubId, a) - distance(p, p.clubId, b)).slice(0, 8);
  if (!proches.length) return;
  const id = rng.pick(proches);
  const nom = p.pyramid.clubs[id]!.name;
  c.fusion = { clubId: id, nom, expire: addDays(p.date, 45) };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${nom}, à bout de souffle (plus assez de bénévoles), propose une fusion. Réponse avant mi-avril.` });
}

/** Le 1er juillet : les deux clubs n'en font plus qu'un (appelé par la fin de saison). */
export function realiserFusion(p: Partie): void {
  const c = assurerCommune(p);
  const f = c.fusion;
  if (!f?.acceptee) { if (f && f.expire < p.date) delete c.fusion; return; }
  delete c.fusion;
  const rng = Rng.fromSeed(`fusion-effet:${p.seed}:${p.pyramid.year}`);
  const force = p.pyramid.clubs[p.clubId]!.strength;
  const base = p.pyramid.clubs[f.clubId]?.strength ?? force - 0.5;
  const postes: Position[] = ['CB', 'CM', 'W', 'ST', 'FB', 'GK'];
  let n = 0;
  for (let i = 0; i < 3 && (p.squads[p.clubId]?.length ?? 0) < EFFECTIF_MAX; i++) {
    const pid = `j-${p.nextPlayer++}`;
    p.players[pid] = generatePlayer(rng, pid, rng.pick(postes), Math.max(base, force - 0.4) + rng.normal(0.2, 0.4), `${p.pyramid.year}-07-01`, p.clubId, [20, 30]);
    p.squads[p.clubId]!.push(pid);
    n++;
  }
  for (let i = 0; i < 2; i++) arrive(p, rng, `fusion avec ${f.nom}`, rng.chance(0.5) ? 'pilier' : 'retraité', i ? 'terrain' : 'buvette');
  const s = assurerSupporters(p);
  s.noyau = Math.round(s.noyau * 1.12);
  s.humeur = clamp(s.humeur - 6);
  const v = assurerVie(p);
  v.commune.relation = clamp(v.commune.relation + 6);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Fusion avec ${f.nom} : ${n} joueurs, deux bénévoles et une partie des supporters nous rejoignent. Les anciens des deux clubs se regardent encore en chiens de faïence.` });
}

/* ---------------------------------------------------------------- rythme */

export function communeJour(p: Partie): void {
  const c = assurerCommune(p);
  const v = assurerVie(p);
  const mois = Number(p.date.slice(5, 7));
  if (p.date.slice(5) === '06-01') preparerElection(p);
  jourElection(p);
  reglerPromesse(p);
  if (p.date.slice(5) === '09-01' && c.mandat?.promesse.startsWith('la gratuité') && p.date < dateElection(c.mandat.jusqua) && p.jeunes) mouvement(p, 'subsides', totalEnfants(p.jeunes) * 25);
  proposerFusion(p);
  if (c.fusion && !c.fusion.acceptee && c.fusion.expire < p.date) { p.nouvelles.push({ date: p.date, type: 'club', texte: `${c.fusion.nom} retire sa proposition de fusion.` }); delete c.fusion; }
  // Cohabitation : la demande arrive en août ; le loyer tombe le 1er du mois, la pelouse s'use.
  if (p.date.slice(5) === '08-05' && !c.cohabitation && niveau(p) >= 3) {
    const rng = Rng.fromSeed(`cohab:${p.seed}:${p.pyramid.year}`);
    if (rng.chance(c.bail.type === 'convention' ? 0.35 : 0.2)) {
      c.demandeCohabitation = { qui: rng.pick(OCCUPANTS), loyer: rng.int(3, 8) * 50, expire: addDays(p.date, 21) };
      p.nouvelles.push({ date: p.date, type: 'club', texte: `La commune demande de partager le terrain avec ${c.demandeCohabitation.qui}.` });
    }
  }
  if (c.demandeCohabitation && c.demandeCohabitation.expire < p.date) {
    delete c.demandeCohabitation;
    v.commune.relation = clamp(v.commune.relation - 6);
  }
  if (c.cohabitation) {
    if (c.cohabitation.jusqua < p.date) delete c.cohabitation;
    else if (p.date.slice(8) === '01' && (mois >= 9 || mois <= 5)) {
      mouvement(p, 'locations', c.cohabitation.loyer);
      const t = assurerStade(p).installations.terrain;
      t.etat = Math.max(0, t.etat - (c.drainage ? 1.5 : 2.5));
    }
  }
}

/** Demandes en attente (pour l'accueil). */
export function demandesCommune(p: Partie): string[] {
  const c = p.commune;
  if (!c) return [];
  const out: string[] = [];
  if (c.demandeCohabitation) out.push(`La commune demande de partager le terrain avec ${c.demandeCohabitation.qui}.`);
  if (c.fusion && !c.fusion.acceptee) out.push(`${c.fusion.nom} propose une fusion.`);
  if (c.election && c.election.resultat == null && c.election.soutien == null) out.push('Élections communales : les candidats attendent la position du club.');
  return out;
}
