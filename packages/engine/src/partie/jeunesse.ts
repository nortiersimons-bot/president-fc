/**
 * Les jeunes hors du terrain : le tournoi de Pâques à l'étranger et l'argent qu'il faut réunir, l'école des devoirs, la charte des parents
 * et le sport-études avec une école secondaire. Tout part d'un oui du président ; ce qu'il laisse passer ne coûte rien au club.
 */
import { Rng } from '../rng.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { paques } from './decor.ts';
import { ageGamin, assurerGamins, catGamin, type Gamin } from './gamins.ts';
import { effetGeste } from './gestes.ts';
import { assurerJeunes, CATEGORIES, totalEnfants, type CategorieJeunes } from './jeunes.ts';
import { jourDeMatch } from './mots.ts';
import type { Partie } from './types.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type DestinationPaques = 'hollande' | 'allemagne' | 'espagne';
export type RegleParents = 'arbitre' | 'coach' | 'ligne' | 'merci' | 'voiture';
export type SanctionParent = 'parler' | 'ligne' | 'exclure';
export type EcoleSecondaire = 'athenee' | 'college' | 'technique';
export interface EtatJeunesse {
  voyage?: { annee: number; ou: DestinationPaques; cat: CategorieJeunes; prix: number; part: number; cagnotte: number; tombola?: boolean; lavage?: string; rang?: number; non?: boolean };
  coupes?: { annee: number; ou: DestinationPaques; cat: CategorieJeunes; rang: number }[];
  devoirs?: { depuis: string; enfants: number; qui: string; derniere?: string; subside?: number };
  parents?: { depuis: string; regles: RegleParents[]; calme: number; passes: Record<string, number>; dernier?: string; incident?: { nom: string; gamin?: string; quoi: 'arbitre' | 'coach' | 'enfant'; date: string } };
  etudes?: { depuis: string; ecole: EcoleSecondaire; seances: number[]; note: number; eleves: number; annee: number };
}
export const assurerJeunesse = (p: Partie): EtatJeunesse => (p.jeunesse ??= {});
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const NON: Resultat = { ok: false, texte: '' }, PAS_DE_SOUS: Resultat = { ok: false, texte: 'La caisse ne suit pas.' };
const plaire = (p: Partie, cle: string, gain: number) => { const c = assurerVie(p).commune; c.relation = clamp(c.relation + effetGeste(p, cle, gain)); };
const scolaire = (d: string) => { const m = d.slice(5, 7); return m >= '09' || m <= '05'; };
const noter = (p: Partie, g: Gamin, texte: string) => { g.histoire.push({ date: p.date, texte }); if (g.histoire.length > 12) g.histoire.splice(1, 1); };

/* ---------------------------------------------------------------- le tournoi de Pâques */

export const VOYAGEURS = 14, ACCOMPAGNATEURS = 2, PRIX_LAVAGE = 8, PARTS_PARENTS = [0, 60, 120] as const, EQUIPES_PAQUES = 16;
export const DESTINATIONS: Record<DestinationPaques, { nom: string; note: string; prix: number; villes: string[] }> = {
  hollande: { nom: 'Aux Pays-Bas', note: 'Deux heures de car, des frites', prix: 130, villes: ['Venlo', 'Breda', 'Tilburg'] }, allemagne: { nom: 'En Allemagne', note: 'Une forêt, une grande salle', prix: 165, villes: ['Aachen', 'Trier', 'Bonn'] }, espagne: { nom: 'En Espagne', note: 'Une nuit de car, puis la mer', prix: 260, villes: ['Blanes', 'Girona', 'Figueres'] },
};
export const datePaques = (p: Partie): string => paques(p.pyramid.year + 1);
export const prixTournoi = (ou: DestinationPaques): number => (VOYAGEURS + ACCOMPAGNATEURS) * DESTINATIONS[ou].prix;
const equipeVoyage = (p: Partie): CategorieJeunes | null => [...assurerJeunes(p).equipes].filter((e) => e.enfants >= 8 && ['U11', 'U13', 'U15'].includes(e.cat)).sort((a, b) => Number(b.cat === 'U13') - Number(a.cat === 'U13'))[0]?.cat ?? null;
const voyageDeLAnnee = (p: Partie) => { const v = p.jeunesse?.voyage; return v && v.annee === p.pyramid.year ? v : null; };
export const invitationPaques = (p: Partie): boolean => { const m = p.date.slice(5, 7); return (m === '01' || m === '02') && !voyageDeLAnnee(p) && !!equipeVoyage(p); };
export function accepterTournoi(p: Partie, ou: DestinationPaques | null, part: number = 0): Resultat {
  if (!invitationPaques(p)) return NON; const cat = equipeVoyage(p)!, base = { annee: p.pyramid.year, cat, cagnotte: 0 }; if (!ou) { assurerJeunesse(p).voyage = { ...base, ou: 'hollande', prix: 0, part: 0, non: true }; return { ok: true, texte: 'Une autre année, peut-être.' }; }
  assurerJeunesse(p).voyage = { ...base, ou, prix: prixTournoi(ou), part }; p.nouvelles.push({ date: p.date, type: 'club', texte: `Les ${cat} partiront en tournoi à Pâques. Il manque encore un détail : l’argent.` }); return { ok: true, texte: `Les ${cat} savent déjà qui dormira à côté de qui. Pour l’argent, une boîte à biscuits attend au bar.` };
}
/** Le voyage que l'on prépare, tant qu'il n'est ni fait ni passé. */
export const voyagePrevu = (p: Partie) => { const v = voyageDeLAnnee(p); return v && !v.non && v.rang === undefined && p.date <= addDays(datePaques(p), 1) ? v : null; };
export const resteAReunir = (p: Partie): number => { const v = voyagePrevu(p); return v ? Math.max(0, v.prix - v.cagnotte - v.part * VOYAGEURS) : 0; };
export const lavagePossible = (p: Partie): boolean => { const v = voyagePrevu(p); return !!v && weekday(p.date) === 6 && !jourDeMatch(p) && resteAReunir(p) > 0 && (!v.lavage || daysBetween(v.lavage, p.date) >= 13); };
export function passerLavage(p: Partie, voitures: number): Resultat { if (!lavagePossible(p)) return NON; const v = voyagePrevu(p)!, n = clamp(voitures, 0, 40), m = n * PRIX_LAVAGE + (n >= 8 ? 40 : 0); v.lavage = p.date; v.cagnotte += m; return { ok: true, texte: n >= 8 ? `${m} € dans la boîte. La vôtre est la seule encore sale.` : n >= 1 ? `${m} € dans la boîte, et des enfants plus propres que les voitures.` : 'Surtout une grande bataille d’eau.' }; }
export const tombolaPaques = (p: Partie): number => 120 + totalEnfants(assurerJeunes(p)) * 4;
export function lancerTombola(p: Partie): Resultat { const v = voyagePrevu(p); if (!v || v.tombola) return NON; const m = tombolaPaques(p); v.tombola = true; v.cagnotte += m; return { ok: true, texte: `${m} € de billets vendus. Le premier prix est un jambon. Le deuxième aussi.` }; }
export const departTournoi = (p: Partie): boolean => { const d = datePaques(p); return !!voyagePrevu(p) && !jourDeMatch(p) && p.date >= addDays(d, -2) && p.date <= addDays(d, 1); };
export type GesteRoute = 'arret' | 'sac' | 'chanter';
export type GesteSoir = 'telephone' | 'histoire' | 'chocolat';
export interface TireurPaques { prenom: string; fille: boolean; dit: string; gamin?: string }
/** Trois jours, tirés au sort une fois pour toutes : la route, le soir, les matchs, et trois enfants qui pourraient tirer. */
export function programmeTournoi(p: Partie): { ville: string; route: { dit: string; bon: GesteRoute }; soir: { dit: string; bon: GesteSoir }; matchs: { adv: string; pour: number; contre: number }[]; tireurs: TireurPaques[] } {
  const v = voyageDeLAnnee(p)!, d = DESTINATIONS[v.ou], r = Rng.fromSeed(`tournoi:${p.seed}:${v.annee}`), q = (assurerJeunes(p).equipes.find((e) => e.cat === v.cat)?.qualite ?? 45) / 100, connus = assurerGamins(p).liste.filter((g) => catGamin(p, g) === v.cat), pris = new Set(connus.map((g) => g.prenom));
  const route = r.pick([{ dit: 'Au fond, un petit est très pâle. Il serre son bonnet.', bon: 'arret' as const }, { dit: 'Il pleut, il est tard, et « on arrive quand ? » pour la quatorzième fois.', bon: 'chanter' as const }, { dit: 'Virages. Quelqu’un a mangé trois gaufres.', bon: 'sac' as const }]), soir = r.pick([{ dit: 'Dix heures du soir. Un petit renifle devant sa tente. Il dit que c’est le vent.', bon: 'telephone' as const }, { dit: 'Personne ne dort. Quelqu’un a parlé d’un fantôme.', bon: 'histoire' as const }, { dit: 'Ils ont perdu le dernier match. Silence dans les tentes.', bon: 'chocolat' as const }]);
  const autres = ['Mathis', 'Inaya', 'Gaspard', 'Lou', 'Ismaël'].filter((x) => !pris.has(x)), noms = [...connus.map((g) => ({ prenom: g.prenom, fille: g.fille, gamin: g.id })), ...r.shuffle(autres).map((x) => ({ prenom: x, fille: x === 'Inaya' || x === 'Lou' }))].slice(0, 3), dits = r.shuffle(['a déjà posé le ballon sur le point', 'refait ses lacets pour la troisième fois', 'a marqué deux fois, mais boite un peu']);
  return { ville: r.pick(d.villes), route, soir, matchs: r.shuffle([...d.villes, 'Liberec', 'Reims', 'Gdynia']).slice(0, 3).map((adv) => ({ adv, pour: r.int(0, 2) + (r.chance(q) ? 1 : 0), contre: r.int(0, 2) })), tireurs: noms.map((n, i) => ({ ...n, dit: dits[i]! })) };
}
export function passerTournoi(p: Partie, route: GesteRoute, soir: GesteSoir, tireur: number): Resultat & { but?: boolean; rang?: number } {
  if (!departTournoi(p)) return NON; const v = voyagePrevu(p)!, x = programmeTournoi(p), reste = resteAReunir(p); if (reste > 0) { if (!peutPayer(p, reste)) return PAS_DE_SOUS; mouvement(p, 'jeunes', -reste); }
  const r = Rng.fromSeed(`final:${p.seed}:${v.annee}:${tireur}`), t = x.tireurs[tireur] ?? x.tireurs[0]!, moral = Number(route === x.route.bon) + Number(soir === x.soir.bon), but = r.chance((t.dit.startsWith('a déjà') ? 0.8 : t.dit.startsWith('a marqué') ? 0.6 : 0.35) + moral * 0.08), pts = x.matchs.reduce((a, m) => a + (m.pour > m.contre ? 3 : m.pour === m.contre ? 1 : 0), 0), rang = clamp(Math.round(EQUIPES_PAQUES - 4 - pts * 1.05 - moral - (but ? 2.6 : 0)), 1, EQUIPES_PAQUES);
  v.rang = rang; (assurerJeunesse(p).coupes ??= []).push({ annee: v.annee, ou: v.ou, cat: v.cat, rang }); for (const g of assurerGamins(p).liste) if (catGamin(p, g) === v.cat) { g.envie = clamp(g.envie + 9 + moral * 3); noter(p, g, t.gamin === g.id ? (but ? `Le but du tournoi de Pâques, à ${x.ville}. Le ballon est encore sous son lit.` : `Un tir sur le poteau à ${x.ville}, et quatorze copains pour le relever.`) : `Trois jours à ${x.ville}, une tente, et très peu de sommeil.`); }
  const e = assurerJeunes(p).equipes.find((q) => q.cat === v.cat); if (e) e.qualite = clamp(e.qualite + 2); p.nouvelles.push({ date: p.date, type: 'club', texte: `Les ${v.cat} rentrent de ${x.ville} avec une ${rang === 1 ? 'coupe plus haute que leur gardien' : `${rang}e place`}, et quatorze sacs de linge.` });
  return { ok: true, but, rang, texte: rang === 1 ? 'La coupe a voyagé attachée, avec sa ceinture.' : rang <= 4 ? `${rang}es sur ${EQUIPES_PAQUES}. Dans le car, plus un bruit : ils dorment tous.` : `${rang}es sur ${EQUIPES_PAQUES}. Ils vous demandent déjà la date de l’an prochain.` };
}

/* ---------------------------------------------------------------- l'école des devoirs */

export const PRIX_DEVOIRS = 280, QUESTIONS_DEVOIRS = 3;
export const devoirsOuvrable = (p: Partie): boolean => !p.jeunesse?.devoirs;
export function ouvrirDevoirs(p: Partie): Resultat { if (!devoirsOuvrable(p)) return NON; const b = [...assurerVie(p).benevoles].filter((x) => x.motivation >= 40).sort((a, c) => c.motivation - a.motivation)[0]; if (!b) return { ok: false, texte: 'Il faut un bénévole de bonne humeur pour tenir le local. En ce moment, il n’y en a pas.' }; if (!peutPayer(p, PRIX_DEVOIRS)) return PAS_DE_SOUS; mouvement(p, 'jeunes', -PRIX_DEVOIRS); assurerJeunesse(p).devoirs = { depuis: p.date, enfants: 6, qui: b.nom }; return { ok: true, texte: `Trois tables, des lampes, une boîte de crayons. ${b.nom} ouvre le jeudi à quatre heures.` }; }
export const jeudiDevoirs = (p: Partie): boolean => !!p.jeunesse?.devoirs && weekday(p.date) === 4 && scolaire(p.date) && !jourDeMatch(p) && p.jeunesse.devoirs.derniere !== p.date;
export interface QuestionDevoirs { q: string; tableau: string; choix: string[]; bon: number }
export function questionsDevoirs(p: Partie): QuestionDevoirs[] {
  const r = Rng.fromSeed(`devoirs:${p.seed}:${p.date}`), nombre = (q: string, tableau: string, bon: number, pas: number, unite = ''): QuestionDevoirs => { const l = r.shuffle([bon, bon + pas, Math.max(0, bon - pas)]); return { q, tableau, choix: l.map((x) => `${x}${unite}`), bon: l.indexOf(bon) }; }, mots = (q: string, bon: string, faux: [string, string]): QuestionDevoirs => { const l = r.shuffle([bon, ...faux]); return { q, tableau: '…', choix: l, bon: l.indexOf(bon) }; };
  const v = r.int(2, 6), n = r.int(1, 4), g = r.int(3, 8), l = r.int(8, 11) * 10, h = r.int(4, 6) * 10, prix = r.int(3, 9), eq = r.int(3, 6);
  return r.shuffle([nombre(`« ${v} victoires et ${n} nuls. Ça fait combien de points ? »`, `${v} × 3 + ${n}`, v * 3 + n, 2), nombre(`« ${g} buts en ${g * 2} matchs. En ${g * 6} matchs, si ça continue ? »`, `${g} × 3`, g * 3, g), nombre('« Combien de tours pour faire le bord du terrain deux fois ? Non. Combien de mètres ? »', `2 × (${l} + ${h}) × 2`, (l + h) * 4, 40, ' m'), nombre(`« ${eq} paires de chaussettes à ${prix} €. J’ai combien à payer ? »`, `${eq} × ${prix}`, eq * prix, prix, ' €'), nombre('« Le match commence à 15 h. Avec la mi-temps, il finit à quelle heure ? 15 h et combien ? »', '45 + 15 + 45', 105, 15, ' min'),
    mots('« Les ballons que j’ai… gonflé, avec un s ou pas ? »', 'gonflés', ['gonflé', 'gonfler']), mots('« Ils ont… gagner ? gagné ? »', 'gagné', ['gagner', 'gagnés']), mots('« Un cheval, des chevaux. Un journal, des… »', 'journaux', ['journals', 'journeaux'])]).slice(0, QUESTIONS_DEVOIRS);
}
export function passerDevoirs(p: Partie, justes: number): Resultat {
  if (!jeudiDevoirs(p)) return NON; const d = p.jeunesse!.devoirs!; d.derniere = p.date; for (const g of assurerGamins(p).liste) if (ageGamin(p, g) <= 14) { g.envie = clamp(g.envie + (justes >= 2 ? 2 : 1)); if (justes >= 2 && g.souci?.quoi === 'ecole') { delete g.souci; g.envie = clamp(g.envie + 12); noter(p, g, 'Les dictées du jeudi, au clubhouse. Neuf sur dix à Noël.'); } }
  if (justes >= 2 && effetGeste(p, 'devoirs', 1.2) >= 1 && d.enfants < 16) d.enfants++; plaire(p, 'devoirs-commune', 1); return { ok: true, texte: justes >= 3 ? '« Vous étiez fort à l’école ? » Vous changez de sujet.' : justes === 2 ? 'Une faute. Il l’entoure en rouge, avec beaucoup de plaisir.' : '« C’est pas grave, dit le petit. Moi aussi je me trompe. »' };
}
export function subsideDevoirs(p: Partie): Resultat { const d = p.jeunesse?.devoirs; if (!d || d.subside === p.pyramid.year) return NON; d.subside = p.pyramid.year; const r = Rng.fromSeed(`subside-devoirs:${p.seed}:${p.pyramid.year}`); if (!r.chance(0.5 + assurerVie(p).commune.relation / 220)) return { ok: false, texte: 'La commune trouve l’idée formidable. Elle n’a plus un sou.' }; const m = 350 + d.enfants * 40; mouvement(p, 'subsides', m); return { ok: true, texte: `La commune donne ${m} €, et une boîte de craies.` }; }

/* ---------------------------------------------------------------- la charte des parents */

export const REGLES_PARENTS: Record<RegleParents, string> = { arbitre: 'L’arbitre a quinze ans. On le laisse apprendre.', coach: 'Un seul entraîneur à la fois. Pas vous.', ligne: 'On regarde de derrière la ligne.', merci: 'On applaudit les deux équipes.', voiture: 'Dans la voiture, on parle d’autre chose.' };
export const REGLES_PARENTS_MAX = 3;
export function signerParents(p: Partie, l: RegleParents[]): Resultat { const j = assurerJeunesse(p), x = [...new Set(l)].slice(0, REGLES_PARENTS_MAX); if (j.parents || x.length < REGLES_PARENTS_MAX) return NON; j.parents = { depuis: p.date, regles: x, calme: 60, passes: {} }; return { ok: true, texte: 'Quarante signatures. Une a été faite à la place d’un papa, au feutre vert.' }; }
const FAUTES = { arbitre: { titre: 'Il a fait pleurer l’arbitre. L’arbitre a quinze ans.', dit: '« Mais il y avait main ! Tout le monde l’a vu ! »', grave: 1 }, coach: { titre: 'Il donne ses consignes plus fort que le formateur.', dit: '« Moi, je dis juste ce que tout le monde pense. »', grave: 0 }, enfant: { titre: 'Il a crié sur un petit de l’autre équipe.', dit: '« Il a taclé le mien. On est où, là ? »', grave: 1 } } as const;
const feminin = (p: Partie, i: { nom: string; gamin?: string }) => { const g = i.gamin ? p.gamins?.liste.find((x) => x.id === i.gamin) : undefined; return g ? g.parent.lien === 'maman' || g.parent.lien === 'mamie' : estPrenomFeminin(i.nom); };
const elle = (t: string, femme: boolean) => (femme ? t.replace(/^Il /, 'Elle ').replace('samedi, il sera', 'samedi, elle sera').replace('blanc de', 'blanche de') : t);
export const incidentParent = (p: Partie) => { const i = p.jeunesse?.parents?.incident; return i && daysBetween(i.date, p.date) <= 14 ? { ...i, ...FAUTES[i.quoi], titre: elle(FAUTES[i.quoi].titre, feminin(p, i)), femme: feminin(p, i), deja: p.jeunesse!.parents!.passes[i.nom] ?? 0 } : null; };
export const SANCTIONS_PARENT: Record<SanctionParent, { nom: string; note: string }> = { parler: { nom: 'Lui parler', note: 'Un café, dix minutes' }, ligne: { nom: 'Un mois plus loin', note: 'Derrière l’autre ligne' }, exclure: { nom: 'Plus cette saison', note: 'Le petit, lui, reste' } };
export function sanctionnerParent(p: Partie, x: SanctionParent): Resultat {
  const i = incidentParent(p), c = p.jeunesse?.parents; if (!i || !c) return NON; const d = (Object.keys(SANCTIONS_PARENT) as SanctionParent[]).indexOf(x) - Math.min(2, i.grave + (i.deja ? 1 : 0)), g = i.gamin ? assurerGamins(p).liste.find((q) => q.id === i.gamin) : undefined; c.passes[i.nom] = i.deja + 1; delete c.incident; c.dernier = p.date; c.calme = clamp(c.calme + (d === 0 ? 9 : d < 0 ? -7 : -2));
  if (g) { g.envie = clamp(g.envie + (d === 0 ? 6 : d < 0 ? -3 : -6)); if (d === 0) { g.parent.humeur = 'calme'; noter(p, g, `Depuis que ${g.parent.nom} se tait au bord du terrain, il paraît qu’on s’y amuse mieux.`); } }
  return { ok: true, texte: elle(d === 0 ? (x === 'parler' ? 'Il regarde ses chaussures. « Mon fils m’a dit la même chose. »' : x === 'ligne' ? 'Il part sans un mot. Et samedi, il sera de l’autre côté, avec un café.' : 'Silence le long de la barrière. Puis quelqu’un applaudit.') : d < 0 ? 'Il promet. Derrière lui, les autres parents lèvent les yeux au ciel.' : 'Il s’en va, blanc de colère. Le petit ne lève plus la tête.', i.femme) };
}

/* ---------------------------------------------------------------- le sport-études */

export const SEANCES_ETUDES = 3;
export const JOURS_ECOLE = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'] as const;
export const ECOLES_SECONDAIRES: Record<EcoleSecondaire, { nom: string; note: string }> = { athenee: { nom: 'L’athénée', note: 'Stricte, tout près' }, college: { nom: 'Le collège', note: 'Un beau terrain, des principes' }, technique: { nom: 'L’institut technique', note: 'Une salle de sport neuve' } };
export type Cours = 'Maths' | 'Français' | 'Sciences' | 'Néerlandais' | 'Histoire' | 'Géo' | 'Dessin' | 'Étude' | 'Gym';
const POIDS_COURS: Record<Cours, number> = { Maths: 0, Français: 0, Sciences: 0.2, Néerlandais: 0.2, Histoire: 0.6, Géo: 0.6, Dessin: 1, Étude: 1, Gym: 1 };
export const prixEtudes = (p: Partie): number => (niveau(p) <= 3 ? 14_000 : 1_400);
export const empechementEtudes = (p: Partie): string | null => (assurerJeunes(p).equipes.some((e) => CATEGORIES.indexOf(e.cat) >= 3 && e.enfants >= 5) ? null : 'Il faut d’abord une équipe d’U13 au moins.');
export const etudesNegociables = (p: Partie): boolean => !empechementEtudes(p) && p.jeunesse?.etudes?.annee !== p.pyramid.year;
/** Dix demi-journées : lundi matin, lundi après-midi, mardi matin… */
export function grilleEcole(p: Partie, k: EcoleSecondaire): Cours[] { return Rng.fromSeed(`grille:${p.seed}:${p.clubId}:${k}:${p.pyramid.year}`).shuffle<Cours>(['Maths', 'Français', 'Sciences', 'Néerlandais', 'Maths', 'Histoire', 'Géo', 'Dessin', 'Étude', 'Gym']); }
export const jourDe = (i: number) => Math.floor(i / 2);
export function jugerHoraire(p: Partie, k: EcoleSecondaire, l: number[]): { note: number; dit: string } { const g = grilleEcole(p, k), j = [...l].sort((a, b) => a - b), dur = l.find((i) => POIDS_COURS[g[i]!] < 0.5), suite = j.filter((x, i) => i && jourDe(x) - jourDe(j[i - 1]!) <= 1).length, note = Math.round(clamp(l.reduce((a, i) => a + POIDS_COURS[g[i]!], 0) - suite * 0.35, 0, 3) * 10) / 10; return { note, dit: dur !== undefined ? `« ${g[dur]} ? Vous plaisantez. Ils ont un bulletin, vous savez. »` : suite ? '« Deux jours de suite ? Ils vont dormir sur mes tables. »' : note >= 2.8 ? '« Vous avez déjà été professeur, vous. »' : '« Cela peut se faire. »' }; }
export function signerEtudes(p: Partie, k: EcoleSecondaire, l: number[]): Resultat { const x = [...new Set(l)]; if (!etudesNegociables(p) || x.length !== SEANCES_ETUDES) return NON; const n = jugerHoraire(p, k, x).note; if (n < 1.2) return { ok: false, texte: '« Non. Revenez avec autre chose que mes heures de maths. »' }; const c = prixEtudes(p); if (!peutPayer(p, c)) return PAS_DE_SOUS; mouvement(p, 'jeunes', -c); const e = assurerJeunesse(p), eleves = e.etudes?.ecole === k ? e.etudes.eleves : 6 + Math.round(n * 2); e.etudes = { depuis: e.etudes?.depuis ?? p.date, ecole: k, seances: x.sort((a, b) => a - b), note: n, eleves, annee: p.pyramid.year }; if (!e.etudes.depuis || e.etudes.depuis === p.date) p.nouvelles.push({ date: p.date, type: 'club', texte: 'Des élèves s’entraînent maintenant pendant les heures d’école. Aucun n’a protesté.' }); return { ok: true, texte: `${eleves} élèves inscrits. Une condition : le ballon reste au vestiaire pendant les cours.` }; }

/* ---------------------------------------------------------------- les semaines, puis l'été */

export function jeunesseJour(p: Partie): void {
  const e = p.jeunesse; if (!e) return; const jour = weekday(p.date);
  if (e.parents && jour === 6 && scolaire(p.date)) { const c = e.parents, r = Rng.fromSeed(`parents:${p.seed}:${p.date}`); if (!incidentParent(p) && (!c.dernier || daysBetween(c.dernier, p.date) >= 35) && daysBetween(c.depuis, p.date) >= 7 && r.chance(0.42 - c.calme / 400)) { const g = assurerGamins(p).liste.find((x) => x.parent.humeur === 'bruyant' || x.parent.humeur === 'ambitieux'), ancien = Object.keys(c.passes)[0], nom = g ? g.parent.nom : ancien && r.chance(0.5) ? ancien : r.pick(['Philippe', 'Didier', 'Steve', 'Hakim']), quoi = r.pick(['arbitre', 'coach', 'enfant'] as const); c.incident = { nom, ...(g ? { gamin: g.id } : {}), quoi, date: p.date }; c.dernier = p.date; } }
  if (jour !== 1) return; if (e.etudes && e.etudes.annee >= p.pyramid.year - 1) for (const q of assurerJeunes(p).equipes) if (CATEGORIES.indexOf(q.cat) >= 3) q.qualite = clamp(q.qualite + 0.08 * e.etudes.note); if (e.parents) e.parents.calme = clamp(e.parents.calme + (60 - e.parents.calme) * 0.03);
}
export function jeunesseNouvelleSaison(p: Partie): void { const e = p.jeunesse; if (!e) return; const t = e.etudes; if (t && t.annee >= p.pyramid.year - 1) { for (const x of assurerJeunes(p).pepites) x.potentiel = Math.round(Math.min(20, x.potentiel + t.note * 0.18) * 10) / 10; p.nouvelles.push({ date: p.date, type: 'club', texte: t.note >= 2.4 ? 'Sport-études : tous ont réussi leur année. Le directeur vous a serré la main, longtemps.' : 'Sport-études : deux examens de passage en août. Le directeur a gardé leur numéro.' }); } if (e.devoirs) e.devoirs.enfants = Math.max(4, e.devoirs.enfants - 2); if (e.parents) { e.parents.passes = {}; delete e.parents.incident; } }
