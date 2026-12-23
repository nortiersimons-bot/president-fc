/**
 * Le président met la main à la pâte : servir au bar, faire la ronde du soir, dégager le terrain pour sauver un match,
 * jouer au kicker contre ses joueurs, et adopter le chien qui traîne sur le parking.
 * Ce qu'il ne fait pas, les bénévoles le font comme d'habitude : ne rien toucher ne change rien au club.
 */
import { Rng } from '../rng.ts';
import { seriesTable } from '../pyramid/season.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { acquerir, aDeja, bouger, petit } from './acquis.ts';
import { salleDe } from './amenagement.ts';
import { assurerBuvette } from './buvette.ts';
import { prochainRendezVous } from './core.ts';
import { effetGeste } from './gestes.ts';
import { enPro } from './grandclub.ts';
import { assurerMateriel } from './materiel.ts';
import { assurerStade } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerVie, debutDeMois, mouvement, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };

export type OubliSoir = 'lumiere' | 'radiateur' | 'robinet' | 'frigo' | 'fenetre' | 'porte' | 'douche';
export type RobeChien = 'fauve' | 'noir' | 'blanc';
export type MiseKicker = 'tournee' | 'lessive';
export interface EtatMains {
  /** Dernier soir derrière la pompe, et la note du service (0 à 1). */ service?: { date: string; q: number; verres: number };
  confidences?: { date: string; texte: string }[];
  ronde?: { date: string; trouves: number }; economies?: number; /** La porte du fond ferme bien jusqu'à cette date. */ fermee?: string; economise?: number;
  /** Notre match vient d'être remis à cause du ciel : on peut encore dégager le terrain. */ deblai?: { jour: string; match: string; remis: string; k: number; type: 'neige' | 'pluie' };
  sauves?: number;
  kicker?: { date: string; titres: number; tenant: string; parties: number };
  chienVu?: { date: string; expire: string }; chienRefuse?: string; chien?: { nom: string; robe: RobeChien; depuis: string; fugues: number; derniere?: string };
}
const etat = (p: Partie): EtatMains => (p.mains ??= {});
const passe = (date: string | undefined, p: Partie, jours: number) => !date || daysBetween(date, p.date) >= jours;
const matchCeJour = (p: Partie) => prochainRendezVous(p)?.date === p.date;

/* ---------- La pompe à bière ---------- */
export const VERRES_SOIR = 6, JOURS_POMPE = 13;
export const pompePossible = (p: Partie): boolean => !enPro(p) && weekday(p.date) === 5 && !matchCeJour(p) && passe(p.mains?.service?.date, p, JOURS_POMPE) && assurerBuvette(p).stock.pils >= VERRES_SOIR;
/** Un verre : la bière (0 à 1) et son col de mousse. Au-delà du bord, c'est sur le comptoir. */
export function noterVerre(biere: number, mousse: number): number {
  const haut = biere + mousse; if (haut > 1.03) return 0; if (haut < .55) return .2;
  const plein = clamp((haut - .55) / .37, 0, 1), col = mousse < .06 ? .55 : mousse > .34 ? .5 : 1; return Math.round(plein * col * 100) / 100;
}
/** Ce qu'on vous glisse par-dessus le comptoir est vrai, et vous permet de faire quelque chose tout de suite. */
function confidence(p: Partie, k: number): string {
  const r = Rng.fromSeed(`comptoir:${p.seed}:${p.date}:${k}`), l: (() => string)[] = [], v = assurerVie(p);
  const las = [...v.benevoles].sort((a, b) => a.motivation - b.motivation)[0]; if (las && las.motivation < 70) l.push(() => { las.motivation = clamp(las.motivation + 10); return `« ${las.nom} pense à arrêter. Personne ne lui dit merci. » Vous l’avez fait avant la fermeture.`; });
  const triste = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean).sort((a, b) => a.morale - b.morale)[0]; if (triste && triste.morale < 60) l.push(() => { triste.morale = clamp(triste.morale + 8); return `« ${triste.lastName}, il ne rit plus à table. » Vous lui avez servi le verre suivant vous-même.`; });
  if (v.commune.relation < 65) l.push(() => { v.commune.relation = clamp(v.commune.relation + 3); return '« À la commune, on trouve que vous n’appelez que pour demander. » Vous avez appelé pour rien, c’était bien.'; });
  const n = prochainRendezVous(p), adv = n && (n.homeId === p.clubId ? n.awayId : n.homeId), f = adv ? seriesTable(p.pyramid, p.seriesId).find((x) => x.clubId === adv)?.form ?? [] : [];
  if (adv && f.length >= 3) { const d = f.filter((x) => x === 'D').length, nom = p.pyramid.clubs[adv]!.short, c = assurerVestiaire(p); l.push(() => { c.ambiance = clamp(c.ambiance + 2); return d >= 3 ? `« ${nom} ? Ils ne se parlent plus. » Vos joueurs l’ont entendu aussi.` : `« ${nom}, mon beau-frère y joue. Ils partent tous à gauche. » Le vestiaire a pris des notes.`; }); }
  l.push(() => { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 2); return '« Un président qui sert, on n’avait plus vu ça depuis Lucien. » Le bar l’a répété toute la soirée.'; });
  return r.pick(l)();
}
export function servirAuBar(p: Partie, notes: readonly number[]): Resultat & { confidences: string[] } {
  if (!pompePossible(p)) return { ...NON, confidences: [] };
  const l = notes.slice(0, VERRES_SOIR).map((x) => clamp(x, 0, 1)), n = l.length, q = n ? l.reduce((a, b) => a + b, 0) / n : 0, bons = l.filter((x) => x >= .8).length, vendus = l.filter((x) => x > 0).length, b = assurerBuvette(p), e = etat(p);
  b.stock.pils = Math.max(0, b.stock.pils - n); if (vendus) mouvement(p, 'buvette', vendus * assurerVie(p).prixBiere); e.service = { date: p.date, q, verres: n };
  const c = bons >= 5 ? 2 : bons >= 3 ? 1 : 0, confidences = Array.from({ length: c }, (_, k) => confidence(p, k)); (e.confidences ??= []).push(...confidences.map((texte) => ({ date: p.date, texte }))); if (e.confidences.length > 6) e.confidences.splice(0, e.confidences.length - 6);
  return { ok: true, confidences, texte: q >= .8 ? 'La file s’allonge exprès devant vous. On reviendra boire ici.' : q >= .5 ? 'Correct. Raymond a quand même resservi deux verres derrière votre dos.' : 'Le comptoir a bu plus que les clients. On vous tend un torchon.' };
}
/** Pendant deux semaines, on revient pour la bière bien servie. */
export const facteurPompe = (p: Partie): number => { const s = p.mains?.service; return !s || s.q <= .5 || daysBetween(s.date, p.date) > 14 ? 1 : 1 + (s.q - .5) * .1; };

/* ---------- La ronde du soir ---------- */
export const OUBLIS: Record<OubliSoir, { nom: string; regle: string; vaut: number }> = {
  lumiere: { nom: 'La lumière du vestiaire', regle: 'Clic. Elle brûlait depuis jeudi.', vaut: 9 }, radiateur: { nom: 'Le radiateur à fond', regle: 'Le radiateur est baissé. Il chauffait trois manteaux oubliés.', vaut: 22 }, robinet: { nom: 'Le robinet qui goutte', regle: 'Un quart de tour. Silence.', vaut: 8 },
  frigo: { nom: 'Le frigo entrouvert', regle: 'La porte du frigo est refermée, un fût poussé devant.', vaut: 14 }, fenetre: { nom: 'La fenêtre ouverte', regle: 'La fenêtre est fermée. Un papillon reste dedans.', vaut: 12 }, porte: { nom: 'La porte du fond', regle: 'Quelqu’un a essayé de la forcer. Vous mettez la barre.', vaut: 0 }, douche: { nom: 'La douche qui coule', regle: 'La douche est coupée. Personne dessous, heureusement.', vaut: 18 },
};
export const OUBLIS_SOIR = 4, JOURS_RONDE = 7, BARRE_JOURS = 45;
export const rondePossible = (p: Partie): boolean => !enPro(p) && !matchCeJour(p) && passe(p.mains?.ronde?.date, p, JOURS_RONDE);
export function oublisDuSoir(p: Partie): OubliSoir[] {
  const r = Rng.fromSeed(`ronde:${p.seed}:${p.date}`), froid = [10, 11, 12, 1, 2, 3, 4].includes(Number(p.date.slice(5, 7))), l = (Object.keys(OUBLIS) as OubliSoir[]).filter((x) => froid || x !== 'radiateur');
  for (let i = l.length - 1; i > 0; i--) { const j = r.int(0, i); [l[i], l[j]] = [l[j]!, l[i]!]; } return l.slice(0, OUBLIS_SOIR);
}
export function finirRonde(p: Partie, trouves: readonly OubliSoir[]): Resultat & { gain: number } {
  if (!rondePossible(p)) return { ...NON, gain: 0 }; const l = oublisDuSoir(p).filter((x) => trouves.includes(x)), e = etat(p), gain = l.reduce((s, x) => s + (OUBLIS[x].vaut ? petit(p, OUBLIS[x].vaut) : 0), 0), st = assurerStade(p).installations.vestiaires;
  e.ronde = { date: p.date, trouves: l.length }; e.economies = (e.economies ?? 0) + gain; if (l.includes('porte')) e.fermee = addDays(p.date, BARRE_JOURS); if (l.includes('frigo')) { const b = assurerBuvette(p); b.hygiene = clamp(b.hygiene + 5); } if (l.includes('robinet') || l.includes('douche')) st.etat = clamp(st.etat + 2);
  return { ok: true, gain, texte: l.length === OUBLIS_SOIR ? `Tout est fermé. ${euros(gain)} de moins sur la prochaine facture${l.includes('porte') ? ', et la porte tiendra' : ''}.` : l.length ? `${euros(gain)} de moins sur la prochaine facture. Il restait quelque chose, vous l’entendez d’ici.` : 'Vous avez surtout trouvé l’étagère, avec le tibia.' };
}
/** Une porte barrée ou un chien qui aboie : les voleurs vont voir ailleurs. */
export const clubGarde = (p: Partie): boolean => (!!p.mains?.fermee && p.date <= p.mains.fermee) || (!!p.mains?.chien && Rng.fromSeed(`aboie:${p.seed}:${p.date.slice(0, 7)}`).chance(.6));

/* ---------- Sauver le match ---------- */
export const SEUIL_DEBLAI = .7;
/** Appelé la veille, quand la fédération vient de remettre la journée : chez nous, on peut encore essayer. */
export function proposerDeblai(p: Partie, k: number, match: string, remis: string, type: string): void {
  if (enPro(p) || (type !== 'neige' && type !== 'pluie') || assurerStade(p).installations.terrain.niveau >= 2) return; etat(p).deblai = { jour: p.date, match, remis, k, type };
}
export const deblaiPossible = (p: Partie): EtatMains['deblai'] | null => { const d = p.mains?.deblai; return d && d.jour === p.date ? d : null; };
export const brasDeblai = (p: Partie): number => Math.min(6, assurerVie(p).benevoles.filter((b) => b.role === 'terrain' && b.motivation >= 25).length + 1);
export function sauverMatch(p: Partie, part: number): Resultat {
  const d = deblaiPossible(p); if (!d) return NON; const e = etat(p), v = assurerVie(p), gens = v.benevoles.filter((b) => b.role === 'terrain'); delete e.deblai;
  if (part < SEUIL_DEBLAI) { for (const b of gens) b.motivation = clamp(b.motivation - 2); return { ok: true, texte: d.type === 'neige' ? 'L’inspecteur pose le ballon. Il disparaît. Le match est bien remis.' : 'L’inspecteur lâche le ballon. Il flotte. Le match est bien remis.' }; }
  p.reports = [...(p.reports ?? []).filter((x) => x.annee === p.pyramid.year && x.k !== d.k), { annee: p.pyramid.year, k: d.k, base: d.remis, date: d.match }];
  // L'assurance avait payé pour un match remis : il se joue, elle reprend son argent.
  const a = p.protege?.indemnites, i = a?.findIndex((x) => x.quoi === 'annulation' && x.date === p.date) ?? -1; if (a && i >= 0) { const m = a[i]!.montant; mouvement(p, 'frais fixes', -m); p.protege!.recu = Math.max(0, (p.protege!.recu ?? 0) - m); a.splice(i, 1); }
  e.sauves = (e.sauves ?? 0) + 1; const t = assurerStade(p).installations.terrain, s = assurerSupporters(p); t.etat = clamp(t.etat - 3); for (const b of gens) b.motivation = clamp(b.motivation + 5); s.humeur = clamp(s.humeur + 3);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Le président et les bénévoles ont dégagé le terrain : le match contre ${p.pyramid.clubs[prochainRendezVous(p)?.awayId ?? '']?.short ?? 'le visiteur'} se jouera demain.` });
  return { ok: true, texte: d.type === 'neige' ? 'Le ballon rebondit. « On joue », dit l’inspecteur. Le reste de la série, lui, reste au chaud.' : 'Le ballon roule, à peu près droit. « On joue. » Vos chaussures ne sécheront pas avant mardi.' };
}

/* ---------- Le kicker ---------- */
export const MISES_KICKER: Record<MiseKicker, { nom: string; note: string }> = { tournee: { nom: 'La tournée', note: 'Le perdant paie à boire' }, lessive: { nom: 'La lessive', note: 'Le perdant lave les maillots' } };
export const aKicker = (p: Partie): boolean => Object.values(salleDe(p)).includes('kicker');
export const kickerPossible = (p: Partie): boolean => !enPro(p) && aKicker(p) && !matchCeJour(p) && passe(p.mains?.kicker?.date, p, 28);
export interface RivalKicker { id?: string; nom: string; force: number }
/** Trois manches : quelqu'un du bar, un jeune du vestiaire, puis celui que personne ne bat. */
export function rivauxKicker(p: Partie): RivalKicker[] {
  const r = Rng.fromSeed(`kicker:${p.seed}:${p.date.slice(0, 7)}`), j = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter((x) => x && !x.injuryDays), a = j.length ? r.pick(j) : null, b = j.filter((x) => x !== a), c = b.length ? r.pick(b) : null, v = assurerVie(p).benevoles;
  return [{ nom: v.length ? r.pick(v).nom : 'Marcel', force: .35 }, { ...(a ? { id: a.id } : {}), nom: a ? `${a.firstName} ${a.lastName}` : 'Freddy', force: .55 }, { ...(c ? { id: c.id } : {}), nom: c ? `${c.firstName} ${c.lastName}` : 'Josiane', force: .92 }];
}
export function jouerKicker(p: Partie, gagnes: number, mise: MiseKicker): Resultat {
  if (!kickerPossible(p)) return NON; const n = Math.max(0, Math.min(3, Math.round(gagnes))), l = rivauxKicker(p), e = etat(p), v = assurerVestiaire(p), tenant = n === 3 ? 'Vous' : l[2]!.nom, avant = e.kicker, s = assurerSupporters(p), verre = petit(p, 60);
  e.kicker = { date: p.date, titres: (avant?.titres ?? 0) + (n === 3 ? 1 : 0), tenant, parties: (avant?.parties ?? 0) + 1 }; v.ambiance = clamp(v.ambiance + effetGeste(p, 'kicker', 4)); mouvement(p, 'buvette', petit(p, 70));
  const vainqueur = n < 3 ? p.players[l[n]!.id ?? ''] : null; if (vainqueur) vainqueur.morale = clamp(vainqueur.morale + 8);
  if (mise === 'tournee') { if (n === 3) mouvement(p, 'buvette', verre); else mouvement(p, 'événements', -verre); } else { const m = assurerMateriel(p); m.etat.maillots = clamp(m.etat.maillots + 6); if (n < 3) { s.humeur = clamp(s.humeur + 3); bouger(p, 'benevoles', 1); } }
  p.nouvelles.push({ date: p.date, type: 'club', texte: n === 3 ? 'Tournoi de kicker : le président bat tout le monde, et le dit.' : `Tournoi de kicker : ${tenant} reste imbattable.` });
  return { ok: true, texte: n === 3 ? `Personne ne vous bat. ${mise === 'tournee' ? 'La tournée est pour eux, et le bar en redemande.' : 'Deux joueurs sont déjà penchés sur la machine à laver.'}` : `${l[n]!.nom} gagne, et ${mise === 'tournee' ? `vous payez la tournée : ${euros(verre)}.` : 'on vous a vu laver vingt maillots. La photo est au mur.'}` };
}
/** Tant que le tableau du kicker est frais, on reste un verre de plus. */
export const facteurKicker = (p: Partie): number => { const k = p.mains?.kicker; return k && aKicker(p) && daysBetween(k.date, p.date) <= 45 ? 1.015 : 1; };

/* ---------- Le chien du club ---------- */
export const NOMS_CHIEN = ['Corner', 'Penalty', 'Boulette', 'Capitaine'] as const, ROBES_CHIEN: Record<RobeChien, string> = { fauve: '#b9783f', noir: '#2b2a2c', blanc: '#ece6d8' };
export const chienPropose = (p: Partie): boolean => { const c = p.mains?.chienVu; return !!c && !p.mains?.chien && p.date >= c.date && p.date <= c.expire; };
/** Le chien qui attend : toujours le même pour une partie. */
export const robeChien = (p: Partie): RobeChien => p.mains?.chien?.robe ?? Rng.fromSeed(`chien:${p.seed}:${p.clubId}`).pick(['fauve', 'noir', 'blanc'] as RobeChien[]);
export function repondreChien(p: Partie, nom: string | null): Resultat {
  if (!chienPropose(p)) return NON; const e = etat(p); delete e.chienVu;
  if (!nom) { e.chienRefuse = p.date; return { ok: true, texte: 'Une dame du village l’a pris. Il se retourne encore une fois.' }; }
  e.chien = { nom: nom.slice(0, 16), robe: robeChien(p), depuis: p.date, fugues: 0 }; acquerir(p, 'chien', 'Trouvé sur le parking'); p.nouvelles.push({ date: p.date, type: 'club', texte: `${e.chien.nom} est le chien du club. Il a déjà choisi sa place, devant la buvette.` });
  return { ok: true, texte: `${e.chien.nom} fait le tour du terrain, puis se couche dans le rond central. C’est chez lui.` };
}
/** Les jours de match à la maison, il se trompe parfois de côté de la barrière. */
export const chienDehors = (p: Partie): boolean => { const c = p.mains?.chien, n = c && prochainRendezVous(p); return !!c && !!n && n.date === p.date && n.homeId === p.clubId && c.derniere !== p.date && daysBetween(c.depuis, p.date) > 6 && Rng.fromSeed(`fugue:${p.seed}:${p.date}`).chance(.22); };
export function attraperChien(p: Partie, attrape: boolean): Resultat {
  if (!chienDehors(p)) return NON; const c = p.mains!.chien!, s = assurerSupporters(p); c.derniere = p.date; c.fugues++; s.humeur = clamp(s.humeur + effetGeste(p, 'fugue', attrape ? 4 : 2)); bouger(p, 'enfants', attrape ? 1 : .5);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${c.nom} a joué l’échauffement. ${attrape ? 'Le président l’a rattrapé sous les applaudissements.' : 'Il est sorti quand il a voulu, sous les applaudissements.'}` });
  return { ok: true, texte: attrape ? `${c.nom} est dans vos bras, avec le ballon. La tribune est debout.` : `${c.nom} fait un dernier tour d’honneur et rentre seul. La tribune est pour lui.` };
}

export const rendezVousMains = (p: Partie): string | null => (p.mains?.deblai?.jour === p.date ? (p.mains.deblai.type === 'neige' ? 'Le terrain est sous la neige, l’inspecteur passe demain matin.' : 'Le terrain est sous l’eau, l’inspecteur passe demain matin.') : p.mains?.chienVu?.date === p.date ? 'Un chien sans collier attend devant la buvette.' : null);
export function mainsJour(p: Partie): void {
  const e = p.mains; if (e?.deblai && e.deblai.jour !== p.date) delete e.deblai; if (e?.chienVu && p.date > e.chienVu.expire) { delete e.chienVu; e.chienRefuse = p.date; }
  if (e?.economies && debutDeMois(p.date)) { mouvement(p, 'frais fixes', e.economies); e.economise = (e.economise ?? 0) + e.economies; p.nouvelles.push({ date: p.date, type: 'club', texte: `Vos rondes du soir : ${euros(e.economies)} de moins sur l’électricité et l’eau.` }); delete e.economies; }
  if (enPro(p) || e?.chien || e?.chienVu || aDeja(p, 'chien') || !passe(e?.chienRefuse, p, 300) || p.matchs.length < 2 || matchCeJour(p)) return;
  if (Rng.fromSeed(`collier:${p.seed}:${p.date}`).chance(1 / 45)) etat(p).chienVu = { date: p.date, expire: addDays(p.date, 9) };
}
