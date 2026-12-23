/**
 * Les rendez-vous qui remplissent la caisse et la salle : le souper que l'on passe de table en table, les gaufres vendues par les joueurs,
 * la brocante de juin sur le parking et la marche gourmande. Tout part du président ; ce qu'il laisse filer suit son cours normal.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { aDeja } from './acquis.ts';
import { MEUBLES_SALLE, type MeubleSalle } from './amenagement.ts';
import { arrive } from './benevoles.ts';
import { meteoDu } from './coupes.ts';
import { effetGeste } from './gestes.ts';
import { enPro, selonClub } from './grandclub.ts';
import { inscrireEnfants } from './jeunes.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, ficheEvenement, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const annee = (p: Partie) => Number(p.date.slice(0, 4));
const dimanche = (d: string) => addDays(d, (7 - weekday(d)) % 7);

export type ProduitVente = 'gaufres' | 'lasagnes' | 'vin';
export type ReponseVendeur = 'reprendre' | 'insister' | 'dispenser';
export interface VendeurVente { id: string; vendu: number; las?: boolean; reponse?: ReponseVendeur }
export interface EtatAgapes {
  /** Dernière soirée passée de table en table. */
  soiree?: string;
  vente?: { produit: ProduitVente; quota: number; debut: string; fin: string; vendeurs: VendeurVente[] };
  derniereVente?: { date: string; gain: number; produit: ProduitVente };
  brocante?: { date: string; prix: number; places: number[]; n: number; fouille?: boolean };
  brocantes?: { annee: number; gain: number; stands: number }[];
  marche?: { date: string; prix: number; inscrits: number; vecu?: boolean };
  marches?: { annee: number; gain: number; marcheurs: number; note: number }[];
}
const agapes = (p: Partie): EtatAgapes => (p.agapes ??= {});

/* ---------- La soirée, de table en table ---------- */
export type TableSoiree = 'commercant' | 'echevin' | 'joueurs' | 'anciens' | 'habitue' | 'cuisine' | 'parents' | 'voisin';
export type SoireeClub = 'souper' | 'tournoi' | 'diables';
export const VISITES_SOIREE = 4;
interface FicheTable { nom: string; dit: string; gestes: [string, string]; bon: 0 | 1; oui: string; non: string }
const TABLES: Record<TableSoiree, FicheTable> = {
  commercant: { nom: 'Un sponsor', dit: '« Mon panneau, je ne le vois que quand le ballon sort. »', gestes: ['Demander des nouvelles du commerce', 'Vanter le classement'], bon: 0, oui: 'Personne ne lui avait posé la question de l’année. Il signera encore.', non: 'Il hoche la tête. Il pense à son dessert.' },
  echevin: { nom: 'L’échevin', dit: '« Je ne reste pas. » Il a déjà repris deux fois du plat.', gestes: ['Parler du subside', 'Lui servir un troisième plat'], bon: 1, oui: 'Il dénoue sa cravate. La commune vous aime bien, ce soir.', non: 'Il regarde sa montre, puis la sortie.' },
  joueurs: { nom: 'Les joueurs', dit: 'Ils se taisent d’un coup quand vous arrivez.', gestes: ['S’asseoir et raconter votre pire match', 'Rappeler l’heure du prochain match'], bon: 0, oui: 'Ils pleurent de rire. Vous n’êtes pas sûr que ce soit avec vous.', non: 'Ils promettent. Les verres restent pleins jusqu’à votre départ.' },
  anciens: { nom: 'Les anciens', dit: '« De notre temps, on jouait avec une jambe cassée. »', gestes: ['Demander laquelle', 'Changer de sujet'], bon: 0, oui: 'Les trois jambes de pantalon se relèvent en même temps.', non: '« Voilà. Plus personne ne veut savoir. »' },
  habitue: { nom: 'Un habitué', dit: '« Je m’ennuie le samedi, depuis la retraite. »', gestes: ['Lui proposer un tablier', 'Lui souhaiter bonne soirée'], bon: 0, oui: 'Il l’essaie tout de suite. Il est à sa taille.', non: '« Bonne soirée, président. » Il reste là, avec son samedi.' },
  cuisine: { nom: 'La cuisine', dit: 'De la vapeur, des cris, et quarante assiettes qui attendent.', gestes: ['Prendre un plateau', 'Dire que ça sent bon'], bon: 0, oui: 'Vous servez douze assiettes. Une seule finit sur quelqu’un.', non: '« On sait. » La porte bat.' },
  parents: { nom: 'Des parents', dit: '« Le petit dort avec son ballon. Il a quatre ans. »', gestes: ['L’inviter samedi matin', 'Lui offrir une glace'], bon: 0, oui: 'Il dit oui avant ses parents.', non: 'Il a de la glace jusqu’aux oreilles. Sa mère vous remercie moins.' },
  voisin: { nom: 'Le voisin', dit: '« Je suis venu voir d’où vient le bruit. »', gestes: ['Baisser la musique', 'Lui garder une place à table'], bon: 1, oui: 'À minuit, il chante plus fort que les autres.', non: 'Il remercie. Il téléphonera quand même demain.' },
};
/** Le nom des soirées à vivre, le soir même. */
export function soireeDuJour(p: Partie): { quoi: SoireeClub; nom: string } | null {
  if (p.agapes?.soiree === p.date) return null;
  const e = p.vie?.evenements, quoi = (['souper', 'diables', 'tournoi'] as const).find((k) => e?.[k] === p.date);
  return quoi ? { quoi, nom: ficheEvenement(p, quoi)!.nom } : null;
}
export interface TableOuverte extends FicheTable { id: TableSoiree }
/** Six tables, tirées pour la soirée. En club professionnel, ni voisin ni petit de quatre ans. */
export function tablesSoiree(p: Partie): TableOuverte[] {
  const r = Rng.fromSeed(`tables:${p.seed}:${p.date}`), tous: TableSoiree[] = enPro(p) ? ['commercant', 'echevin', 'joueurs', 'anciens', 'habitue', 'cuisine'] : ['commercant', 'echevin', 'joueurs', 'anciens', 'habitue', 'cuisine', 'parents', 'voisin'];
  const l = [...tous]; for (let i = l.length - 1; i > 0; i--) { const j = r.int(0, i); [l[i], l[j]] = [l[j]!, l[i]!]; }
  return l.slice(0, 6).map((id) => ({ id, ...TABLES[id], nom: id === 'commercant' ? sponsorFragile(p)?.nom ?? TABLES[id].nom : TABLES[id].nom }));
}
const sponsorFragile = (p: Partie) => assurerVie(p).sponsors.filter((s) => !s.nature && !s.part).sort((a, b) => Number(!!a.fidele) - Number(!!b.fidele) || b.montant - a.montant)[0];
export interface BilanTable { id: TableSoiree; bon: boolean; effet: string }
/** Chaque visite change quelque chose de vrai : un contrat qui tient, un enfant inscrit, un bénévole de plus. */
export function passerTables(p: Partie, visites: { id: TableSoiree; geste: 0 | 1 }[]): Resultat & { effets: BilanTable[] } {
  const s = soireeDuJour(p); if (!s) return { ...NON, effets: [] };
  const v = assurerVie(p), a = assurerSupporters(p), r = Rng.fromSeed(`soiree:${p.seed}:${p.date}`), ouvertes = tablesSoiree(p).map((t) => t.id), effets: BilanTable[] = [];
  const eux = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  for (const x of visites.filter((y, i, l) => ouvertes.includes(y.id) && l.findIndex((z) => z.id === y.id) === i).slice(0, VISITES_SOIREE)) {
    const bon = TABLES[x.id].bon === x.geste; let effet = 'Rien de plus';
    if (x.id === 'commercant') { const q = sponsorFragile(p); if (bon && q) { q.fidele = true; effet = `${q.nom} restera sponsor`; } }
    else if (x.id === 'echevin') { const g = Math.round(effetGeste(p, 'soiree:echevin', bon ? 4 : 1)); v.commune.relation = clamp(v.commune.relation + g); if (g) effet = `Commune +${g}`; }
    else if (x.id === 'joueurs') { const g = bon ? 4 : 1; for (const j of eux) j.morale = clamp(j.morale + g); effet = `Moral du vestiaire +${g}`; }
    else if (x.id === 'anciens') { const g = bon ? 3 : 0; a.humeur = clamp(a.humeur + g); if (g) { effet = 'Supporters +3'; if (cadeau(p, 'equipe')) effet = 'Une vieille photo d’équipe pour la salle'; } }
    else if (x.id === 'habitue') { if (bon) { if (enPro(p)) { a.humeur = clamp(a.humeur + 2); effet = 'Supporters +2'; } else { const b = arrive(p, r, 'habitué', 'retraité', v.benevoles.filter((q) => q.role === 'buvette').length > v.benevoles.filter((q) => q.role === 'terrain').length ? 'terrain' : 'buvette'); effet = `${b.nom} rejoint les bénévoles`; } } }
    else if (x.id === 'cuisine') { const g = bon ? 6 : 1; for (const b of v.benevoles) b.motivation = clamp(b.motivation + g); effet = selonClub(p, `Bénévoles +${g}`, 'Le personnel en parle encore'); }
    else if (x.id === 'parents') { const n = bon ? inscrireEnfants(p, 1) : 0; if (n) { mouvement(p, 'cotisations', v.cotisation); effet = 'Un enfant inscrit'; } }
    else { const g = bon ? 3 : 1; v.commune.relation = clamp(v.commune.relation + g); effet = `Quartier et commune +${g}`; }
    effets.push({ id: x.id, bon, effet });
  }
  const tournees = Math.round(effets.length * 14 * Math.sqrt(ECHELLE[niveau(p)]!.spect / 45)); if (tournees) mouvement(p, 'buvette', tournees);
  agapes(p).soiree = p.date;
  const n = effets.filter((x) => x.bon).length;
  return { ok: true, effets, texte: n >= 4 ? 'On range les chaises à deux heures. Personne ne voulait partir.' : n >= 2 ? 'Une bonne soirée. Votre veste sent la friture pour une semaine.' : 'La salle était pleine. Vous, un peu à côté.' };
}
/** Un objet offert ou chiné rejoint la réserve : il se pose dans la salle, sans le payer. */
function cadeau(p: Partie, m: MeubleSalle): boolean {
  const s = (p.site ??= {}); if (s.meubles?.includes(m)) return false; (s.meubles ??= []).push(m); return true;
}

/* ---------- Les gaufres des joueurs ---------- */
export const PRODUITS_VENTE: Record<ProduitVente, { nom: string; prix: number; gain: number; note: string }> = {
  gaufres: { nom: 'Des gaufres', prix: 8, gain: 3, note: 'Tout le monde en veut. Tout le monde en vend.' },
  lasagnes: { nom: 'Des lasagnes', prix: 11, gain: 4, note: 'Il faut un congélateur, et des amis' },
  vin: { nom: 'Du vin', prix: 10, gain: 5, note: 'On en goûte avant. Pour vérifier.' },
};
const FACILE: Record<ProduitVente, number> = { gaufres: 1, lasagnes: 0.85, vin: 0.68 };
export const QUOTAS_VENTE = [10, 20, 30] as const;
export const JOURS_VENTE = 21, LAS_VENTE = 3;
export function obstacleVente(p: Partie): string | null {
  if (enPro(p)) return 'Vos joueurs ne font plus de porte-à-porte.';
  if (p.agapes?.vente) return 'Une vente est déjà en cours.';
  const d = p.agapes?.derniereVente; if (d && daysBetween(d.date, p.date) < 120) return 'Les voisins ont encore le congélateur plein.';
  return [6, 7].includes(Number(p.date.slice(5, 7))) ? 'L’équipe est en vacances.' : (p.squads[p.clubId]?.length ?? 0) < 8 ? 'Il manque des bras.' : null;
}
export function lancerVente(p: Partie, produit: ProduitVente, quota: number): Resultat {
  const non = obstacleVente(p); if (non) return { ok: false, texte: non };
  if (!QUOTAS_VENTE.includes(quota as 10)) return NON;
  const r = Rng.fromSeed(`vente:${p.seed}:${p.date}`), ids = [...(p.squads[p.clubId] ?? [])]; for (let i = ids.length - 1; i > 0; i--) { const j = r.int(0, i); [ids[i], ids[j]] = [ids[j]!, ids[i]!]; }
  agapes(p).vente = { produit, quota, debut: p.date, fin: addDays(p.date, JOURS_VENTE), vendeurs: ids.slice(0, 16).map((id) => ({ id, vendu: 0 })) };
  return { ok: true, texte: quota === 30 ? 'Trente chacun. Le silence dans le vestiaire a une odeur de vanille.' : `${quota} chacun. Les cartons bloquent déjà la porte des douches.` };
}
const partVendue = (p: Partie, id: string, quota: number, produit: ProduitVente) => clamp((quota === 10 ? 0.98 : quota === 20 ? 0.84 : 0.66) * FACILE[produit] + (Rng.fromSeed(`bagou:${p.seed}:${id}`).next() - 0.5) * 0.3, 0.1, 1);
export const venteEnCours = (p: Partie) => p.agapes?.vente ?? null;
export const vendeursLas = (p: Partie): VendeurVente[] => p.agapes?.vente?.vendeurs.filter((x) => x.las && !x.reponse) ?? [];
const MOTS_LAS = ['« Ma grand-mère en a déjà acheté douze. »', '« Je suis venu ici pour jouer arrière gauche. »', '« Au boulot, ils changent de trottoir. »', '« Le chien en a mangé quatre. Je compte ça comment ? »', '« J’en vends même à l’adversaire, pendant les corners. »'];
export const motVendeur = (p: Partie, id: string): string => Rng.fromSeed(`las:${p.seed}:${id}`).pick(MOTS_LAS);
/** Le coffre du président ne contient les cartons que d'un seul joueur. */
export const coffreLibre = (p: Partie): boolean => !p.agapes?.vente?.vendeurs.some((x) => x.reponse === 'reprendre');
export function repondreVendeur(p: Partie, id: string, reponse: ReponseVendeur): Resultat {
  const v = p.agapes?.vente, x = v?.vendeurs.find((q) => q.id === id), j = p.players[id]; if (!v || !x?.las || x.reponse || !j) return NON;
  if (reponse === 'reprendre' && !coffreLibre(p)) return { ok: false, texte: 'Votre coffre est déjà plein. Il sent la vanille.' };
  x.reponse = reponse;
  if (reponse === 'reprendre') { x.vendu = v.quota; j.morale = clamp(j.morale + 4); return { ok: true, texte: `Vous vendrez les ${v.quota} vous-même. Votre famille ne le sait pas encore.` }; }
  if (reponse === 'insister') { j.morale = clamp(j.morale - 6); return { ok: true, texte: 'Il reprend ses cartons. Il ne vous regarde pas.' }; }
  j.morale = clamp(j.morale + 2); return { ok: true, texte: 'Il pose le carton très vite, avant que vous changiez d’avis.' };
}
function venteJour(p: Partie): void {
  const v = p.agapes?.vente; if (!v) return; const j = daysBetween(v.debut, p.date), part = Math.min(1, j / JOURS_VENTE);
  v.vendeurs = v.vendeurs.filter((x) => p.players[x.id]);
  for (const x of v.vendeurs) if (x.reponse !== 'reprendre' && x.reponse !== 'dispenser' && !(x.las && !x.reponse)) x.vendu = Math.max(x.vendu, Math.round(v.quota * partVendue(p, x.id, v.quota, v.produit) * part));
  if (j === 8) { const l = [...v.vendeurs].sort((a, b) => partVendue(p, a.id, v.quota, v.produit) - partVendue(p, b.id, v.quota, v.produit)).slice(0, v.quota === 10 ? 1 : v.quota === 20 ? 2 : LAS_VENTE); for (const x of l) x.las = true; }
  if (p.date < v.fin) return;
  const n = v.vendeurs.reduce((s, x) => s + x.vendu, 0), f = PRODUITS_VENTE[v.produit], gain = n * f.gain;
  mouvement(p, 'événements', gain); const a = agapes(p); a.derniereVente = { date: p.date, gain, produit: v.produit }; delete a.vente;
  const roi = [...v.vendeurs].sort((x, y) => y.vendu - x.vendu)[0], q = roi && p.players[roi.id];
  p.nouvelles.push({ date: p.date, type: 'club', texte: `La vente est finie : ${n} ${v.produit === 'gaufres' ? 'paquets de gaufres' : v.produit === 'vin' ? 'bouteilles' : 'lasagnes'}, ${euros(gain)} pour le club.${q ? ` ${q.firstName} ${q.lastName} en a vendu ${roi.vendu}. Il refuse de dire à qui.` : ''}` });
}

/* ---------- La brocante de juin ---------- */
export const COLS_BROCANTE = 6, RANGS_BROCANTE = 5, PRIX_BROCANTE = [10, 15, 20] as const;
/** L'entrée du parking est au milieu du premier rang. */
export const ENTREE_BROCANTE = 2;
export const dateBrocante = (p: Partie): string => addDays(dimanche(`${annee(p)}-06-01`), 7);
export function brocantePossible(p: Partie): boolean {
  const d = dateBrocante(p), j = daysBetween(p.date, d);
  return !enPro(p) && !p.agapes?.brocante && j >= 7 && j <= 56 && !p.agapes?.brocantes?.some((x) => x.annee === annee(p));
}
/** Un stand n'est loué que si l'on peut y arriver à pied depuis l'entrée. */
export function standsAccessibles(places: readonly number[]): number[] {
  const pris = new Set(places), vu = new Set<number>(), q: number[] = []; if (!pris.has(ENTREE_BROCANTE)) { q.push(ENTREE_BROCANTE); vu.add(ENTREE_BROCANTE); }
  const autour = (i: number) => { const x = i % COLS_BROCANTE, y = Math.floor(i / COLS_BROCANTE); return [x > 0 ? i - 1 : -1, x < COLS_BROCANTE - 1 ? i + 1 : -1, y > 0 ? i - COLS_BROCANTE : -1, y < RANGS_BROCANTE - 1 ? i + COLS_BROCANTE : -1].filter((k) => k >= 0); };
  while (q.length) for (const k of autour(q.pop()!)) if (!pris.has(k) && !vu.has(k)) { vu.add(k); q.push(k); }
  return [...pris].filter((i) => i >= 0 && i < COLS_BROCANTE * RANGS_BROCANTE && autour(i).some((k) => vu.has(k)));
}
/** Combien d'exposants viendront à ce prix ; une brocante réussie en attire davantage l'année suivante. */
export const exposantsBrocante = (p: Partie, prix: number): number => Math.round((prix === 10 ? 21 : prix === 15 ? 16 : 11) + Math.min(4, (p.agapes?.brocantes?.length ?? 0) * 2) + (aDeja(p, 'brocante') ? 5 : 0) - (niveau(p) >= 9 ? 1 : 0));
export function preparerBrocante(p: Partie, places: number[], prix: number): Resultat {
  if (!brocantePossible(p) || !PRIX_BROCANTE.includes(prix as 10)) return NON;
  const l = standsAccessibles(places); if (l.length < 4) return { ok: false, texte: 'Il faut au moins quatre stands que l’on puisse atteindre.' };
  const n = Math.min(l.length, exposantsBrocante(p, prix)), d = dateBrocante(p);
  agapes(p).brocante = { date: d, prix, places: l.slice(0, n), n };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Brocante sur le parking le dimanche ${Number(d.slice(8))} juin : ${n} exposants inscrits.` });
  return { ok: true, texte: n < l.length ? `${n} exposants à ${prix} €. Les autres emplacements serviront aux poussettes.` : `Complet : ${n} exposants. Le premier arrivera à cinq heures, comme toujours.` };
}
export interface TrouvailleBrocante { nom: string; prix: number; dit: string; club: MeubleSalle | null }
const OBJETS: TrouvailleBrocante[] = [
  { nom: 'Un maillot de laine', prix: 15, dit: '« C’était à mon beau-père. Il jouait ici, je crois. »', club: 'maillot' }, { nom: 'Une photo jaunie', prix: 8, dit: '« Onze moustaches et un ballon. »', club: 'equipe' }, { nom: 'Un canapé brun', prix: 20, dit: '« Il vient de votre ancienne buvette. Il colle un peu. »', club: 'canape' }, { nom: 'Une coupe cabossée', prix: 12, dit: '« Il y a le nom du club dessous. Regardez. »', club: 'trophees' },
  { nom: 'Un ballon « de la finale »', prix: 25, dit: '« Laquelle ? La finale. »', club: null }, { nom: 'Un nain de jardin', prix: 10, dit: '« Il porte chance. À moi, non, mais bon. »', club: null }, { nom: 'Un sifflet d’arbitre', prix: 6, dit: '« Il ne siffle plus que les hors-jeu. »', club: null }, { nom: 'Une friteuse', prix: 18, dit: '« Elle marche. Reculez un peu. »', club: null },
];
export const brocanteDuJour = (p: Partie): boolean => { const b = p.agapes?.brocante; return !!b && b.date === p.date && !b.fouille; };
/** Trois stands où le président s'arrête : sur l'un d'eux, un morceau de l'histoire du club. */
export function trouvaillesBrocante(p: Partie): TrouvailleBrocante[] {
  const r = Rng.fromSeed(`chine:${p.seed}:${p.date}`), libres = OBJETS.filter((o) => o.club && !p.site?.meubles?.includes(o.club)), club = r.pick(libres.length ? libres : OBJETS.filter((o) => o.club)), a = OBJETS.filter((o) => !o.club), i = r.int(0, a.length - 1), l = [a[i]!, a[(i + 1) % a.length]!]; l.splice(r.int(0, 2), 0, club); return l;
}
export function chinerBrocante(p: Partie, i: number | null): Resultat & { club?: boolean } {
  if (!brocanteDuJour(p)) return NON; const b = p.agapes!.brocante!, o = i === null ? null : trouvaillesBrocante(p)[i];
  if (!o) { b.fouille = true; return { ok: true, texte: 'Vous repartez les mains vides. C’est rare, dans une brocante.' }; }
  if (!peutPayer(p, o.prix)) return { ok: false, texte: 'La caisse ne suit pas.' };
  b.fouille = true; mouvement(p, 'matériel', -o.prix);
  if (!o.club) return { ok: true, club: false, texte: 'À la buvette, chacun donne son avis. Personne ne le veut chez lui.' };
  const neuf = cadeau(p, o.club), a = assurerSupporters(p); a.humeur = clamp(a.humeur + 2);
  return { ok: true, club: true, texte: neuf ? `Il revient au club après trente ans. ${MEUBLES_SALLE[o.club].nom} : c’est à la réserve, prêt à poser dans la salle.` : 'Il revient au club après trente ans. Les anciens se le passent de main en main.' };
}
function brocanteJour(p: Partie): void {
  const b = p.agapes?.brocante; if (!b || p.date <= b.date) return; const a = agapes(p); delete a.brocante;
  const pluie = meteoDu(p, b.date).type === 'pluie', stands = b.n * b.prix, bar = Math.round(b.n * 13 * (pluie ? 0.4 : 1));
  mouvement(p, 'événements', stands); mouvement(p, 'buvette', bar); (a.brocantes ??= []).push({ annee: Number(b.date.slice(0, 4)), gain: stands + bar, stands: b.n });
  const c = assurerVie(p).commune; c.relation = clamp(c.relation + effetGeste(p, 'brocante', 2));
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Brocante : ${b.n} stands, ${euros(stands + bar)} pour le club${pluie ? ', malgré la pluie' : ''}. Il reste une friteuse que personne ne réclame.` });
}

/* ---------- La marche gourmande ---------- */
export const PRIX_MARCHE = [22, 28, 35] as const, ETAPES_MARCHE = ['L’apéro', 'La soupe', 'Le plat', 'Le fromage', 'Le dessert'] as const, BENEVOLES_MARCHE = 6;
export const acompteMarche = (p: Partie): number => (niveau(p) >= 8 ? 350 : niveau(p) >= 6 ? 700 : 1_500);
/** Un dimanche, six semaines plus tard, le temps que tout le village s'inscrive. */
export const dateMarche = (p: Partie): string => dimanche(addDays(p.date, 42));
export function obstacleMarche(p: Partie): string | null {
  if (enPro(p)) return 'Ce n’est plus une affaire de bottes et de louches.';
  const m = p.date.slice(5), a = p.agapes; if (a?.marche) return 'Les inscriptions sont ouvertes.';
  if (a?.marches?.some((x) => x.annee === annee(p))) return 'Une par an. Les bénévoles y tiennent.';
  if (m < '04-01' || m > '07-20') return 'Se prépare d’avril à juillet.';
  const n = assurerVie(p).benevoles.filter((b) => b.motivation >= 40).length; if (n < BENEVOLES_MARCHE) return `Il faut ${BENEVOLES_MARCHE} bénévoles motivés, vous en avez ${n}.`;
  return peutPayer(p, acompteMarche(p)) ? null : `Il faut ${euros(acompteMarche(p))} d’avance pour les fournisseurs.`;
}
const renom = (p: Partie) => 1 + Math.min(0.45, (p.agapes?.marches ?? []).reduce((s, x) => s + (x.note >= 0.6 ? 0.15 : 0.04), 0));
export const attendusMarche = (p: Partie, prix: number): number => Math.round(Math.min(420, 95 * Math.sqrt(ECHELLE[niveau(p)]!.spect / 45)) * (prix === 22 ? 1.25 : prix === 28 ? 1 : 0.68) * renom(p));
export function preparerMarche(p: Partie, prix: number): Resultat {
  const non = obstacleMarche(p); if (non) return { ok: false, texte: non }; if (!PRIX_MARCHE.includes(prix as 22)) return NON;
  const d = dateMarche(p); mouvement(p, 'événements', -acompteMarche(p)); agapes(p).marche = { date: d, prix, inscrits: 0 };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Marche gourmande le ${Number(d.slice(8))}/${d.slice(5, 7)} : les inscriptions sont ouvertes, à ${prix} €.` });
  return { ok: true, texte: 'Le boucher demande combien. Vous dites « beaucoup ». Il note « beaucoup ».' };
}
export const marcheDuJour = (p: Partie): boolean => { const m = p.agapes?.marche; return !!m && m.date === p.date && !m.vecu; };
/** Ce que rapporte la journée : le repas laisse la moitié du prix, et le bar suit si l'on n'a pas trop attendu. */
export function gainMarche(p: Partie, note: number): number { const m = p.agapes?.marche; return m ? Math.round(m.inscrits * (m.prix * 0.52 + 2 + 5 * note) * (meteoDu(p, m.date).type === 'pluie' ? 0.85 : 1)) + acompteMarche(p) : 0; }
const NOTE_SANS_VOUS = 0.55;
/** `note` : de 0 à 1, la part des marcheurs servis sans attendre. */
export function vivreMarche(p: Partie, note: number): Resultat & { gain: number; marcheurs: number } {
  if (!marcheDuJour(p)) return { ...NON, gain: 0, marcheurs: 0 }; const m = p.agapes!.marche!; m.vecu = true; return cloreMarche(p, clamp(note, 0, 1));
}
function cloreMarche(p: Partie, note: number): Resultat & { gain: number; marcheurs: number } {
  const a = agapes(p), m = a.marche!, gain = gainMarche(p, note), v = assurerVie(p), s = assurerSupporters(p); delete a.marche;
  mouvement(p, 'événements', gain); (a.marches ??= []).push({ annee: Number(m.date.slice(0, 4)), gain, marcheurs: m.inscrits, note: Math.round(note * 100) / 100 });
  for (const b of v.benevoles) b.motivation = clamp(b.motivation - (note >= 0.7 ? 3 : 7)); if (note >= 0.6) { s.humeur = clamp(s.humeur + 3); v.commune.relation = clamp(v.commune.relation + 2); }
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Marche gourmande : ${m.inscrits} marcheurs, ${euros(gain)} encaissés.${note >= 0.6 ? ' On parle déjà de l’an prochain.' : ' À la soupe, on a eu le temps de faire connaissance.'}` });
  return { ok: true, gain, marcheurs: m.inscrits, texte: note >= 0.8 ? `${m.inscrits} assiettes creuses, ${m.inscrits} pleines, et tout le monde est rentré. Presque droit.` : note >= 0.55 ? 'Les derniers arrivent à la nuit. Ils ont pris deux fois du fromage.' : 'On a beaucoup attendu, et beaucoup parlé. Le dessert était froid, la soupe aussi.' };
}
function marcheJourGourmand(p: Partie): void {
  const m = p.agapes?.marche; if (!m) return; const total = attendusMarche(p, m.prix), j = 42 - daysBetween(p.date, m.date); if (p.date <= m.date) m.inscrits = Math.round(total * Math.min(1, Math.max(0, j + 6) / 46));
  if (p.date > m.date) cloreMarche(p, NOTE_SANS_VOUS);
}

/** Un rendez-vous lancé par le président tombe aujourd'hui : l'avance rapide s'arrête là. */
export const rendezVousDuJour = (p: Partie): string | null => (brocanteDuJour(p) ? 'C’est le jour de la brocante.' : marcheDuJour(p) ? 'C’est le jour de la marche gourmande.' : vendeursLas(p).length && p.agapes?.vente && daysBetween(p.agapes.vente.debut, p.date) === 8 ? 'Des joueurs en ont assez de vendre.' : null);
export function agapesJour(p: Partie): void { if (!p.agapes) return; venteJour(p); brocanteJour(p); marcheJourGourmand(p); }
