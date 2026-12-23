/**
 * Le corps des joueurs : la visite médicale avant de signer, le blessé qu'on va voir à l'hôpital, celui qui veut revenir trop tôt,
 * les gardiens qu'on départage, le poste qu'on réapprend, et le dernier match de celui qui raccroche.
 * Le hasard d'un joueur ne change jamais : regarder ne crée pas la faiblesse, il la révèle.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { abilityAt, NEIGHBOUR_POSITIONS, playerAbility } from '../world/positions.ts';
import type { Player, Position } from '../world/types.ts';
import { effetGeste } from './gestes.ts';
import { liensDe } from './groupes.ts';
import { dateDuMatch } from './horaire.ts';
import { assurerMemoire } from './memoire.ts';
import { ageDe, assurerMercato } from './mercato.ts';
import { jourDeMatch } from './mots.ts';
import { contratDe, estPro } from './pro.ts';
import { effetStaff } from './responsables.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type ZoneCorps = 'genou' | 'cheville' | 'cuisse' | 'dos';
export const ZONES: Record<ZoneCorps, { nom: string; sain: string; fragile: string; plainte: string }> = {
  genou: { nom: 'Le genou', sain: 'Il plie sans un bruit.', fragile: 'Ça craque à chaque flexion. Le cartilage est usé.', plainte: 'Son genou a gonflé' },
  cheville: { nom: 'La cheville', sain: 'Elle tient bon sur un pied, les yeux fermés.', fragile: 'Elle part de côté au premier appui. Trois entorses, au moins.', plainte: 'Sa cheville a encore tourné' },
  cuisse: { nom: 'La cuisse', sain: 'Le muscle est souple, des deux côtés.', fragile: 'Une vieille déchirure, mal refermée.', plainte: 'Sa cuisse a lâché dans un sprint' },
  dos: { nom: 'Le dos', sain: 'Il touche ses pieds et se relève en riant.', fragile: 'Il grimace en se penchant. Un disque, sans doute.', plainte: 'Son dos s’est bloqué au réveil' },
};
export const LISTE_ZONES: ZoneCorps[] = ['genou', 'cheville', 'cuisse', 'dos'];
export type Cadeau = 'fruits' | 'maillot' | 'radio';
export type MotHopital = 'attendre' | 'temps' | 'equipe';
export type Retour = 'vite' | 'reserve';
export type Adieu = 'cadre' | 'tour' | 'micro';
export interface Clinique {
  visites: Record<string, { vues: ZoneCorps[]; fini?: 'signer' | 'rabais' }>;
  /** Joueurs signés avec une faiblesse, vue ou non. */
  fragiles: Record<string, { zone: ZoneCorps; su: boolean; dernier?: string }>;
  /** Blessures de trois semaines et plus. */
  suivis: Record<string, { depuis: string; total: number; tests?: string[]; retour?: Retour; visite?: string }>;
  gardiens?: { un: string; coupe: string };
  postes?: Record<string, { vers: Position; depuis: string; progres: number }>;
  adieux?: Record<string, { cadeau: Adieu; date: string }>;
}
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const eff = (p: Partie): Player[] => (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j): j is Player => !!j);
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const somme = (p: Partie, base: number) => { const x = base * Math.pow(ECHELLE[niveau(p)]!.sponsor / 400, 0.6); return x < 1_000 ? Math.round(x / 5) * 5 : Math.round(x / 100) * 100; };
export const assurerClinique = (p: Partie): Clinique => (p.clinique ??= { visites: {}, fragiles: {}, suivis: {} });

/* ---------------------------------------------------------------- la visite médicale */

/** Un joueur sur quatre ou presque cache quelque chose. Les plus âgés, plus souvent. */
export function faiblesseDe(p: Partie, id: string): ZoneCorps | null { const j = p.players[id], r = Rng.fromSeed(`corps:${p.seed}:${id}`); return j && r.chance(clamp(0.16 + (ageDe(j, p.date) - 24) * 0.018, 0.12, 0.4)) ? r.pick(LISTE_ZONES) : null; }
export const EXAMENS_MAX = 3;
export const prixVisite = (p: Partie): number => somme(p, 45);
export function ouvrirVisite(p: Partie, id: string): Resultat {
  const c = assurerClinique(p); if (!assurerMercato(p).candidats.some((x) => x.playerId === id && !x.refus)) return { ok: false, texte: 'Il n’est plus sur la liste.' }; if (c.visites[id]) return { ok: true, texte: '' };
  const x = prixVisite(p); if (!peutPayer(p, x)) return { ok: false, texte: `Il manque ${x.toLocaleString('fr-BE')} € en caisse.` }; mouvement(p, 'staff', -x); c.visites[id] = { vues: [] }; return { ok: true, texte: '' };
}
export function examiner(p: Partie, id: string, z: ZoneCorps): { fragile: boolean; texte: string } | null {
  const v = p.clinique?.visites[id]; if (!v || (!v.vues.includes(z) && v.vues.length >= EXAMENS_MAX)) return null; if (!v.vues.includes(z)) v.vues.push(z); const fragile = faiblesseDe(p, id) === z; return { fragile, texte: fragile ? ZONES[z].fragile : ZONES[z].sain };
}
export const faiblesseVue = (p: Partie, id: string): ZoneCorps | null => { const z = faiblesseDe(p, id); return z && p.clinique?.visites[id]?.vues.includes(z) ? z : null; };
export function conclureVisite(p: Partie, id: string, x: 'signer' | 'rabais' | 'renoncer'): Resultat {
  const c = assurerClinique(p), v = c.visites[id], m = assurerMercato(p), k = m.candidats.find((q) => q.playerId === id), j = p.players[id]; if (!v || !k || !j) return { ok: false, texte: 'Il est déjà reparti.' }; const z = faiblesseVue(p, id);
  if (x === 'renoncer') { m.candidats = m.candidats.filter((q) => q !== k); delete c.visites[id]; return { ok: true, texte: `${j.lastName} se rhabille en silence. Vous lui souhaitez bonne chance, et vous le pensez.` }; }
  if (x === 'rabais') { if (!z || v.fini) return { ok: false, texte: 'Il n’y a rien à faire valoir.' }; v.fini = 'rabais'; k.rabais = 0.55; k.attente *= 0.75; return { ok: true, texte: `${k.origine ? 'Son club et lui revoient' : 'Il revoit'} le prix à la baisse. La radio est sur la table, personne ne discute.` }; }
  v.fini ??= 'signer'; return { ok: true, texte: z ? 'Vous savez, maintenant. À vous de le ménager.' : 'Le docteur signe la feuille. Bon pour le service.' };
}
/** Quand le président conclut lui-même une arrivée. */
export function corpsSigne(p: Partie, id: string): void { const z = faiblesseDe(p, id); if (z) assurerClinique(p).fragiles[id] = { zone: z, su: faiblesseVue(p, id) === z }; }
export const fragiliteConnue = (p: Partie, id: string): ZoneCorps | null => { const f = p.clinique?.fragiles[id]; return f?.su ? f.zone : null; };

/* ---------------------------------------------------------------- à l'hôpital */

export const alHopital = (p: Partie): string | null => { const e = new Set(p.squads[p.clubId] ?? []); return Object.entries(p.clinique?.suivis ?? {}).find(([id, s]) => e.has(id) && s.total >= 45 && !s.visite && p.players[id]!.injuryDays > 0 && daysBetween(s.depuis, p.date) <= 12)?.[0] ?? null; };
export const CADEAUX: Record<Cadeau, { nom: string; note: string; mot: string }> = {
  maillot: { nom: 'Le maillot signé', note: 'Par toute l’équipe', mot: 'Il lit les signatures une par une. À la dernière, il renifle, et accuse le chauffage.' },
  fruits: { nom: 'Des pralines', note: 'De la boulangerie', mot: 'Il en mange trois d’affilée. L’infirmière en prend une aussi.' },
  radio: { nom: 'Le match à la radio', note: 'À écouter dimanche', mot: 'Il cale le poste contre l’oreiller. « Je vais engueuler l’arbitre d’ici. »' },
};
export const MOTS_HOPITAL: Record<MotHopital, string> = { attendre: 'On t’attend, tout le monde demande après toi.', temps: 'Prends tout le temps qu’il faut.', equipe: 'Raconte-moi, on verra le foot plus tard.' };
export function visiterHopital(p: Partie, id: string, c: Cadeau, m: MotHopital): Resultat & { moral: number } {
  const s = p.clinique?.suivis[id], j = p.players[id]; if (!s || !j || s.visite) return { ok: false, texte: '', moral: 0 }; s.visite = p.date;
  const r = Rng.fromSeed(`hopital:${p.seed}:${id}`), aime = r.pick(['maillot', 'fruits', 'radio'] as const), attend = r.pick(['attendre', 'temps', 'equipe'] as const), g = 8 + (c === aime ? 5 : 0) + (m === attend ? 6 : 1); j.morale = clamp(j.morale + g);
  const jours = Math.round(j.injuryDays * (m === attend ? 0.06 : 0.03)); j.injuryDays = Math.max(20, j.injuryDays - jours); const l = p.quotidien?.longues.find((x) => x.playerId === id); if (l?.retour) l.retour = addDays(p.date, j.injuryDays);
  const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + effetGeste(p, 'hopital', 3)); dire(p, `Vous êtes passé voir ${j.firstName} ${j.lastName} à l’hôpital. Le vestiaire l’a su avant vous.`);
  return { ok: true, moral: g, texte: m === attend ? 'Il vous serre la main plus longtemps que d’habitude. « Dites-leur que je reviens. »' : 'Il hoche la tête. Il pense à autre chose, et c’est normal.' };
}

/* ---------------------------------------------------------------- le retour */

export const quiRevient = (p: Partie): string | null => { const e = new Set(p.squads[p.clubId] ?? []); return Object.entries(p.clinique?.suivis ?? {}).find(([id, s]) => { const n = p.players[id]?.injuryDays ?? 0; return e.has(id) && !s.retour && n > 1 && n <= clamp(s.total * 0.25, 7, 24); })?.[0] ?? null; };
/** Où il en est vraiment, de 0 à 1. Personne ne le dit : ses essais le montrent. */
export function etatReel(p: Partie, id: string): number { const s = p.clinique?.suivis[id], j = p.players[id]; if (!s || !j) return 1; return clamp(1 - (j.injuryDays / Math.max(7, s.total)) * 1.6 + Rng.fromSeed(`retour:${p.seed}:${id}:${s.depuis}`).normal(0, 0.2), 0.1, 1); }
export const ESSAIS_MAX = 2;
export function essayerRetour(p: Partie, id: string, ex: string): number | null { const s = p.clinique?.suivis[id]; if (!s) return null; s.tests ??= []; if (!s.tests.includes(ex)) { if (s.tests.length >= ESSAIS_MAX) return null; s.tests.push(ex); } return Math.round(clamp(etatReel(p, id) * 10 + Rng.fromSeed(`essai:${p.seed}:${id}:${ex}:${s.depuis}`).normal(0, 1), 1, 10)); }
export function avisKine(p: Partie, id: string): string { const e = clamp(etatReel(p, id) + Rng.fromSeed(`avis-kine:${p.seed}:${id}`).normal(0, 0.28 - effetStaff(p, 'medecin') * 0.2), 0, 1); return e > 0.72 ? '« Pour moi, il peut. »' : e > 0.45 ? '« Il tiendra une heure. Après, je ne promets rien. »' : '« Si vous le mettez samedi, je le récupère lundi. »'; }
export function deciderRetour(p: Partie, id: string, x: Retour): Resultat {
  const s = p.clinique?.suivis[id], j = p.players[id]; if (!s || !j || s.retour) return { ok: false, texte: 'C’est déjà décidé.' }; s.retour = x;
  if (x === 'reserve') { j.injuryDays += 4; j.form = Math.max(j.form, 1); return { ok: true, texte: `${j.lastName} reprendra avec la réserve. Il fait la moue, son corps vous remercie.` }; }
  const e = etatReel(p, id); j.injuryDays = 0; j.morale = clamp(j.morale + 8); const l = p.quotidien?.longues.find((q) => q.playerId === id); if (l) l.rechuteVue = true;
  if (Rng.fromSeed(`rechute:${p.seed}:${id}:${s.depuis}`).chance(clamp((0.85 - e) * 1.1, 0.03, 0.85))) s.total = -1; return { ok: true, texte: `${j.lastName} a déjà ses chaussures aux pieds.` };
}

/* ---------------------------------------------------------------- les gardiens */

export const gardiensDuClub = (p: Partie): string[] => eff(p).filter((j) => j.position === 'GK').sort((a, b) => playerAbility(b) - playerAbility(a)).map((j) => j.id);
export const hierarchie = (p: Partie): { un: string; coupe: string } | null => { const g = p.clinique?.gardiens, l = gardiensDuClub(p); return g && l.includes(g.un) && l.includes(g.coupe) ? g : null; };
export const arretsSurDix = (p: Partie, id: string): number => { const j = p.players[id]!, f = p.pyramid.clubs[p.clubId]!.strength; return Math.round(clamp(6 + (playerAbility(j) - f) * 1.1 + j.form * 0.35 + (j.morale - 60) * 0.02, 1, 10)); };
export function annoncerGardiens(p: Partie, un: string, coupe: string): Resultat {
  const l = gardiensDuClub(p), avant = hierarchie(p); if (!l.includes(un) || !l.includes(coupe)) return { ok: false, texte: 'Il n’est pas au club.' }; if (avant?.un === un && avant.coupe === coupe) return { ok: false, texte: 'C’est déjà ce qui est annoncé.' };
  const j = p.players[un]!; assurerClinique(p).gardiens = { un, coupe }; j.morale = clamp(j.morale + effetGeste(p, `gants:${un}`, 6)); for (const id of l) if (id !== un) { const q = p.players[id]!; q.morale = clamp(q.morale + (id === coupe ? 1 : avant?.un === id ? -10 : -4)); }
  return { ok: true, texte: un === coupe ? `${j.lastName} jouera tout. Les autres ont baissé les yeux sur leurs gants.` : `${j.lastName} en championnat, ${p.players[coupe]!.lastName} en coupe. Chacun sait enfin où il en est.` };
}
/** Le coup de pouce donné au gardien annoncé, quand l'entraîneur compose. */
export function faveursGardiens(p: Partie, kind: 'league' | 'cup'): Record<string, number> { const h = hierarchie(p); return h ? { [kind === 'cup' ? h.coupe : h.un]: 12 } : {}; }

/* ---------------------------------------------------------------- changer de poste */

export const niveauAu = (j: Player, x: Position): number => abilityAt(j.attributes, x);
export const postesPossibles = (j: Player): Position[] => (j.position === 'GK' ? [] : [...new Set([...(NEIGHBOUR_POSITIONS[j.position] ?? []), ...j.secondaryPositions])].filter((x) => x !== 'GK' && x !== j.position));
export const apprentissage = (p: Partie, id: string) => p.clinique?.postes?.[id] ?? null;
export const APPRENTIS_MAX = 2;
export function apprendrePoste(p: Partie, id: string, x: Position): Resultat {
  const j = p.players[id], c = assurerClinique(p); if (!j || !postesPossibles(j).includes(x)) return { ok: false, texte: 'Ce serait un autre métier.' };
  if (j.secondaryPositions.includes(x)) { const a = j.position; j.position = x; j.secondaryPositions = [...j.secondaryPositions.filter((q) => q !== x), a]; j.morale = clamp(j.morale - 1); return { ok: true, texte: `${j.lastName} jouera là désormais. Il connaît déjà la maison.` }; }
  c.postes ??= {}; if (Object.keys(c.postes).filter((q) => q !== id).length >= APPRENTIS_MAX) return { ok: false, texte: 'L’entraîneur a déjà deux élèves.' };
  c.postes[id] = { vers: x, depuis: p.date, progres: 0 }; j.morale = clamp(j.morale + (caractereOuvert(p, id) ? 2 : -4)); return { ok: true, texte: caractereOuvert(p, id) ? '« Pourquoi pas ? » Il est déjà en train de regarder où se placer.' : '« Là-bas ? Moi ? » Il ira, en traînant un peu les pieds.' };
}
export const arreterPoste = (p: Partie, id: string): void => { if (p.clinique?.postes) delete p.clinique.postes[id]; };
const caractereOuvert = (p: Partie, id: string): boolean => Rng.fromSeed(`ouvert:${p.seed}:${id}`).chance(ageDe(p.players[id]!, p.date) <= 25 ? 0.75 : 0.45);

/* ---------------------------------------------------------------- le dernier match */

/** Celui qui joue aujourd'hui, chez nous, pour la dernière fois. */
export function adieuDuJour(p: Partie): string | null {
  if (p.date.slice(5) < '04-01' || p.date.slice(5) > '06-15' || !jourDeMatch(p)) return null; const rs = p.pyramid.rounds[p.seriesId] ?? [], k = rs.findIndex((r, i) => r.matches.some((m) => m[0] === p.clubId && m[2] < 0 && dateDuMatch(p, i, r.date) === p.date)); if (k < 0 || rs.some((r, i) => i > k && r.matches.some((m) => m[0] === p.clubId && m[2] < 0))) return null;
  const e = new Set(p.squads[p.clubId] ?? []), l = estPro(p) ? eff(p).filter((j) => ageDe(j, p.date) >= 34 && (contratDe(p, j.id)?.fin ?? '9') <= `${p.pyramid.year + 1}-06-30`).map((j) => j.id) : (p.mercato?.departs ?? []).filter((d) => d.raison === 'fin de carrière' && !d.convaincu && e.has(d.playerId)).map((d) => d.playerId);
  const m = assurerMemoire(p).joueurs, v = l.filter((id) => !p.clinique?.adieux?.[id]).sort((a, b) => (m[b]?.matchs ?? 0) - (m[a]?.matchs ?? 0)); return v[0] ?? null;
}
export const ADIEUX: Record<Adieu, { nom: string; note: string; mot: string }> = {
  cadre: { nom: 'Le maillot sous verre', note: 'Avec son numéro', mot: 'Il cherche ses mots, ne les trouve pas, et serre le cadre contre lui.' },
  tour: { nom: 'Un tour d’honneur', note: 'Avec ses enfants', mot: 'Il s’arrête devant chaque visage. Il en connaît la moitié par leur prénom.' },
  micro: { nom: 'Le micro', note: 'Devant tout le monde', mot: '« J’avais préparé quelque chose… » Il regarde la feuille, et la range dans son short.' },
};
export const prixAdieu = (p: Partie, x: Adieu): number => (x === 'cadre' ? somme(p, 85) : x === 'tour' ? 0 : somme(p, 25));
/** Bravos : ce que la tribune a donné, de 0 à 1. */
export function direAdieu(p: Partie, id: string, x: Adieu, bravos: number): Resultat {
  const c = assurerClinique(p), j = p.players[id]; if (!j || c.adieux?.[id]) return { ok: false, texte: '' }; const cout = prixAdieu(p, x); if (cout && !peutPayer(p, cout)) return { ok: false, texte: 'La caisse ne suit pas.' }; if (cout) mouvement(p, 'événements', -cout);
  (c.adieux ??= {})[id] = { cadeau: x, date: p.date }; const b = clamp(bravos, 0, 1); j.morale = 100; for (const a of liensDe(p, id).amis) p.players[a]!.morale = clamp(p.players[a]!.morale + 4); const s = assurerSupporters(p); s.humeur = clamp(s.humeur + effetGeste(p, 'adieu', 3 + b * 4)); const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + effetGeste(p, 'adieu-v', 3));
  dire(p, `${j.firstName} ${j.lastName} a joué son dernier match à la maison. Personne n’est parti avant lui.`); return { ok: true, texte: ADIEUX[x].mot };
}

/* ---------------------------------------------------------------- chaque jour, et après chaque match */

export function cliniqueJour(p: Partie): void {
  const l = eff(p); if (!p.clinique && !l.some((j) => j.injuryDays >= 21)) return; const c = assurerClinique(p), e = new Set(l.map((j) => j.id));
  for (const j of l) if (j.injuryDays >= 21 && !c.suivis[j.id]) c.suivis[j.id] = { depuis: p.date, total: j.injuryDays };
  for (const [id, s] of Object.entries(c.suivis)) { const n = p.players[id]?.injuryDays ?? 0; if (!e.has(id) || (n <= 0 && s.total >= 0)) delete c.suivis[id]; else if (n > s.total && s.total >= 0) { s.total = n; delete s.retour; delete s.tests; } }
  for (const id of Object.keys(c.fragiles)) if (!e.has(id)) delete c.fragiles[id]; const cs = new Set(assurerMercato(p).candidats.map((x) => x.playerId)); for (const id of Object.keys(c.visites)) if (!cs.has(id)) delete c.visites[id];
  if (weekday(p.date) !== 4 || !c.postes) return;
  for (const [id, a] of Object.entries(c.postes)) {
    const j = p.players[id]; if (!j || !e.has(id)) { delete c.postes[id]; continue; } if (j.injuryDays > 0 || ['06', '07'].includes(p.date.slice(5, 7))) continue; const age = ageDe(j, p.date), v = NEIGHBOUR_POSITIONS[j.position][0] === a.vers ? 1.2 : 1;
    a.progres = Math.min(1, a.progres + (age <= 22 ? 0.085 : age <= 28 ? 0.065 : 0.05) * v); if (a.progres < 0.35) j.form = Math.max(-5, j.form - 0.4);
    if (a.progres >= 1) { delete c.postes[id]; const av = j.position; j.position = a.vers; j.secondaryPositions = [...new Set([av, ...j.secondaryPositions])].filter((q) => q !== a.vers); j.morale = clamp(j.morale + 6); dire(p, `${j.firstName} ${j.lastName} a changé de poste pour de bon. Hier, il a corrigé le placement d’un autre.`); }
  }
}
export function cliniqueApresMatch(p: Partie, m: MatchJoue): void {
  const c = p.clinique; if (!c) return; const min = new Map(m.result.players.map((x) => [x.playerId, x.minutes])), r = Rng.fromSeed(`corps-match:${p.seed}:${m.date}`), moins = 1 - effetStaff(p, 'medecin') * 0.4;
  for (const [id, s] of Object.entries(c.suivis)) if (s.total < 0 && (min.get(id) ?? 0) > 0) { const j = p.players[id]!; delete c.suivis[id]; if (j.injuryDays <= 0) { j.injuryDays = r.int(18, 34); j.morale = clamp(j.morale - 12); dire(p, `${j.firstName} ${j.lastName} est revenu trop tôt. Il s’est arrêté net, la main sur la jambe.`); } }
  for (const [id, f] of Object.entries(c.fragiles)) { const j = p.players[id], n = min.get(id) ?? 0; if (!j || n < 45 || j.injuryDays > 0 || (f.dernier && daysBetween(f.dernier, p.date) < 50) || !r.chance(0.07 * moins * (f.su ? 0.7 : 1) * (j.fatigue > 45 ? 1.5 : 1))) continue; f.dernier = p.date; j.injuryDays = r.int(9, 24); dire(p, `${ZONES[f.zone].plainte} : ${j.firstName} ${j.lastName} s’arrête ${Math.round(j.injuryDays / 7)} semaine${j.injuryDays >= 11 ? 's' : ''}.${f.su ? '' : ' Une visite médicale l’aurait dit.'}`); f.su = true; }
}
