/**
 * Le kop : trois meneurs avec leur caractère, leur local et ses règles, la banderole qu'ils peignent selon ce que le président a décidé,
 * et le nom d'une légende ou d'un vieux bénévole sur la tribune. Ne pas aller les voir ne coûte rien.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { prochainRendezVous } from './core.ts';
import { enPro } from './grandclub.ts';
import { legendes } from './memoire.ts';
import { estDerby } from './rivalites.ts';
import { assurerStade } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVie, debutDeMois, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
const taille = (p: Partie) => (enPro(p) ? (niveau(p) === 1 ? 12 : 6) : Math.min(2, Math.sqrt(ECHELLE[niveau(p)]!.spect / 60)));
const rond = (x: number, k = 10) => Math.round(x / k) * k;

export type Meneur = 'capo' | 'tambour' | 'doyenne';
export type DemandeKop = 'prix' | 'tambour' | 'car' | 'saluer' | 'parole';
export type ReponseKop = 'oui' | 'moitie' | 'non';
export type RegleLocal = 'cles' | 'frigo' | 'fumis';
export type TonBanderole = 'pour' | 'contre' | 'neutre';
export interface Banderole { texte: string; ton: TonBanderole }
export interface EtatKop {
  confiance: Record<Meneur, number>;
  /** Le président a poussé la porte : à partir de là seulement, le kop compte avec lui. */ vu?: true;
  demande?: { date: string; expire: string; qui: Meneur; quoi: DemandeKop };
  derniere?: string;
  local?: { depuis: string } & Record<RegleLocal, boolean>;
  tambour?: true;
  /** Ce que le président a fait de la prochaine banderole. */ peinte?: Banderole & { sort: 'laissee' | 'refusee' | 'changee' };
  /** Ce qui pendait au dernier match ici. */ pendue?: Banderole & { date: string };
  /** Le dernier geste, qui finit sur un drap. */ trace?: { date: string; quoi: 'oui' | 'non' | 'nom' | 'vendu'; nom?: string };
  greve?: true;
  tribune?: { nom: string; note: string; date: string };
}
export const obstacleKop = (p: Partie): string | null => (assurerSupporters(p).clubSupporters ? null : 'Fondez d’abord un club de supporters.');
export const kopDe = (p: Partie): EtatKop => (p.kop ??= { confiance: { capo: 45, tambour: 60, doyenne: 55 } });
export const confianceKop = (p: Partie): number => { const c = p.kop?.confiance; return c ? (c.capo + c.tambour + c.doyenne) / 3 : 53; };

export const MENEURS: Record<Meneur, { role: string; caractere: string }> = {
  capo: { role: 'Le meneur', caractere: 'Il parle fort et retient tout. Un non franc lui va, un demi-oui jamais.' },
  tambour: { role: 'Le tambour', caractere: 'Il est là pour chanter. Un petit geste, et il oublie le reste.' },
  doyenne: { role: 'La doyenne', caractere: 'Quarante ans au premier rang. Elle aime qu’on coupe la poire en deux.' },
};
export function nomMeneur(p: Partie, m: Meneur): string {
  const s = assurerSupporters(p).clubSupporters, r = Rng.fromSeed(`kop:${p.seed}:${p.clubId}`), noms = ['Dumont', 'Wéry', 'Thys', 'Leclercq', 'Goffin', 'Hardy', 'Pirotte', 'Mahy'], h = ['Ludo', 'Greg', 'Steve', 'Johnny'], i = r.int(0, 7), j = r.int(0, 3);
  return m === 'capo' ? (s && !/^(Cindy|Tatiana|Mélanie|Jessica) /.test(s.responsable) ? s.responsable : `${h[j]} ${noms[i]}`) : m === 'tambour' ? `Titi ${noms[(i + 3) % 8]}` : `Monique ${noms[(i + 5) % 8]}`;
}

/* ---------- Les demandes ---------- */
export const coutDemande = (p: Partie, q: DemandeKop, r: ReponseKop): number => (r === 'non' ? 0 : rond((q === 'tambour' ? 180 : q === 'car' ? 240 : q === 'prix' && r === 'moitie' ? 120 : 0) * taille(p) * (r === 'oui' ? 1 : .5)));
export function motsDemande(p: Partie, q: DemandeKop): { dit: string; oui: string; moitie: string; non: string } {
  const c = (r: ReponseKop) => euros(coutDemande(p, q, r)), prix = euros(assurerVie(p).prixEntree - 1);
  switch (q) {
    case 'prix': return { dit: 'L’entrée est trop chère. Mon neveu regarde le match par-dessus la haie.', oui: `L’entrée à ${prix}`, moitie: `Gratuit pour leurs enfants, ${c('moitie')}`, non: 'Le prix reste le prix' };
    case 'tambour': return { dit: 'Mon tambour est mort dimanche. J’ai fini sur une poubelle. On aurait dit une poubelle.', oui: `Un tambour neuf, ${c('oui')}`, moitie: `La moitié, ${c('moitie')}`, non: 'La poubelle sonnait bien' };
    case 'car': return { dit: 'Pour le prochain déplacement, il manque le car. On a déjà le chauffeur, il chante.', oui: `Le car entier, ${c('oui')}`, moitie: `La moitié du car, ${c('moitie')}`, non: 'Chacun sa voiture' };
    case 'saluer': return { dit: 'Quand ils perdent, ils filent au vestiaire. Qu’ils viennent nous regarder en face.', oui: 'Toute l’équipe viendra', moitie: 'Le capitaine viendra', non: 'On ne salue pas une défaite' };
    case 'parole': return { dit: 'On remplit la tribune, et on apprend tout dans le journal. On veut une chaise au comité.', oui: 'Une chaise à chaque réunion', moitie: 'Une chaise par trimestre', non: 'Le comité a assez de chaises' };
  }
}
/** Chacun réagit selon son caractère. */
export const HUMEUR_REPONSE: Record<Meneur, Record<ReponseKop, number>> = { capo: { oui: 10, moitie: -5, non: -4 }, tambour: { oui: 10, moitie: 4, non: -9 }, doyenne: { oui: 7, moitie: 9, non: -8 } };
const serie = (p: Partie, ok: (d: number) => boolean) => { const l = p.matchs.filter((m) => m.homeId === p.clubId || m.awayId === p.clubId).slice(-3); return l.length === 3 && l.every((m) => ok((m.result.homeGoals - m.result.awayGoals) * (m.homeId === p.clubId ? 1 : -1))); };
function demandesPossibles(p: Partie): [Meneur, DemandeKop][] {
  const l: [Meneur, DemandeKop][] = [['capo', 'parole']], s = assurerSupporters(p), v = assurerVie(p); if (v.prixEntree > 2 && v.prixEntree >= ECHELLE[niveau(p)]!.entree) l.push(['doyenne', 'prix'], ['doyenne', 'prix']); if (!p.kop?.tambour) l.push(['tambour', 'tambour'], ['tambour', 'tambour']); if (s.prevus?.car === undefined) l.push(['tambour', 'car'], ['doyenne', 'car']); if (serie(p, (d) => d <= 0)) l.push(['capo', 'saluer'], ['capo', 'saluer'], ['capo', 'saluer']); return l;
}
export const demandeKop = (p: Partie) => { const d = p.kop?.demande; return d && !obstacleKop(p) && p.date >= d.date && p.date <= d.expire ? d : null; };
export function repondreKop(p: Partie, r: ReponseKop): Resultat {
  const d = demandeKop(p), k = p.kop; if (!d || !k) return NON; const cout = coutDemande(p, d.quoi, r), v = assurerVie(p), s = assurerSupporters(p); if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${euros(cout)} en caisse.` }; if (cout) mouvement(p, 'supporters', -cout); delete k.demande; k.vu = true;
  if (r !== 'non') { const plein = r === 'oui'; if (d.quoi === 'prix') { if (plein) v.prixEntree = Math.max(1, v.prixEntree - 1); s.humeur = clamp(s.humeur + (plein ? 4 : 2)); } if (d.quoi === 'tambour') k.tambour = true; if (d.quoi === 'car') (s.prevus ??= {}).car = plein ? 1 : .6; if (d.quoi === 'saluer') { if (p.vestiaire) p.vestiaire.ambiance = clamp(p.vestiaire.ambiance - (plein ? 3 : 1)); s.humeur = clamp(s.humeur + (plein ? 5 : 2)); } if (d.quoi === 'parole') v.comite.confiance = clamp(v.comite.confiance - (plein ? 3 : 1)); }
  for (const m of Object.keys(k.confiance) as Meneur[]) k.confiance[m] = clamp(k.confiance[m] + HUMEUR_REPONSE[m][r] * (m === d.qui ? 1.3 : .5)); if (r !== 'moitie') k.trace = { date: p.date, quoi: r }; if (r === 'non' && k.confiance[d.qui] < 20) k.greve = true;
  const h = HUMEUR_REPONSE[d.qui][r]; return { ok: true, texte: k.greve ? 'Il ramasse son écharpe. « Dimanche, vous entendrez le vent. »' : r === 'oui' ? (d.quoi === 'tambour' ? 'Il l’essaie tout de suite. Le voisin aussi en profite.' : d.quoi === 'saluer' ? 'Promis. Au vestiaire, on lève les yeux au ciel.' : d.quoi === 'parole' ? 'Le comité tousse. Une chaise pliante est commandée.' : 'Une poignée de main. Un peu longue, un peu collante.') : r === 'moitie' ? (h > 0 ? 'On sourit. « Vous savez compter, vous. »' : '« La moitié, c’est ce qu’on donne aux moitiés de supporters. »') : h > -5 ? '« Au moins, c’est clair. »' : 'Un silence. Quelqu’un range les tasses.' };
}

/* ---------- Le local ---------- */
export const REGLES_LOCAL: Record<RegleLocal, { nom: string; oui: string; non: string; effet: string }> = {
  cles: { nom: 'Les clés', oui: 'Ils ont les clés', non: 'Les clés restent au bureau', effet: 'Avec les clés, ils préparent leurs animations sans rien demander. Et rentrent tard.' },
  frigo: { nom: 'Le frigo', oui: 'Le frigo est à eux', non: 'Pas de bière au local', effet: 'Le frigo rapporte un peu au club. Le comité y pense chaque mois.' },
  fumis: { nom: 'Les fumigènes', oui: 'On ferme les yeux', non: 'Interdits, sans discussion', effet: 'Du rouge dans le ciel, et un jour une amende.' },
};
export const coutLocal = (p: Partie): number => (enPro(p) ? 18_000 * (niveau(p) === 1 ? 2 : 1) : 1_600);
export function ouvrirLocal(p: Partie): Resultat {
  if (obstacleKop(p) || p.kop?.local) return NON; const c = coutLocal(p), k = kopDe(p); if (!peutPayer(p, c)) return { ok: false, texte: `Il faut ${euros(c)} en caisse.` }; mouvement(p, 'travaux', -c); k.vu = true; k.local = { depuis: p.date, cles: false, frigo: false, fumis: false }; for (const m of Object.keys(k.confiance) as Meneur[]) k.confiance[m] = clamp(k.confiance[m] + 10); const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 4); s.noyau += Math.max(2, Math.round(s.noyau * .01));
  p.nouvelles.push({ date: p.date, type: 'club', texte: enPro(p) ? 'Le kop a son local, sous la tribune debout.' : 'Le kop a son local : un conteneur, repeint en une nuit aux couleurs du club.' }); return { ok: true, texte: enPro(p) ? 'Les murs étaient gris à midi. Plus maintenant.' : 'Le conteneur est arrivé à dix heures. À midi, il avait déjà des couleurs.' };
}
export function reglerLocal(p: Partie, r: RegleLocal): Resultat { const l = p.kop?.local; if (!l) return NON; l[r] = !l[r]; const k = p.kop!.confiance, d = l[r] ? 4 : -5; k.capo = clamp(k.capo + d * (r === 'fumis' ? 1.6 : 1)); k.tambour = clamp(k.tambour + d); k.doyenne = clamp(k.doyenne + (r === 'fumis' ? -d * .6 : d * .5)); return { ok: true, texte: `${l[r] ? REGLES_LOCAL[r].oui : REGLES_LOCAL[r].non}. ${REGLES_LOCAL[r].effet}` }; }

/* ---------- La banderole ---------- */
const MAJ = (t: string) => t.toLocaleUpperCase('fr');
/** Ce qu'ils peignent pour le prochain match ici, d'après ce qui vient de se passer. */
export function projetBanderole(p: Partie): Banderole {
  const k = p.kop, club = p.pyramid.clubs[p.clubId]!.short, v = assurerVie(p), g = p.garderobe, t = k?.trace && daysBetween(k.trace.date, p.date) <= 35 ? k.trace : null, rdv = prochainRendezVous(p), adv = rdv ? (rdv.homeId === p.clubId ? rdv.awayId : rdv.homeId) : null, b = (texte: string, ton: TonBanderole): Banderole => ({ texte: MAJ(texte), ton });
  if (k?.greve) return b('Aujourd’hui, on se tait', 'contre'); if (t?.quoi === 'vendu') return b('Notre tribune avait un nom', 'contre'); if (t?.quoi === 'nom') return b(`Merci ${t.nom}`, 'pour'); if (g?.retro && !g.retro.porte && g.retro.annee === p.pyramid.year) return b(`${g.retro.epoque} : on y était`, 'pour'); if (t?.quoi === 'non') return b('On avait demandé poliment', 'contre');
  if (v.prixEntree > ECHELLE[niveau(p)]!.entree * 1.3) return b(`${Math.round(v.prixEntree)} euros ? Et le ballon ?`, 'contre'); if (serie(p, (d) => d < 0)) return b('Nous, on est là. Et vous ?', 'contre'); if (t?.quoi === 'oui') return b('Le président écoute', 'pour'); if (serie(p, (d) => d > 0)) return b('Ne réveillez personne', 'pour'); if (g?.exterieur && g.exterieur.note >= 8 && daysBetween(g.exterieur.livre, p.date) < 40) return b('Enfin un beau maillot', 'pour'); if (adv && estDerby(p, adv)) return b('Ici, c’est chez nous', 'neutre'); return b(`${club}, même sous la pluie`, 'neutre');
}
export const banderolePrevue = (p: Partie): Banderole & { sort: 'laissee' | 'refusee' | 'changee' | null } => p.kop?.peinte ?? { ...projetBanderole(p), sort: null };
/** Ce qui pend au kop un jour de match ici : rien tant que le président n'a jamais poussé leur porte. */
export const banderoleDuMatch = (p: Partie, date = p.date): Banderole | null => { if (!p.kop?.vu || obstacleKop(p)) return null; if (p.kop.pendue?.date === date) return p.kop.pendue.texte ? p.kop.pendue : null; const x = banderolePrevue(p); return x.sort === 'refusee' ? null : x; };
export const AUTRES_MOTS = (p: Partie): string[] => [`Allez ${p.pyramid.clubs[p.clubId]!.short}`, 'Merci les bénévoles', 'Le douzième, c’est nous'].map(MAJ);
export function deciderBanderole(p: Partie, x: 'laisser' | 'refuser' | number): Resultat {
  if (obstacleKop(p)) return NON; const k = kopDe(p); if (k.peinte) return NON; k.vu = true; const b = projetBanderole(p), tous = (d: number) => { for (const m of Object.keys(k.confiance) as Meneur[]) k.confiance[m] = clamp(k.confiance[m] + d); };
  if (x === 'laisser') { k.peinte = { ...b, sort: 'laissee' }; if (b.ton === 'contre') { tous(6); const c = assurerVie(p).comite; c.confiance = clamp(c.confiance - 1); return { ok: true, texte: 'Ils n’en reviennent pas. Le comité non plus.' }; } tous(1); return { ok: true, texte: 'Un pouce levé, plein de peinture.' }; }
  if (x === 'refuser') { k.peinte = { ...b, sort: 'refusee' }; tous(b.ton === 'contre' ? -8 : -12); return { ok: true, texte: 'Le drap est roulé sans un mot. Dimanche, il n’y aura que des mains dans les poches.' }; }
  const m = AUTRES_MOTS(p)[x]; if (!m) return NON; if (confianceKop(p) < 45) { tous(-3); return { ok: true, texte: '« On ne peint pas pour le président. » Le drap reste comme il est.' }; } k.peinte = { texte: m, ton: 'neutre', sort: 'changee' }; tous(-1); return { ok: true, texte: 'Ils retournent le drap et recommencent. Il reste assez de peinture, presque.' };
}

/* ---------- Le nom de la tribune ---------- */
export const obstacleTribune = (p: Partie): string | null => (assurerStade(p).installations.tribune.niveau < 1 ? 'Il faut d’abord une tribune.' : p.kop?.tribune ? null : assurerVie(p).sponsors.some((s) => s.emplacement === 'tribune') ? 'Un sponsor a payé pour ce nom, jusqu’à la fin de son contrat.' : null);
export function candidatsTribune(p: Partie): { nom: string; note: string }[] {
  const l: { nom: string; note: string }[] = legendes(p, 2).filter((x) => x.matchs >= 60).map((x) => ({ nom: x.nom, note: `${x.matchs} matchs${x.buts ? `, ${x.buts} but${x.buts > 1 ? 's' : ''}` : ''}` })), b = [...assurerVie(p).benevoles].sort((a, c) => (a.depuis ?? '9').localeCompare(c.depuis ?? '9')).slice(0, 2); for (const [n, x] of b.entries()) l.push({ nom: x.nom, note: x.role === 'terrain' ? 'A tracé plus de lignes que La Poste' : x.role === 'buvette' ? 'Quarante ans de bières, aucune renversée' : n ? 'A les clés de tout, même de ce qui n’a plus de porte' : 'Toujours là avant le premier, parti après le dernier' });
  const r = Rng.fromSeed(`ancien:${p.seed}:${p.clubId}`), m = ['Marcel', 'Fernand', 'Émile', 'Gaston'][r.int(0, 3)]!, n = ['Delvaux', 'Colson', 'Piette', 'Henrard'][r.int(0, 3)]!; l.push({ nom: `${m} ${n}`, note: `Capitaine en ${1958 + r.int(0, 14)}. Il vient encore, avec son coussin` }); return l.slice(0, 4);
}
export function nommerTribune(p: Partie, i: number): Resultat {
  const c = candidatsTribune(p)[i]; if (!c || obstacleTribune(p) || p.kop?.tribune) return NON; const k = kopDe(p), s = assurerSupporters(p), v = assurerVie(p), f = c.nom.split(' ').at(-1)!; k.vu = true; k.tribune = { ...c, date: p.date }; k.trace = { date: p.date, quoi: 'nom', nom: f }; for (const m of Object.keys(k.confiance) as Meneur[]) k.confiance[m] = clamp(k.confiance[m] + (m === 'doyenne' ? 14 : 8)); s.humeur = clamp(s.humeur + 6); s.noyau += Math.max(2, Math.round(s.noyau * .02)); for (const b of v.benevoles) b.motivation = clamp(b.motivation + 4);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `La tribune porte désormais le nom de ${c.nom}.` }); return { ok: true, texte: `Tribune ${c.nom}. Il a cherché son mouchoir, puis celui de sa voisine. Ce nom-là n’est plus à vendre.` };
}
export function retirerNomTribune(p: Partie): Resultat {
  const k = p.kop; if (!k?.tribune) return NON; k.trace = { date: p.date, quoi: 'vendu' }; for (const m of Object.keys(k.confiance) as Meneur[]) k.confiance[m] = clamp(k.confiance[m] - 18); const s = assurerSupporters(p); s.humeur = clamp(s.humeur - 9); p.nouvelles.push({ date: p.date, type: 'club', texte: `Le nom de ${k.tribune.nom} a été dévissé de la tribune.` }); delete k.tribune; return { ok: true, texte: 'Quatre vis. Personne n’a tenu l’échelle.' };
}

/* ---------- Au fil des jours ---------- */
/** Après un match ici : la voix du kop suit la confiance qu'il a en vous. */
export function kopMatch(p: Partie, m: MatchJoue): void {
  const k = p.kop; if (!k?.vu || m.homeId !== p.clubId || obstacleKop(p)) return; const s = assurerSupporters(p); s.humeur = clamp(s.humeur + (k.greve ? -2 : (confianceKop(p) - 50) / 30) + (k.tambour && !k.greve ? .4 : 0) + (k.local?.fumis && !k.greve ? .8 : 0)); const b = banderoleDuMatch(p, m.date); k.pendue = { texte: b?.texte ?? '', ton: b?.ton ?? 'neutre', date: m.date }; delete k.greve; delete k.peinte;
  if (k.local?.fumis && Rng.fromSeed(`fumis:${p.seed}:${m.date}`).chance(.12)) { const a = rond(150 * taille(p), 50); mouvement(p, 'supporters', -a); p.nouvelles.push({ date: m.date, type: 'club', texte: `Fumigènes dans la tribune : très beau, et ${euros(a)} d’amende.` }); }
}
export function kopJour(p: Partie): void {
  if (obstacleKop(p)) return; const k = p.kop, r = Rng.fromSeed(`demande-kop:${p.seed}:${p.date}`);
  if (k?.demande && p.date > k.demande.expire) delete k.demande;
  if (k?.local) { const v = assurerVie(p); if (debutDeMois(p.date) && k.local.frigo) { mouvement(p, 'supporters', rond(35 * taille(p), 5)); v.comite.confiance = clamp(v.comite.confiance - .4); } if (weekday(p.date) === 4 && k.local.cles) { const s = assurerSupporters(p); if (s.prevus?.tifo === undefined && r.chance(.2)) (s.prevus ??= {}).tifo = .7; else if (!enPro(p) && r.chance(.05)) { v.commune.relation = clamp(v.commune.relation - 2); p.nouvelles.push({ date: p.date, type: 'club', texte: 'On a chanté au local jusqu’à trois heures. Les voisins connaissent maintenant les paroles.' }); } } }
  if (weekday(p.date) !== 3 || k?.demande || (k?.derniere && daysBetween(k.derniere, p.date) < 30) || !r.chance(.3)) return; const l = demandesPossibles(p), [qui, quoi] = l[r.int(0, l.length - 1)]!, q = kopDe(p); q.demande = { date: p.date, expire: addDays(p.date, 9), qui, quoi }; q.derniere = p.date;
}
