/**
 * Ce que l'on confie au président, ou ce qu'il voit sans le chercher : une joueuse enceinte, un joueur qui parie,
 * le groupe de messages des joueurs. Laissé de côté, rien ne bouge.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween } from '../world/dates.ts';
import { bouger, petit } from './acquis.ts';
import { prochainRendezVous } from './core.ts';
import { membre } from './encadrement.ts';
import { effetGeste } from './gestes.ts';
import { enMilliers, enPro } from './grandclub.ts';
import { ageDe } from './mercato.ts';
import { section } from './sections.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { mouvement, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const dire = (p: Partie, texte: string) => { p.nouvelles.push({ date: p.date, type: 'club', texte }); };
const ambiance = (p: Partie, n: number) => { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + n); };
const moral = (p: Partie, id: string, n: number) => { const j = p.players[id]; if (j) j.morale = clamp(j.morale + n); };
const jourCreux = (p: Partie) => { const n = prochainRendezVous(p); return !!n && daysBetween(p.date, n.date) >= 1; };

export type RoleMaman = 'petits' | 'banc' | 'bar';
export interface Grossesse { nom: string; annonce: string; expire: string; choix?: 'garde' | 'seule'; role?: RoleMaman; naissance: string; retour: string; revenue?: string; souffle?: number }
export type TypeMessage = 'blesse' | 'triste' | 'gateau' | 'sortie' | 'blague';
export type ReponseMessage = 'agir' | 'rire' | 'rien';
export interface MessageGroupe { type: TypeMessage; id: string }
export interface EtatConfidences {
  vus?: Partial<Record<'maman' | 'parieur' | 'groupe', string>>;
  maman?: Grossesse; /** Depuis qu'une joueuse est revenue, d'autres osent s'inscrire. */ exemple?: string;
  parieur?: { id: string; expire: string; etat: 'rumeur' | 'su'; }; silence?: { id: string; date: string; tombe: boolean }; /** Il a raconté son histoire : plus personne ne parie. */ temoin?: { nom: string; date: string };
  groupe?: { depuis: string; nom: string; gene: number; ouvert?: string; lus: Record<string, string>; dehors?: string };
}
const etat = (p: Partie): EtatConfidences => (p.confidences ??= {});
type Cle = 'maman' | 'parieur' | 'groupe';
const vu = (p: Partie, k: Cle) => { (etat(p).vus ??= {})[k] = p.date; };
const repose = (p: Partie, k: Cle, jours: number) => { const d = p.confidences?.vus?.[k]; return !d || daysBetween(d, p.date) >= jours; };

/* ---------- Une joueuse enceinte ---------- */
const JOUEUSES = ['Elise Collard', 'Sarah Benali', 'Marie Dupuis', 'Laura Janssens', 'Inès Moreau', 'Charlotte Noël', 'Aline Servais', 'Yasmina Haddad'];
export const ROLES_MAMAN: Record<RoleMaman, { nom: string; note: string }> = { petits: { nom: 'Les tout-petits', note: 'Elle les entraîne le mercredi' }, banc: { nom: 'Le banc', note: 'Elle aide l’entraîneur des dames' }, bar: { nom: 'La buvette', note: 'Elle tient la caisse, assise' } };
export const annonceMaman = (p: Partie): Grossesse | null => { const x = p.confidences?.maman; return x && !x.choix && p.date <= x.expire && section(p, 'dames') ? x : null; };
/** Ce que coûte la place gardée : sa cotisation, ou une part de son salaire dans un club professionnel. */
export const coutPlace = (p: Partie): number => (enPro(p) ? enMilliers(p, 6) : petit(p, 40));
export function repondreMaman(p: Partie, role: RoleMaman | null): Resultat {
  const x = annonceMaman(p), s = section(p, 'dames'); if (!x || !s) return NON; const prenom = x.nom.split(' ')[0]!;
  if (!role) { x.choix = 'seule'; s.ambiance = clamp(s.ambiance - 16); s.joueurs = Math.max(6, s.joueurs - 2); dire(p, `${x.nom} a rendu son maillot. Deux copines aussi.`); return { ok: true, texte: `${prenom} dit « je comprends ». Elle plie son maillot très soigneusement. Deux autres plient le leur.` }; }
  if (!peutPayer(p, coutPlace(p))) return { ok: false, texte: 'La caisse est vide. Même pour ça.' }; mouvement(p, enPro(p) ? 'salaires' : 'cotisations', -coutPlace(p)); x.choix = 'garde'; x.role = role; s.ambiance = clamp(s.ambiance + 9);
  return { ok: true, texte: `Son casier garde son nom. ${role === 'petits' ? 'Dès mercredi, douze enfants de quatre ans lui touchent le ventre.' : role === 'banc' ? `${prenom} a un sifflet, et déjà un avis sur tout.` : `${prenom} tient la caisse. Personne n’ose plus lui dire « je paierai demain ».`}` };
}
/** Elle recourt : la première séance, tout doucement. */
export const retourMaman = (p: Partie): Grossesse | null => { const x = p.confidences?.maman; return x?.choix === 'garde' && !x.revenue && p.date >= x.retour && daysBetween(x.retour, p.date) <= 40 && jourCreux(p) && section(p, 'dames') ? x : null; };
/** `souffle` : part du temps passée à la bonne allure, de 0 à 1. */
export function finirRetour(p: Partie, souffle: number): Resultat {
  const x = retourMaman(p), s = section(p, 'dames'); if (!x || !s) return NON; const k = clamp(souffle, 0, 1), prenom = x.nom.split(' ')[0]!; x.revenue = addDays(p.date, k > .7 ? 14 : 42); x.souffle = k; etat(p).exemple = p.date; s.joueurs = Math.min(26, s.joueurs + 1); s.ambiance = clamp(s.ambiance + 6 + Math.round(6 * k)); bouger(p, 'commune', 1);
  return { ok: true, texte: k > .7 ? `« Encore un tour ? » ${prenom} rejoue dans deux semaines. Quelqu’un, dans la tribune, crie « Allez maman ».` : `${prenom} s’assoit dans l’herbe. « On ira plus doucement. » Elle rejoue dans six semaines, et c’est très bien.` };
}

/* ---------- Un joueur qui parie ---------- */
export const parieurEnVue = (p: Partie): { id: string; etat: 'rumeur' | 'su' } | null => { const x = p.confidences?.parieur; return x && p.date <= x.expire && (p.squads[p.clubId] ?? []).includes(x.id) && prochainRendezVous(p)?.date !== p.date ? x : null; };
/** Ceux du banc ce soir, le parieur parmi eux. */
export function bancDuSoir(p: Partie): string[] { const x = p.confidences?.parieur; if (!x) return []; const r = Rng.fromSeed(`banc:${p.seed}:${x.expire}`), l = r.shuffle((p.squads[p.clubId] ?? []).filter((id) => id !== x.id)).slice(0, 5); l.splice(r.int(0, 5), 0, x.id); return l; }
export type SuiteParieur = 'federation' | 'silence' | 'tous';
export const amendeParis = (p: Partie): number => petit(p, 450);
export function trancherParieur(p: Partie, choix: SuiteParieur): Resultat {
  const x = parieurEnVue(p); if (!x) return NON; const j = p.players[x.id]!; delete p.confidences!.parieur; vu(p, 'parieur');
  if (choix === 'tous') { ambiance(p, -2); const r = Rng.fromSeed(`tous:${p.seed}:${p.date}`); if (r.chance(.5)) { etat(p).silence = { id: x.id, date: addDays(p.date, r.int(30, 80)), tombe: true }; } return { ok: true, texte: 'Vous parlez aux murs, et à vingt paires de chaussures. L’un d’eux a compris. Peut-être.' }; }
  if (choix === 'federation') { j.suspensionMatches += 4; moral(p, x.id, -6); ambiance(p, 2); etat(p).temoin = { nom: j.lastName, date: p.date }; bouger(p, 'jeunes', 1); dire(p, `${j.lastName} a parié sur des matchs. Il l’a dit lui-même à la fédération : quatre matchs de suspension.`); return { ok: true, texte: `Quatre matchs. Dans la voiture, ${j.lastName} n’a rien dit pendant trente kilomètres. Puis : « Merci d’être venu. »` }; }
  const r = Rng.fromSeed(`paris:${p.seed}:${x.id}:${p.date}`); etat(p).silence = { id: x.id, date: addDays(p.date, r.int(35, 95)), tombe: r.chance(.45) }; moral(p, x.id, 5); return { ok: true, texte: `Il efface l’application devant vous. ${j.lastName} jure sur sa mère, son chien et son vélo.` };
}

/* ---------- Le groupe des joueurs ---------- */
const NOMS_GROUPE = ['Les vrais', 'Défense à cinq', 'Pas de coach ici', 'La troisième mi-temps', 'Tibias & Cie'];
export const invitationGroupe = (p: Partie): string | null => { if (p.confidences?.groupe || p.matchs.length < 5 || assurerVestiaire(p).ambiance < 62 || !jourCreux(p) || !repose(p, 'groupe', 200)) return null; return NOMS_GROUPE[Rng.fromSeed(`groupe:${p.seed}:${p.clubId}`).int(0, NOMS_GROUPE.length - 1)]!; };
export function repondreGroupe(p: Partie, oui: boolean): Resultat { const nom = invitationGroupe(p); if (!nom) return NON; vu(p, 'groupe'); if (!oui) { ambiance(p, 1); return { ok: true, texte: 'Un vestiaire a besoin d’une porte fermée. Ils apprécient, en silence.' }; } etat(p).groupe = { depuis: p.date, nom, gene: 20, lus: {} }; ambiance(p, 2); return { ok: true, texte: `Vous êtes dans « ${nom} ». Quatre cents messages non lus. Trois cent quatre-vingt-dix sont des ballons.` }; }
/** Ce qui se dit en ce moment, d'après ce qui arrive vraiment aux joueurs. */
export function messagesGroupe(p: Partie): MessageGroupe[] {
  const g = p.confidences?.groupe; if (!g || g.dehors || !jourCreux(p) || (g.ouvert && daysBetween(g.ouvert, p.date) < 5)) return [];
  const l = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean), libre = (t: TypeMessage, id: string, n: number) => { const d = g.lus[`${t}:${id}`]; return !d || daysBetween(d, p.date) > n; }, r = Rng.fromSeed(`fil:${p.seed}:${p.date.slice(0, 7)}:${Math.floor(Number(p.date.slice(8)) / 5)}`), out: MessageGroupe[] = [];
  const b = l.filter((j) => j.injuryDays >= 4 && libre('blesse', j.id, 25)).sort((x, y) => y.injuryDays - x.injuryDays || (x.id < y.id ? -1 : 1))[0]; if (b) out.push({ type: 'blesse', id: b.id });
  const t = l.filter((j) => j.morale < 52 && libre('triste', j.id, 30)).sort((x, y) => x.morale - y.morale || (x.id < y.id ? -1 : 1))[0]; if (t) out.push({ type: 'triste', id: t.id });
  const a = l.find((j) => { for (let k = 0; k < 5; k++) if (addDays(p.date, -k).slice(5) === j.birthDate.slice(5)) return libre('gateau', j.id, 200); return false; }); if (a) out.push({ type: 'gateau', id: a.id });
  const n = prochainRendezVous(p), f = l.filter((j) => ageDe(j, p.date) < 31 && j.injuryDays <= 0 && libre('sortie', j.id, 90)); if (n && daysBetween(p.date, n.date) <= 2 && f.length && r.chance(.5)) out.push({ type: 'sortie', id: r.pick(f).id });
  if (out.length < 3 && l.length && (out.length || r.chance(.5))) { const x = r.pick(l); if (libre('blague', 'x', 12)) out.push({ type: 'blague', id: x.id }); } return out.slice(0, 3);
}
export const prixGateau = (p: Partie): number => petit(p, 20);
export function repondreMessage(p: Partie, m: MessageGroupe, x: ReponseMessage): string {
  const g = p.confidences?.groupe, j = p.players[m.id]; if (!g || !j || g.dehors) return ''; g.lus[m.type === 'blague' ? 'blague:x' : `${m.type}:${m.id}`] = p.date; const n = j.lastName; if (x === 'rien') return 'Vu. Tout le monde sait que vous avez vu.';
  const gene = (d: number) => { g.gene = clamp(g.gene + d); };
  if (x === 'rire') { if (m.type === 'blague') { gene(-14); ambiance(p, effetGeste(p, 'blague', 2)); return 'Vous riez à votre propre tête sur une vache. Ils vous adorent, un peu.'; } if (m.type === 'gateau') { moral(p, m.id, 2); return `${n} met un cœur sous votre bougie.`; } if (m.type === 'sortie') { gene(-6); j.fatigue = Math.min(100, j.fatigue + 8); return `Ils ont compris que vous n’étiez pas couché non plus. ${n} commande la suivante.`; } moral(p, m.id, -5); gene(6); return `Vous avez ri. Personne d’autre. ${n} quitte la conversation dix minutes.`; }
  if (m.type === 'blesse') { gene(10); const d = membre(p, 'kine') ? 3 : 1; j.injuryDays = Math.max(1, j.injuryDays - d); return membre(p, 'kine') ? `Le kiné sonne chez ${n} à dix-neuf heures. Trois jours de gagnés, et un pouce levé.` : `Vous passez avec de la glace et une tarte. Un jour de gagné. La tarte était pour vous.`; }
  if (m.type === 'triste') { gene(8); moral(p, m.id, effetGeste(p, `appel:${m.id}`, 10)); return `Vous l’appelez, hors du groupe. ${n} parle vingt minutes. De tout, sauf de foot.`; }
  if (m.type === 'gateau') { if (!peutPayer(p, prixGateau(p))) return 'La caisse est vide. Vous envoyez un dessin de gâteau.'; mouvement(p, 'événements', -prixGateau(p)); moral(p, m.id, 6); ambiance(p, 2); return `Un gâteau attend ${n} dans le vestiaire. Il manque déjà une part.`; }
  if (m.type === 'sortie') { gene(30); j.fatigue = Math.max(0, j.fatigue - 8); return `« Au lit. » La photo disparaît. Les trois petits points aussi. ${n} dort à minuit dix.`; }
  gene(22); return 'Vous demandez qui a fait le montage. Plus personne n’écrit pendant deux jours.';
}
/** On referme : trop présent, on se retrouve seul dans le groupe. */
export function fermerGroupe(p: Partie): Resultat & { dehors: boolean } { const g = p.confidences?.groupe; if (!g) return { ...NON, dehors: false }; g.ouvert = p.date; if (g.gene < 85) return { ok: true, dehors: false, texte: g.gene > 60 ? 'Ils écrivent moins vite depuis que vous êtes là.' : 'Vous rangez le téléphone. Il vibre encore.' }; g.dehors = p.date; ambiance(p, -3); return { ok: true, dehors: true, texte: `« ${g.nom} » ne bouge plus. Normal : ils ont ouvert « ${g.nom} 2 ». Sans vous.` }; }

/* ---------- Jour après jour ---------- */
export function confidencesJour(p: Partie): void {
  const e = p.confidences;
  if (e) {
    const x = e.maman; if (x) {
      if (!x.choix && p.date > x.expire) delete e.maman; else if (x.choix === 'garde') { if (p.date === x.naissance) dire(p, `${x.nom} est maman. Toute l’équipe dames a appelé en même temps.`); if (x.role && p.date.endsWith('-15') && p.date < addDays(x.naissance, -42)) { if (x.role === 'petits') bouger(p, 'enfants', 1); else if (x.role === 'bar') mouvement(p, 'buvette', petit(p, 45)); else { const s = section(p, 'dames'); if (s) s.ambiance = clamp(s.ambiance + 2); } } if (!x.revenue && daysBetween(x.retour, p.date) > 40) x.revenue = p.date; }
      if (x.revenue && p.date >= x.revenue) { if (x.souffle !== undefined) dire(p, `${x.nom} a rejoué. Un petit bonnet dans la tribune a tout vu, ou dormi.`); delete e.maman; } else if (x.choix === 'seule' && p.date > addDays(x.annonce, 60)) delete e.maman;
    }
    if (e.exemple && p.date.slice(5) === '09-10') { const s = section(p, 'dames'); if (s && daysBetween(e.exemple, p.date) < 5 * 365) { s.joueurs = Math.min(26, s.joueurs + 1); bouger(p, 'supporters', 1); dire(p, 'Une ancienne reprend chez les dames, avec ses deux enfants en tribune. « Si on peut revenir, alors je reviens. »'); } }
    if (e.parieur && p.date > e.parieur.expire) delete e.parieur;
    const s = e.silence; if (s && p.date >= s.date) { delete e.silence; const j = p.players[s.id]; if (s.tombe && j && (p.squads[p.clubId] ?? []).includes(s.id)) { j.suspensionMatches += 9; moral(p, s.id, -18); ambiance(p, -6); bouger(p, 'supporters', -3); mouvement(p, 'arbitrage', -amendeParis(p)); dire(p, `La fédération a retrouvé les paris de ${j.lastName}. Neuf matchs de suspension, une amende pour le club, et une question : qui savait ?`); } }
    const g = e.groupe; if (g) { g.gene = Math.max(0, g.gene - 1); if (g.dehors && daysBetween(g.dehors, p.date) > 60) { delete g.dehors; g.gene = 35; dire(p, `Vous êtes de nouveau dans « ${g.nom} ». Quelqu’un a écrit : « Il a changé. »`); } }
  }
  if (p.matchs.length < 4 || !jourCreux(p)) return; const r = (k: string) => Rng.fromSeed(`${k}:${p.seed}:${p.clubId}:${p.date}`), s = section(p, 'dames');
  if (s && s.joueurs >= 8 && !e?.maman && repose(p, 'maman', 700) && daysBetween(s.creee, p.date) > 60 && r('maman').chance(.006)) { const pris = p.confidences?.vus?.maman ?? ''; vu(p, 'maman'); const naissance = addDays(p.date, 200); etat(p).maman = { nom: r(`nom${pris}`).pick(JOUEUSES), annonce: p.date, expire: addDays(p.date, 14), naissance, retour: addDays(naissance, 100) }; return; }
  if (!e?.parieur && !e?.silence && !e?.temoin && repose(p, 'parieur', 700) && r('parieur').chance(.0022)) { const l = (p.squads[p.clubId] ?? []).filter((id) => { const j = p.players[id]; return j && !j.loan && j.suspensionMatches <= 0 && ageDe(j, p.date) >= 19; }).sort(); if (l.length > 8) { vu(p, 'parieur'); etat(p).parieur = { id: r('qui').pick(l), expire: addDays(p.date, 10), etat: 'rumeur' }; } }
}
export const rendezVousConfidences = (p: Partie): string | null => { const e = p.confidences; return e?.maman && !e.maman.choix && e.vus?.maman === p.date ? `${e.maman.nom}, de l’équipe dames, aimerait vous parler.` : null; };
