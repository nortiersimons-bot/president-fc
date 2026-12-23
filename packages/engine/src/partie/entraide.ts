/**
 * Le club et ceux qui l'entourent : un après-midi à la maison de repos, une collecte de sang au clubhouse,
 * et, très rarement, une crue où le clubhouse devient un refuge. Ce que le président laisse de côté ne lui coûte rien.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { aDeja, bouger, petit } from './acquis.ts';
import { MOIS_COLLECTE, prochaineCollecte } from './liens.ts';
import { arrive } from './benevoles.ts';
import { enPro } from './grandclub.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, debutDeMois, mouvement, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const manque = (n: number): Resultat => ({ ok: false, texte: `Il faut ${euros(n)} en caisse.` });

export type Resident = 'gardien' | 'cuisiniere' | 'delegue';
export type Porte = 'boulangerie' | 'dame' | 'ecole' | 'garage' | 'famille';
export interface EtatEntraide {
  /** La maison de repos : quand on y est allé, ce qu'on y a promis, ce qu'on en a rapporté. */
  repos?: { date: string; fois: number; amitie: Record<Resident, number>; promesse?: string; recette?: true; boite?: true; fidele?: true; dernier?: Partial<Record<Resident, number>> };
  sang?: { demande?: { recue: string; jour: string }; accord?: { jour: string; salle: 'toute' | 'moitie' }; derniere?: string; poches: number; habitues: number };
  crue?: { date: string; ouvert?: 'tout' | 'salle'; aidees?: Porte[]; perdues?: Porte[]; finie?: true };
  /** Les gens aidés pendant la crue : ils ne l'oublient pas. */ merci?: { porte: Porte; date: string; quoi: string }[];
}
const etat = (p: Partie): EtatEntraide => (p.entraide ??= {});

/* ---------- La maison de repos ---------- */
export const RESIDENTS: Record<Resident, { nom: string; role: string }> = {
  gardien: { nom: 'Fernand', role: 'Gardien, en 1971' },
  cuisiniere: { nom: 'Odette', role: 'Trente ans de buvette' },
  delegue: { nom: 'Gaston', role: 'Délégué, et rancunier' },
};
export const obstacleRepos = (p: Partie): string | null => { const d = p.entraide?.repos?.date; return d && daysBetween(d, p.date) < 60 ? 'Vous y êtes allé il y a peu. Ils en parlent encore.' : null; };
/** Une promesse de revenir, à tenir dans les cent jours. */
export const promesseRepos = (p: Partie): string | null => p.entraide?.repos?.promesse ?? null;
const dernier = (p: Partie): number | null => { const m = [...p.matchs].reverse().find((x) => x.homeId === p.clubId || x.awayId === p.clubId); return m ? (m.result.homeGoals - m.result.awayGoals) * (m.homeId === p.clubId ? 1 : -1) : null; };
/** Ce que chacun demande cette fois-ci, et ce qu'on peut lui répondre. */
export function motsResident(p: Partie, r: Resident): { dit: string; choix: [string, string, string] } {
  const s = p.entraide?.repos, d = dernier(p), boite = !!s?.boite;
  if (r === 'gardien') return { dit: d === null ? 'Alors, l’équipe ? Et ne me racontez pas d’histoires.' : d < 0 ? 'Alors, dimanche ? Et ne me racontez pas d’histoires.' : 'Alors, dimanche ? Racontez, l’infirmière n’y connaît rien.', choix: ['La vérité', 'Un peu mieux que la vérité', 'Parler de la pluie'] };
  if (r === 'cuisiniere') return { dit: s?.promesse ? 'Vous aviez dit que vous reviendriez. J’avais parié que non.' : 'On ne me demande plus rien, ici. Même pas l’heure.', choix: [s?.recette ? 'Lui faire goûter ses boulettes' : 'Lui demander sa recette de boulettes', 'L’inviter au prochain match', 'Promettre de revenir'] };
  return { dit: boite ? 'Vous l’avez perdue, ma boîte ? Non ? Bon.' : 'J’ai une boîte sous le lit. Cinquante ans de club. Mes enfants veulent la jeter.', choix: [boite ? 'Lui montrer la vitrine en photo' : 'Emporter la boîte au club', 'Ouvrir la boîte avec lui', 'Lui parler de l’arbitre'] };
}
/** Une visite : les réponses données à chacun, dans l'ordre où on s'est assis. Deux personnes, puis le goûter sonne. */
export const VISITES_REPOS = 2;
export function visiterRepos(p: Partie, rep: Partial<Record<Resident, 0 | 1 | 2>>): Resultat & { mots: Partial<Record<Resident, string>> } {
  const l = Object.entries(rep) as [Resident, 0 | 1 | 2][]; if (obstacleRepos(p) || !l.length || l.length > VISITES_REPOS) return { ...NON, mots: {} };
  const e = etat(p), s = (e.repos ??= { date: p.date, fois: 0, amitie: { gardien: 40, cuisiniere: 40, delegue: 40 } }), mots: Partial<Record<Resident, string>> = {}, d = dernier(p), plus = (r: Resident, n: number) => { s.amitie[r] = clamp(s.amitie[r] + n); }; if (s.promesse) { delete s.promesse; bouger(p, 'supporters', 1.5); plus('cuisiniere', 12); }
  for (const [r, c] of l) { mots[r] = reagir(p, r, c); (s.dernier ??= {})[r] = c;
    if (r === 'gardien') { if (c === 0) { plus(r, 14); bouger(p, 'supporters', 1.5); } if (c === 1) { if ((d ?? 0) < 0) plus(r, -10); else { plus(r, 8); bouger(p, 'supporters', 1); } } if (c === 2) plus(r, -2); if (s.amitie[r] >= 60 && !s.fidele) { s.fidele = true; assurerSupporters(p).noyau += 4; } }
    if (r === 'cuisiniere') { if (c === 0) { plus(r, 14); s.recette = true; } if (c === 1) { plus(r, 12); assurerSupporters(p).noyau += 2; bouger(p, 'benevoles', 2); } if (c === 2) { plus(r, 5); s.promesse = addDays(p.date, 100); } }
    if (r === 'delegue') { if (c === 0) { plus(r, 12); s.boite = true; } if (c === 1) { plus(r, 16); bouger(p, 'reputation', .5); } if (c === 2) { plus(r, 6); bouger(p, 'supporters', .5); } } }
  s.date = p.date; s.fois++; bouger(p, 'commune', 1.5); p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le président a passé l’après-midi à la maison de repos. Il est rentré avec trois parts de tarte.' });
  return { ok: true, texte: s.promesse ? 'Dans le couloir, l’infirmière vous glisse : « Revenez vraiment, hein. »' : 'Sur le parking, vous avez encore de la tarte dans la poche.', mots };
}
/** La réaction, tout de suite, avant même de se lever. */
export function reagir(p: Partie, r: Resident, c: 0 | 1 | 2): string {
  const d = dernier(p), s = p.entraide?.repos;
  if (r === 'gardien') return c === 0 ? ((d ?? 0) < 0 ? 'Il hoche la tête. « De mon temps, je l’aurais eu, celui-là. »' : 'Il rejoue l’arrêt de 1971, assis. Deux verres y passent.') : c === 1 ? ((d ?? 0) < 0 ? 'Il sort le journal de sous sa couverture. « Et ça, c’est quoi ? »' : '« Cinq à zéro ? » Il sait très bien. Il est ravi.') : '« Il pleut. J’ai une fenêtre, merci. »';
  if (r === 'cuisiniere') return c === 0 ? (s?.recette ? '« Trop de sel. » Elle finit l’assiette.' : 'Elle la dicte sans respirer. Le secret, c’est le sirop. Ne le dites à personne.') : c === 1 ? 'Elle a déjà son manteau. Le match est dans quatre jours.' : 'Elle note la date sur le calendrier. Au stylo.';
  return c === 0 ? (s?.boite ? 'Il regarde longtemps. « C’est mal éclairé. »' : 'Il la porte jusqu’à la voiture. Il a refermé le coffre lui-même.') : c === 1 ? 'Des billets, des photos, une dent. « Celle-là, c’est une longue histoire. »' : 'Il se redresse d’un coup. Il se souvient du nom, de la rue et de la plaque.';
}

/* ---------- La collecte de sang ---------- */
export const demandeSang = (p: Partie) => { const d = p.entraide?.sang?.demande; return d && p.date <= addDays(d.recue, 9) && p.date < d.jour ? d : null; };
/** Ce que la buvette ne vendra pas ce soir-là. */
export const manqueBuvette = (p: Partie, salle: 'toute' | 'moitie'): number => petit(p, salle === 'toute' ? 280 : 110);
export function repondreSang(p: Partie, r: 'toute' | 'moitie' | 'non'): Resultat {
  const d = demandeSang(p), s = p.entraide?.sang; if (!d || !s) return NON; delete s.demande; if (r === 'non') { bouger(p, 'commune', -1); return { ok: true, texte: 'Ils iront à la salle paroissiale. Il y fait froid, mais le curé a dit oui.' }; }
  s.accord = { jour: d.jour, salle: r }; return { ok: true, texte: r === 'toute' ? 'La soirée cartes est reportée. Les joueurs de cartes ont demandé si ça faisait mal.' : 'Les lits d’un côté, le bar de l’autre. Un rideau entre les deux, et beaucoup de confiance.' };
}
export const sangDuJour = (p: Partie) => { const a = p.entraide?.sang?.accord; return a && a.jour === p.date ? a : null; };
export const donneursSang = (p: Partie): number => { const a = p.entraide?.sang; return Math.round((a?.accord?.salle === 'moitie' ? 16 : 26) + Math.min(14, assurerSupporters(p).noyau / 8) + (a?.habitues ?? 0) * .5); };
/** « bien » : la part des donneurs rattrapés à temps, avec une gaufre et un jus (0 à 1). */
export function finirSang(p: Partie, bien: number): Resultat {
  const a = sangDuJour(p), s = p.entraide?.sang; if (!a || !s) return NON; const n = donneursSang(p), k = Math.max(0, Math.min(1, bien)), c = manqueBuvette(p, a.salle); mouvement(p, 'buvette', -c); s.poches += n; s.habitues = Math.round(n * (.3 + k * .5)); s.derniere = p.date; delete s.accord;
  bouger(p, 'commune', 3 + 2 * k); bouger(p, 'supporters', 1); bouger(p, 'reputation', .6 + .6 * k); if (k >= .8) bouger(p, 'abonnes', 2); p.nouvelles.push({ date: p.date, type: 'club', texte: `${n} poches de sang au clubhouse. Le plus grand défenseur du club a regardé l’aiguille, puis le plafond, puis plus rien.` });
  return { ok: true, texte: `${n} poches. ${k >= .8 ? `${s.habitues} donneurs ont déjà noté la prochaine date.` : 'Certains sont repartis un peu blancs, et un peu vexés.'} ${euros(c)} de moins au bar.` };
}
function passerSang(p: Partie): void { const a = p.entraide?.sang?.accord; if (a && p.date > a.jour) terminerSansVous(p); }
/** Vous n'y étiez pas : la collecte a eu lieu quand même. */
function terminerSansVous(p: Partie): void { const s = p.entraide!.sang!, a = s.accord!, n = donneursSang(p); mouvement(p, 'buvette', -manqueBuvette(p, a.salle)); s.poches += n; s.habitues = Math.round(n * .45); s.derniere = a.jour; delete s.accord; bouger(p, 'commune', 3); p.nouvelles.push({ date: p.date, type: 'club', texte: `${n} poches de sang au clubhouse, et une collation qui a duré plus longtemps que le reste.` }); }

/* ---------- La crue ---------- */
export const PORTES: Record<Porte, { nom: string; dit: string; tours: 1 | 2; urgence: 1 | 2 | 3; aidee: string; perdue: string }> = {
  dame: { nom: 'Madame Renard', dit: 'Elle fait signe de l’étage, avec son chat sous le bras.', tours: 1, urgence: 3, aidee: 'Elle descend sur le dos de votre gardien. Le chat griffe.', perdue: 'Les pompiers sont passés avant vous. Le chat vous en veut.' },
  boulangerie: { nom: 'La boulangerie', dit: 'Le four est au rez-de-chaussée. L’eau monte vers la pâte.', tours: 2, urgence: 2, aidee: 'Le four est sec. Demain, il y aura du pain pour toute la rue.', perdue: 'Le four est noyé. Il faudra des mois.' },
  ecole: { nom: 'La petite école', dit: 'Des dessins flottent déjà dans le couloir.', tours: 2, urgence: 1, aidee: 'Les bancs sont empilés, les dessins sèchent sur un fil.', perdue: 'Les enfants feront classe ailleurs jusqu’à Pâques.' },
  garage: { nom: 'Le garage', dit: 'Trois voitures de clients, et l’eau aux pare-chocs.', tours: 1, urgence: 1, aidee: 'Trois voitures poussées à la main. Votre ailier a découvert le frein à main.', perdue: 'Les voitures démarrent encore. À la rame.' },
  famille: { nom: 'La famille Diallo', dit: 'Quatre enfants, un bébé, et la chaudière à la cave.', tours: 1, urgence: 2, aidee: 'Les enfants trouvent que c’est la meilleure journée de l’année.', perdue: 'Ils sont partis chez une tante, à trente kilomètres.' },
};
/** Trois demi-journées, avec les joueurs, deux pompes et une barque empruntée. */
export const TOURS_CRUE = 3;
/** Une crue tous les cinq ou six ans, l'hiver ou un jour d'orage de juillet ; jamais en ville. */
export function dateCrue(p: Partie, an: number): string | null { if (enPro(p)) return null; const r = Rng.fromSeed(`crue:${p.seed}:${an}`); if (!r.chance(.18)) return null; return r.chance(.3) ? `${an}-07-${String(12 + r.int(0, 6)).padStart(2, '0')}` : `${an}-${r.chance(.5) ? '01' : '02'}-${String(3 + r.int(0, 20)).padStart(2, '0')}`; }
export const crueEnCours = (p: Partie) => { const c = p.entraide?.crue; return c && p.date >= c.date && p.date <= addDays(c.date, 6) ? c : null; };
export const eauAuVillage = (p: Partie): boolean => !!crueEnCours(p);
export const crueAFaire = (p: Partie): boolean => { const c = crueEnCours(p); return !!c && !c.finie; };
export const coutRefuge = (p: Partie, o: 'tout' | 'salle'): number => petit(p, o === 'tout' ? 420 : 150);
export function ouvrirRefuge(p: Partie, o: 'tout' | 'salle'): Resultat {
  const c = crueEnCours(p); if (!c || c.ouvert || c.finie) return NON; const x = coutRefuge(p, o); if (!peutPayer(p, x)) return manque(x); mouvement(p, 'événements', -x); c.ouvert = o; bouger(p, 'commune', o === 'tout' ? 6 : 3); bouger(p, 'supporters', o === 'tout' ? 3 : 1);
  return { ok: true, texte: o === 'tout' ? 'Des matelas jusque dans la douche des visiteurs. Quelqu’un a fait de la soupe pour quarante.' : 'Des chaises, du café, une prise pour les téléphones. C’est déjà beaucoup.' };
}
/** Les maisons aidées, dans l'ordre. Le reste, l'eau l'a pris. */
export function finirCrue(p: Partie, aidees: Porte[]): Resultat {
  const c = crueEnCours(p), l = [...new Set(aidees)]; if (!c || c.finie || l.reduce((n, x) => n + PORTES[x].tours, 0) > TOURS_CRUE) return NON; c.finie = true; c.aidees = l; c.perdues = (Object.keys(PORTES) as Porte[]).filter((x) => !l.includes(x)); const v = assurerVie(p), m = (etat(p).merci ??= []), dire = (porte: Porte, quoi: string) => m.push({ porte, date: p.date, quoi });
  if (l.includes('dame')) { bouger(p, 'commune', 4); dire('dame', 'Elle vient à chaque match, avec le chat'); assurerSupporters(p).noyau += 2; }
  if (l.includes('boulangerie')) { v.sponsors.push({ id: `s${v.nextId++}`, nom: 'Boulangerie du Pont', montant: petit(p, 450), saison: p.pyramid.year, emplacement: 'panneau', jusqua: p.pyramid.year + 1, depuis: p.pyramid.year, fidele: true, verse: petit(p, 450) }); mouvement(p, 'sponsors', petit(p, 450)); dire('boulangerie', 'Un panneau au bord du terrain, et des croissants le dimanche'); }
  if (l.includes('ecole')) { bouger(p, 'enfants', 4); dire('ecole', 'Quatre inscriptions, et un dessin de barque au clubhouse'); }
  if (l.includes('garage')) { mouvement(p, 'sponsors', petit(p, 300)); dire('garage', 'Il a payé la pompe, et il refuse qu’on en parle'); }
  if (l.includes('famille')) { const r = Rng.fromSeed(`crue-merci:${p.seed}:${p.date}`); arrive(p, r, 'Aidé pendant la crue', 'parent', 'buvette'); bouger(p, 'enfants', 1); dire('famille', 'Le père tient le bar, l’aîné garde les buts'); }
  bouger(p, 'supporters', 2 * l.length); bouger(p, 'reputation', l.length); p.nouvelles.push({ date: p.date, type: 'club', texte: `Crue : le club a passé trois jours dans l’eau avec le village. ${l.map((x) => PORTES[x].nom).join(', ')} : au sec.` });
  return { ok: true, texte: 'L’eau redescend. Il reste de la boue jusqu’aux genoux, et des gens qui se tutoient.' };
}

/* ---------- Au fil des jours ---------- */
export function entraideJour(p: Partie): void {
  const e = p.entraide; if (e) { passerSang(p); const s = e.sang; if (s?.demande && p.date > addDays(s.demande.recue, 9)) delete s.demande; const r = e.repos; if (r?.promesse && p.date > r.promesse) { delete r.promesse; r.amitie.cuisiniere = clamp(r.amitie.cuisiniere - 20); p.nouvelles.push({ date: p.date, type: 'club', texte: 'À la maison de repos, Odette a barré une date sur son calendrier.' }); } if (r?.recette && debutDeMois(p.date)) mouvement(p, 'buvette', petit(p, 45)); }
  const an = Number(p.date.slice(0, 4)); if (dateCrue(p, an) === p.date) { etat(p).crue = { date: p.date }; p.nouvelles.push({ date: p.date, type: 'club', texte: 'La rivière est sortie cette nuit. Le bas du village a de l’eau aux genoux. Le club, plus haut, est au sec.' }); }
  if (aDeja(p, 'collecte')) {
    // Promis dans la lettre : quatre fois par an, sans qu'on doive redemander.
    if (weekday(p.date) === 1 && !enPro(p) && MOIS_COLLECTE.includes(p.date.slice(5, 7)) && Number(p.date.slice(8)) <= 7 && !e?.sang?.accord) { const s = (etat(p).sang ??= { poches: 0, habitues: 0 }); delete s.demande; s.accord = { jour: prochaineCollecte(p.date), salle: 'moitie' }; }
    return;
  }
  if (weekday(p.date) === 1 && !enPro(p) && !e?.sang?.demande && !e?.sang?.accord && (!e?.sang?.derniere || daysBetween(e.sang.derniere, p.date) > 150)) { const m = p.date.slice(5, 7); if (['10', '02', '05'].includes(m) && Rng.fromSeed(`sang:${p.seed}:${p.date}`).chance(.3)) { const s = (etat(p).sang ??= { poches: 0, habitues: 0 }); s.demande = { recue: p.date, jour: addDays(p.date, 17) }; } }
}
/** La collecte ou la crue : ce jour-là, l'avance rapide s'arrête. */
export const rendezVousEntraide = (p: Partie): string | null => (sangDuJour(p) ? 'La collecte de sang est ce soir, au clubhouse.' : p.entraide?.crue?.date === p.date ? 'La rivière est dans la rue. On frappe à la porte du clubhouse.' : null);
