/**
 * La vie de ceux qui jouent et de celui qui les entraîne : un enfant qui naît un jour de match, le ramadan en pleine
 * saison, un club plus huppé qui veut l'entraîneur. Si le président laisse passer, tout continue comme avant.
 */
import { playerAbility } from '../world/positions.ts';
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { prochainRendezVous } from './core.ts';
import { membre, mensuelT1, synchroniserCoach, type Membre } from './encadrement.ts';
import { lierContact, presidentDe } from './entourage.ts';
import { effetGeste } from './gestes.ts';
import { ageDe } from './mercato.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const ambiance = (p: Partie, n: number) => { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + n); };
const moral = (p: Partie, id: string, n: number) => { const j = p.players[id]; if (j) j.morale = clamp(j.morale + n); };

export interface Enfant { nom: string; fille: boolean; pere: string; nomPere: string; ne: string; /** Inscrit chez les tout-petits du club. */ joue?: boolean }
export interface Tractation { club: string; qui: string; coach: string; expire: string; offre: number; max: number; tours: number }
export interface EtatVies {
  vus?: Partial<Record<'papa' | 'jeune' | 'convoite', string>>;
  papa?: { id: string; date: string; choix: 'part' | 'joue'; enfant: string; fille: boolean; /** Minute où tout s'accélère, s'il joue. */ minute: number | null; prevenu?: boolean; ne?: string; rate?: boolean };
  enfants?: Enfant[];
  /** Ce qu'un joueur n'oublie pas, en bien ou en mal. */ marque?: { id: string; jusqua: string; bien: boolean };
  jeune?: { annee: number; table: TableJeune; fin: string; annees: number };
  convoite?: Tractation; /** L'entraîneur retenu contre son gré. */ boude?: { id: string; jusqua: string };
}
const etat = (p: Partie): EtatVies => (p.vies ??= {});
const vu = (p: Partie, k: 'papa' | 'jeune' | 'convoite') => { (etat(p).vus ??= {})[k] = p.date; };
const repose = (p: Partie, k: 'papa' | 'jeune' | 'convoite', jours: number) => { const d = p.vies?.vus?.[k]; return !d || daysBetween(d, p.date) >= jours; };

/* ---------- Papa un jour de match ---------- */
const FILLES = ['Louise', 'Emma', 'Juliette', 'Alice', 'Mila', 'Lina', 'Rose', 'Nora'], GARCONS = ['Noah', 'Arthur', 'Louis', 'Jules', 'Liam', 'Adam', 'Gabin', 'Sacha'];
/** Celui dont la compagne part à la maternité ce matin, à quelques heures du match. */
export function papaDuJour(p: Partie): string | null {
  const n = prochainRendezVous(p); if (!n || n.date !== p.date || p.matchs.length < 3 || p.vies?.papa || !repose(p, 'papa', 300)) return null;
  const r = Rng.fromSeed(`papa:${p.seed}:${p.clubId}:${p.date}`); if (!r.chance(.035)) return null;
  const pris = new Set((p.vies?.enfants ?? []).filter((e) => daysBetween(e.ne, p.date) < 400).map((e) => e.pere)), conges = p.vestiaire?.conges[p.date] ?? [];
  const l = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter((j) => j && !j.loan && j.position !== 'GK' && j.injuryDays <= 0 && j.suspensionMatches <= 0 && !pris.has(j.id) && !conges.includes(j.id) && ageDe(j, p.date) >= 23 && ageDe(j, p.date) <= 36).sort((a, b) => playerAbility(b) - playerAbility(a) || (a.id < b.id ? -1 : 1)).slice(0, 9);
  return l.length ? r.pick(l).id : null;
}
export function repondrePapa(p: Partie, choix: 'part' | 'joue'): Resultat {
  const id = papaDuJour(p); if (!id) return NON; const j = p.players[id]!, r = Rng.fromSeed(`bebe:${p.seed}:${id}:${p.date}`), fille = r.chance(.5), enfant = r.pick(fille ? FILLES : GARCONS); vu(p, 'papa');
  const minute = choix === 'joue' && r.chance(.6) ? r.int(24, 66) : null; etat(p).papa = { id, date: p.date, choix, enfant, fille, minute, ...(choix === 'part' ? { ne: p.date } : {}) };
  if (choix === 'part') { (assurerVestiaire(p).conges[p.date] ??= []).push(id); moral(p, id, 15); ambiance(p, effetGeste(p, 'papa', 3)); etat(p).marque = { id, jusqua: addDays(p.date, 300), bien: true }; return { ok: true, texte: `${j.lastName} part en chaussettes. L’équipe jouera sans lui, et un peu pour lui.` }; }
  return { ok: true, texte: `${j.lastName} vous glisse son téléphone dans la main. « S’il sonne, vous criez. »` };
}
/** Le téléphone a sonné pendant le match : l'a-t-on prévenu tout de suite ? */
export function prevenirPapa(p: Partie, tout: boolean): string {
  const x = p.vies?.papa; if (!x || x.minute === null || x.prevenu !== undefined || x.rate) return ''; const j = p.players[x.id]; if (!j) return '';
  if (!tout) return manque(p); x.prevenu = true; x.ne = x.date; moral(p, x.id, 12); ambiance(p, 2); etat(p).marque = { id: x.id, jusqua: addDays(p.date, 300), bien: true }; const t = `${j.lastName} a traversé le parking en crampons. ${x.enfant} est ${x.fille ? 'née' : 'né'} vingt minutes après son arrivée.`; dire(p, t); return t;
}
function manque(p: Partie): string {
  const x = p.vies!.papa!, j = p.players[x.id]; x.rate = true; x.ne = x.date; if (!j) return ''; moral(p, x.id, -22); ambiance(p, -4); etat(p).marque = { id: x.id, jusqua: addDays(p.date, 120), bien: false }; const t = `${j.lastName} a trouvé onze appels en absence en sortant de la douche. ${x.enfant} est ${x.fille ? 'née' : 'né'} sans lui.`; dire(p, t); return t;
}
/** Le bébé vient voir le club, une dizaine de jours plus tard. */
export const bebeEnVisite = (p: Partie): NonNullable<EtatVies['papa']> | null => { const x = p.vies?.papa; return x?.ne && !x.rate && p.players[x.id] && (p.squads[p.clubId] ?? []).includes(x.id) && daysBetween(x.ne, p.date) >= 9 && daysBetween(x.ne, p.date) <= 20 && prochainRendezVous(p)?.date !== p.date ? x : null; };
export const prixBody = (p: Partie): number => petit(p, 15);
export function offrirBody(p: Partie): Resultat {
  const x = bebeEnVisite(p); if (!x) return NON; const j = p.players[x.id]!; if (!peutPayer(p, prixBody(p))) return { ok: false, texte: 'La caisse est vide. Même en taille un mois.' };
  mouvement(p, 'matériel', -prixBody(p)); (etat(p).enfants ??= []).push({ nom: x.enfant, fille: x.fille, pere: x.id, nomPere: j.lastName, ne: x.ne! }); delete p.vies!.papa; moral(p, x.id, 8); bouger(p, 'supporters', 1); ambiance(p, 2);
  return { ok: true, texte: `Taille un mois, numéro ${1 + (Number(x.id.replace(/\D/g, '')) || 6) % 11}. ${x.enfant} bave dessus. Le plus jeune membre du club est inscrit.` };
}

/* ---------- Le ramadan en pleine saison ---------- */
export type TableJeune = 'equipe' | 'village' | 'usage';
export const TABLES_JEUNE: Record<TableJeune, { nom: string; note: string }> = {
  equipe: { nom: 'Avec l’équipe', note: 'L’entraînement attend le coucher du soleil' }, village: { nom: 'Avec tout le monde', note: 'La table est ouverte au voisinage' }, usage: { nom: 'Comme d’habitude', note: 'Des dattes au bord du terrain' },
};
const DEBUT = Date.UTC(2026, 1, 18), CYCLE = 354.367;
/** Le mois de jeûne qui touche cette date, ou celui qui vient. */
export function moisDeJeune(date: string): { debut: string; fin: string } {
  let k = Math.floor((Date.parse(date) - DEBUT) / 864e5 / CYCLE); const d = (n: number) => new Date(DEBUT + Math.round(n * CYCLE) * 864e5).toISOString().slice(0, 10); if (addDays(d(k), 29) < date) k++; return { debut: d(k), fin: addDays(d(k), 29) };
}
/** L'heure du coucher du soleil ici, en minutes depuis minuit. */
export function coucherDuSoleil(date: string): number {
  const n = daysBetween(`${date.slice(0, 4)}-01-01`, date) + 1, rad = Math.PI / 180, decl = -23.44 * Math.cos(((n + 10) * 360 / 365) * rad), h = Math.acos(clamp(-Math.tan(50.5 * rad) * Math.tan(decl * rad) - .0145 / Math.cos(50.5 * rad) / Math.cos(decl * rad), -1, 1)) / rad / 15, b = ((n - 81) * 360 / 364) * rad, eq = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const a = date.slice(0, 4), dimanche = (m: string) => { const d = `${a}-${m}-31`; return addDays(d, -new Date(`${d}T00:00:00Z`).getUTCDay()); }, ete = date >= dimanche('03') && date < dimanche('10') ? 60 : 0;
  return Math.round(12 * 60 + 60 - 4.7 * 4 - eq + h * 60 + ete);
}
export const combienJeunent = (p: Partie): number => Rng.fromSeed(`jeune:${p.seed}:${p.clubId}:${p.pyramid.year}`).int(2, 5);
/** Dans les dix premiers jours du mois, en saison : le capitaine vient en parler. */
export function jeunePropose(p: Partie): boolean {
  const m = moisDeJeune(p.date), n = prochainRendezVous(p); if (p.date < m.debut || p.date > addDays(m.debut, 10) || !n || n.date === p.date || daysBetween(p.date, n.date) > 21) return false; return !p.vies?.jeune || daysBetween(p.vies.jeune.fin, p.date) > 200;
}
export const jeuneAccompagne = (p: Partie): boolean => !!p.vies?.jeune && p.vies.jeune.table !== 'usage' && p.date <= p.vies.jeune.fin;
export const coutTable = (p: Partie, t: TableJeune): number => (t === 'equipe' ? petit(p, 60) : t === 'village' ? petit(p, 190) : 0);
/** `soin` : part de la table prête quand le soleil se couche, de 0 à 1. */
export function tenirTableJeune(p: Partie, t: TableJeune, soin: number): Resultat {
  if (!jeunePropose(p)) return NON; const prix = coutTable(p, t); if (!peutPayer(p, prix)) return { ok: false, texte: 'La caisse ne suit pas. Des dattes, alors.' };
  if (prix) mouvement(p, 'événements', -prix); const e = etat(p), annees = (e.jeune?.annees ?? 0) + (t === 'usage' ? 0 : 1); vu(p, 'jeune'); e.jeune = { annee: p.pyramid.year, table: t, fin: moisDeJeune(p.date).fin, annees };
  if (t === 'usage') return { ok: true, texte: 'On garde l’horaire. Le soigneur remplit ses poches de dattes.' };
  const k = .5 + clamp(soin, 0, 1) / 2; ambiance(p, effetGeste(p, 'table', 5) * k); if (t === 'village') { bouger(p, 'commune', 4 * k); bouger(p, 'supporters', 3 * k); bouger(p, 'benevoles', 1); }
  return { ok: true, texte: t === 'village' ? `Quarante personnes, une seule soupe, et la voisine d’en face qui demande la recette.${annees > 1 ? ` C’est la ${annees}e année. On appelle ça une tradition.` : ''}` : `Toute l’équipe attend la même minute.${soin > .9 ? ' Même le gardien, qui avait déjà mangé deux fois.' : ''}` };
}

/* ---------- L'entraîneur convoité ---------- */
export const PAS_OFFRE = 1.22;
export const tractationEnCours = (p: Partie): (Tractation & { membre: Membre }) | null => { const x = p.vies?.convoite, m = membre(p, 'entraineur'); return x && m?.id === x.coach && p.date <= x.expire ? { ...x, membre: m } : null; };
const arrondi = (x: number) => { const pas = x >= 50_000 ? 5_000 : x >= 5_000 ? 500 : x >= 500 ? 50 : 10; return Math.max(pas, Math.round(x / pas) * pas); };
/** La prochaine somme que l'on peut demander. */
export const montantSuivant = (n: number): number => { const x = arrondi(n * PAS_OFFRE); return x > n ? x : arrondi(n + 10); };
/** Demander plus : il suit, ou il se lève (et l'affaire tombe). */
export function demanderPlus(p: Partie): Resultat & { parti: boolean } {
  const x = tractationEnCours(p); if (!x) return { ...NON, parti: false }; const v = p.vies!.convoite!, n = montantSuivant(v.offre); v.tours++;
  if (n > v.max) { const q = v.qui; delete p.vies!.convoite; moral2(p, x.membre, 60); return { ok: true, parti: true, texte: `${q} referme son stylo. « À ce prix-là, j’achète le stade. » ${x.membre.nom} vous regarde, sans rien dire.` }; }
  v.offre = n; return { ok: true, parti: false, texte: euros(n) };
}
function moral2(p: Partie, m: Membre, jours: number): void { etat(p).boude = { id: m.id, jusqua: addDays(p.date, jours) }; m.boude = true; synchroniserCoach(p); }
export function vendreCoach(p: Partie): Resultat {
  const x = tractationEnCours(p); if (!x) return NON; const e = p.encadrement!; mouvement(p, 'staff', x.offre); e.membres = e.membres.filter((m) => m.id !== x.coach); delete p.vies!.convoite; delete p.vies!.boude; synchroniserCoach(p); ambiance(p, -4); lierContact(p, `club:${x.club}`, 'Un entraîneur vendu sans se fâcher', 8);
  const t = `${x.membre.nom} part à ${p.pyramid.clubs[x.club]!.short} pour ${euros(x.offre)}.`; dire(p, `${t} Il faut un nouvel entraîneur.`); return { ok: true, texte: `${t} Il rend ses clés, garde son sifflet.` };
}
export const nouveauMensuel = (p: Partie, m: Membre): number => arrondi(Math.max(m.mensuel * 1.25, mensuelT1(p) * .5));
export function retenirCoach(p: Partie): Resultat {
  const x = tractationEnCours(p); if (!x) return NON; const m = x.membre, avant = m.mensuel, n = nouveauMensuel(p, m); if (!peutPayer(p, n)) return { ok: false, texte: 'La caisse ne permet pas de l’augmenter.' }; m.mensuel = n; const fin = `${p.pyramid.year + 2}-06-30`; if (!m.fin || m.fin < fin) m.fin = fin; delete p.vies!.convoite; delete m.boude; delete p.vies!.boude; synchroniserCoach(p); ambiance(p, 3); lierContact(p, `club:${x.club}`, 'Il voulait votre entraîneur', -4);
  dire(p, `${m.nom} a dit non à ${p.pyramid.clubs[x.club]!.short}. Il reste jusqu’en juin ${m.fin!.slice(0, 4)}.`); return { ok: true, texte: `${euros(n)} par mois au lieu de ${avant ? euros(avant) : 'rien'}. ${m.nom} commande un café, pour rester.` };
}
export function refuserTractation(p: Partie): Resultat {
  const x = tractationEnCours(p); if (!x) return NON; delete p.vies!.convoite; moral2(p, x.membre, 60); return { ok: true, texte: `« Il est sous contrat. » ${x.membre.nom} plie sa serviette en quatre, puis en huit. Il l’a mal pris.` };
}

/* ---------- Jour après jour ---------- */
export function viesJour(p: Partie): void {
  const e = p.vies;
  if (e) {
    const x = e.papa; if (x && !x.ne && p.date > x.date) { if (x.minute !== null) manque(p); else { x.ne = addDays(x.date, 2); dire(p, `${p.players[x.id]?.lastName ?? 'Un joueur'} est papa. ${x.enfant} a attendu la fin du match, et même un peu plus.`); moral(p, x.id, 6); } }
    if (x?.ne && daysBetween(x.ne, p.date) > 21) { const j = p.players[x.id]; if (j) (e.enfants ??= []).push({ nom: x.enfant, fille: x.fille, pere: x.id, nomPere: j.lastName, ne: x.ne }); delete e.papa; }
    const m = e.marque; if (m && (p.date > m.jusqua || !p.players[m.id])) delete e.marque; else if (m && p.date.endsWith('1')) { const j = p.players[m.id]!; j.morale = m.bien ? Math.max(j.morale, 68) : Math.min(j.morale, 48); }
    if (e.jeune && jeuneAccompagne(p)) for (const id of (p.squads[p.clubId] ?? []).slice(0, combienJeunent(p) + 3)) { const j = p.players[id]; if (j) j.fatigue = Math.max(0, j.fatigue - .6); }
    if (e.convoite && (p.date > e.convoite.expire || membre(p, 'entraineur')?.id !== e.convoite.coach)) delete e.convoite;
    if (e.boude && p.date > e.boude.jusqua) { const c = p.encadrement?.membres.find((y) => y.id === e.boude!.id); if (c) delete c.boude; delete e.boude; synchroniserCoach(p); }
    // Cinq ans plus tard, on reconnaît le nom sur la feuille des tout-petits.
    for (const k of e.enfants ?? []) if (!k.joue && daysBetween(k.ne, p.date) > 5 * 365 && p.date.slice(5, 7) === '09') { k.joue = true; bouger(p, 'enfants', 1); bouger(p, 'supporters', 1); dire(p, `${k.nom} ${k.nomPere} commence chez les tout-petits. Le maillot taille un mois est encadré chez ses parents.`); }
  }
  const c = membre(p, 'entraineur'), mois = p.date.slice(5, 7); if (!c || c.joueur || niveau(p) < 2 || p.vies?.convoite || c.boude || !['10', '11', '12', '01', '02', '03'].includes(mois) || p.matchs.length < 6 || !repose(p, 'convoite', 420)) return;
  const n = prochainRendezVous(p); if (!n || daysBetween(p.date, n.date) < 2) return; const plus = c.competence - (p.pyramid.clubs[p.clubId]?.strength ?? 10), r = Rng.fromSeed(`convoite:${p.seed}:${p.clubId}:${p.date}`); if (!r.chance(clamp(.0025 + plus * .002, .0015, .011))) return;
  const l = Object.values(p.pyramid.series).filter((s) => s.level === niveau(p) - 1).flatMap((s) => s.clubIds).filter((id) => !p.pyramid.clubs[id]!.reserveOf).sort(); if (!l.length) return; const club = r.pick(l), base = arrondi(Math.max(petit(p, 220), c.mensuel * 2.5));
  vu(p, 'convoite'); etat(p).convoite = { club, qui: presidentDe(p, club), coach: c.id, expire: addDays(p.date, 6), offre: base, max: arrondi(base * (1.15 + r.next() * 1.7)), tours: 0 };
}
export const rendezVousVies = (p: Partie): string | null => (p.vies?.convoite && p.vies.vus?.convoite === p.date ? `${p.vies.convoite.qui} est à la buvette, avec votre entraîneur.` : null);
