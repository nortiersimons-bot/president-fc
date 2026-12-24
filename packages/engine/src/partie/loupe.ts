/** La loupe : on tape un nom ou un mot, et on sait où aller. Rien n'est calculé d'avance, la liste suit la partie du jour. */
import { seriesTable } from '../pyramid/season.ts';
import { contacts } from './entourage.ts';
import { assurerComite } from './comite.ts';
import { prochainRendezVous } from './core.ts';
import { assurerEncadrement, NOMS_POSTES } from './encadrement.ts';
import { enPro, selonClub } from './grandclub.ts';
import { assurerResponsables, POLES } from './responsables.ts';
import type { Partie } from './types.ts';
import { assurerVie, niveau } from './vie.ts';
import { detectionPossible } from './detection.ts';
import { gensDeStage } from './tablee.ts';
import { mentalPossible } from './racines.ts';
import { relevePossible } from './siege.ts';
import { ROLES_VILLAGE, assurerVillage, titreHabitant } from './village.ts';

export type MenuLoupe = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';
export interface Trouve {
  id: string; sorte: 'joueur' | 'personne' | 'club' | 'match' | 'lieu'; nom: string; detail: string;
  menu: MenuLoupe; onglet?: string;
  /** Ce qu'il faut montrer une fois sur l'écran. */ cible?: string;
  joueur?: string; club?: string; serie?: string; /** Indice dans `p.matchs`. */ match?: number;
  visage?: string; genre?: 'player' | 'staff' | 'supporter' | 'partner' | 'owner';
  /** Un endroit en plein écran. */ lieu?: 'maison' | 'pied' | 'cabine';
}

type Endroit = [nom: string, menu: MenuLoupe, onglet: string | undefined, mots: string, cible?: string | undefined, si?: (p: Partie) => boolean];
/** Les mots du joueur, pas ceux des menus. */
const ENDROITS: Endroit[] = [
  ['Chez vous', 'president', undefined, 'chez moi maison famille soiree inviter recevoir repos'], ['Le club à pied', 'accueil', undefined, 'promenade marcher balade visite'],
  ['Caisse', 'club', 'caisse', 'argent comptes dette dettes banque emprunt finances budget depenses recettes tresorerie'], ['Buvette', 'club', 'buvette', 'biere bieres bar bars prix boissons friteuse frites cafe stock fut futs brasseur hygiene pils'],
  ['Prix de l’entrée', 'club', 'supporters', 'billet billets ticket tickets abonnement abonnements entree place places tarif'], ['Sponsors', 'club', 'partenaires', 'partenaire partenaires panneau panneaux publicite contrat contrats maillot'],
  ['Subside de la commune', 'club', 'partenaires', 'subside subsides aide echevin', 'Commune'], ['Événements', 'club', 'partenaires', 'evenement barbecue tombola souper tournoi soiree fete loto', 'Événements'],
  ['Dossier pro', 'club', 'pro', 'licence professionnel pro', undefined, (p) => niveau(p) <= 3], ['Comité', 'club', 'comite', 'conseil administrateurs reunion vote assemblee confiance actionnaires'],
  ['Responsables', 'club', 'responsables', 'deleguer delegation responsable personnel engager'], ['Staff sportif', 'club', 'sportif', 'directeur sportif scout medecin analyste preparateur', undefined, (p) => niveau(p) <= 7],
  ['Fédération', 'club', 'federation', 'amende amendes reglement licence rbfa acff'], ['Sections', 'club', 'sections', 'feminines dames futsal veterans'], ['Entraîneurs', 'club', 'staff', 'coach entraineur adjoint kine gardiens staff t1'],
  ['Bénévoles', 'club', 'benevoles', 'benevole volontaire volontaires aide merci', undefined, (p) => !enPro(p)], ['Installations', 'club', 'stade', 'stade batir travaux chantier tribune pelouse terrain eclairage projecteurs vestiaires construire'],
  ['Décor du club', 'club', 'stade', 'decor terrasse fresque plaine jeux couleurs amenager'], ['Matériel', 'club', 'materiel', 'ballons chasubles filets tondeuse materiel lavage', undefined, (p) => !enPro(p)], ['Commune', 'club', 'commune', 'bourgmestre echevin ville commune elections'],
  ['Supporters', 'club', 'supporters', 'public ambiance humeur fans deplacement car boutique echarpe echarpes'], ['Le village', 'club', 'village', 'village habitants cafe doyen journaliste'], ['La région', 'club', 'carte', 'carte region clubs voisins territoire'], ['Histoire du club', 'club', 'histoire', 'trophees palmares records souvenirs legendes'],
  ['Joueurs', 'effectif', 'joueurs', 'effectif equipe joueurs contrat contrats salaires blesses'], ['Mercato', 'effectif', 'recrutement', 'transfert transferts recruter acheter vendre pret agent mercato'], ['École des jeunes', 'effectif', 'jeunes', 'jeunes formation academie enfants u23 espoirs'],
  ['Capitaine', 'effectif', 'joueurs', 'capitaine brassard', 'Capitaine'], ['Vestiaire', 'effectif', 'vestiaire', 'moral ambiance conflit'], ['Composition', 'effectif', 'compo', 'composition tactique onze titulaires', undefined, (p) => p.mode === 'total'], ['Entraînement', 'effectif', 'entrainement', 'entrainement seance', undefined, (p) => p.mode === 'total'],
  ['Classement', 'competition', 'serie', 'classement points serie montee descente'], ['Calendrier', 'competition', 'calendrier', 'calendrier matchs dates resultats prochain'], ['Coupes', 'competition', 'coupes', 'coupe tirage europe'], ['Équipe réserve', 'competition', 'reserve', 'reserve equipe b'], ['Pyramide', 'competition', 'pyramide', 'divisions series provinces pyramide'],
  ['Votre bureau', 'president', 'vous', 'bureau telephone courrier carnet adresses photo'], ['Compétences', 'president', 'vous', 'competences points negociation reseau reputation carriere', 'Compétences'], ['Consignes de la saison', 'president', 'vous', 'consignes routine questions', 'Vos consignes de la saison'],
  ['Lettre et vote du maillot', 'president', 'club', 'lettre membres cagnotte jumelage vote communication'], ['Défis', 'president', 'defis', 'defis succes objectifs saisons'], ['Réglages', 'president', 'reglages', 'reglages options son relief image texte exporter sauvegarde guide difficulte'],
];

/** Tout ce que l'on peut lancer ou visiter, rangé par envie. Le détail dit où ça se trouve. */
export const THEMES_ENVIE = ['Faire la fête', 'Les jeunes', 'Le public', 'L’équipe', 'Bâtir et protéger', 'L’argent', 'Le village', 'Vous'] as const;
type Activite = [envie: (typeof THEMES_ENVIE)[number], nom: string, icone: string, menu: MenuLoupe, onglet: string, cible: string, mots: string, si?: (p: Partie) => boolean];
const village = (p: Partie) => !enPro(p);
const ACTIVITES: Activite[] = [
  ['Faire la fête', 'La vente des joueurs', 'gaufre', 'club', 'partenaires', 'La vente des joueurs', 'gaufres cartons vente chocolats', village], ['Faire la fête', 'La brocante', 'loupe', 'club', 'partenaires', 'La brocante', 'brocante stands parking', village],
  ['Faire la fête', 'Le tournoi de kicker', 'coupe', 'club', 'stade', 'Le tournoi de kicker', 'kicker baby foot babyfoot', village], ['Faire la fête', 'Servir au bar', 'biere', 'club', 'stade', 'La pompe à bière', 'pompe biere servir pils tireuse', village], ['Bâtir et protéger', 'La ronde du soir', 'lampe', 'club', 'stade', 'La ronde du soir', 'ronde nuit lampe economie facture', village],
  ['Faire la fête', 'La marche gourmande', 'pied', 'club', 'partenaires', 'La marche gourmande', 'marche gourmande', village], ['Faire la fête', 'Cartes, quiz et bingo', 'carte', 'club', 'partenaires', 'Les soirées d’hiver', 'bingo quiz cartes soiree hiver veillee belote couyon', village],
  ['Faire la fête', 'Le jogging du club', 'pied', 'club', 'partenaires', 'Le jogging du club', 'jogging course', village], ['Faire la fête', 'Louer la salle', 'lettre', 'club', 'partenaires', 'La location de la salle', 'location louer salle mariage', village], ['Faire la fête', 'L’anniversaire du club', 'coeur', 'club', 'histoire', 'L’anniversaire', 'anniversaire gateau bougies'],
  ['Les jeunes', 'L’éveil, dès 3 ans', 'coeur', 'effectif', 'jeunes', 'L’éveil, dès 3 ans', 'eveil tout petits'], ['Les jeunes', 'L’école des filles', 'ballon', 'effectif', 'jeunes', 'L’école des filles', 'filles feminin'], ['Les jeunes', 'L’école des gardiens', 'sifflet', 'effectif', 'jeunes', 'L’école des gardiens', 'gardiens gants'],
  ['Les jeunes', 'L’album d’autocollants', 'photo', 'effectif', 'jeunes', 'L’album d’autocollants', 'album autocollants panini images'], ['Les jeunes', 'Le tournoi de Pâques', 'coupe', 'effectif', 'jeunes', 'Le tournoi de Pâques', 'paques tournoi voyage'], ['Les jeunes', 'L’école des devoirs', 'lettre', 'effectif', 'jeunes', 'L’école des devoirs', 'devoirs ecole'],
  ['Les jeunes', 'La charte des parents', 'alerte', 'effectif', 'jeunes', 'La charte des parents', 'parents charte'], ['Les jeunes', 'Le sport-études', 'carnet', 'effectif', 'jeunes', 'Le sport-études', 'sport etudes ecole'],
  ['Le public', 'Le kop', 'chant', 'club', 'supporters', 'Le kop', 'kop ultras tambour banderole'], ['Le public', 'Les maillots : extérieur, époque', 'maillot', 'club', 'supporters', 'La garde-robe', 'maillot exterieur retro epoque garde robe'], ['Le public', 'La boutique en ligne', 'carte', 'club', 'supporters', 'La boutique en ligne', 'boutique internet colis site web', village], ['Le public', 'La webradio', 'chant', 'club', 'supporters', 'La webradio du club', 'radio webradio micro'],
  ['Le public', 'Accès, vélos et familles', 'velo', 'club', 'stade', 'Accès, vélos et familles', 'velo rampe fauteuil handicap familles acces'], ['Le public', 'Les gobelets', 'biere', 'club', 'buvette', 'obelets', 'gobelets verres consigne', village], ['Le public', 'Le petit musée', 'coupe', 'club', 'histoire', 'Le petit musée', 'musee'],
  ['L’équipe', 'Journée de détection', 'sifflet', 'effectif', 'recrutement', 'ournée de détection', 'detection essai', detectionPossible], ['L’équipe', 'Numéros, brassard et murs', 'maillot', 'effectif', 'vestiaire', '', 'numero numeros brassard capitaine decorer'], ['L’équipe', 'Préparateur mental', 'coeur', 'club', 'staff', 'Préparateur mental', 'mental psychologue', mentalPossible],
  ['L’équipe', 'Le cours de premiers secours', 'coeur', 'club', 'staff', 'Le cœur', 'defibrillateur secours coeur malaise'], ['L’équipe', 'Les stagiaires', 'maillot', 'club', 'staff', 'Les stagiaires', 'stage stagiaire', (p) => gensDeStage(p).length > 0], ['L’équipe', 'Le mur du clubhouse', 'cadre', 'club', 'staff', 'Le mur du clubhouse', 'devise mur fresque'],
  ['Bâtir et protéger', 'Le terrain de padel', 'ballon', 'club', 'stade', 'Le padel', 'padel tennis court', village], ['Bâtir et protéger', 'Le terminal de paiement', 'billet', 'club', 'stade', 'Le paiement au bar', 'bancontact carte paiement terminal', village], ['Bâtir et protéger', 'L’eau du terrain', 'goutte', 'club', 'stade', 'L’eau du terrain', 'arrosage citerne eau secheresse', village],
  ['Bâtir et protéger', 'Les assurances', 'lettre', 'club', 'stade', 'assurance', 'assurance assurances vol incendie'], ['Bâtir et protéger', 'Le toit solaire', 'lampe', 'club', 'stade', 'Le toit de la buvette', 'solaire panneaux electricite', village], ['Bâtir et protéger', 'Le centre d’entraînement', 'sifflet', 'club', 'stade', 'Le centre d’entraînement', 'centre entrainement', (p) => niveau(p) <= 5],
  ['Bâtir et protéger', 'Un nouveau stade', 'chantier', 'club', 'stade', 'Le nouveau stade', 'nouveau stade arene demenager', (p) => niveau(p) <= 4], ['Bâtir et protéger', 'Le nettoyage de printemps', 'eponge', 'club', 'histoire', 'Le nettoyage de printemps', 'nettoyage menage printemps'],
  ['L’argent', 'La tournée des commerçants', 'billet', 'club', 'partenaires', 'La tournée des commerçants', 'commercants tournee tombola', village], ['L’argent', 'La carte de membre', 'carte', 'club', 'partenaires', 'La carte de membre', 'membre carte', village], ['L’argent', 'Le cercle des entrepreneurs', 'cafe', 'club', 'partenaires', 'Le cercle des entrepreneurs', 'cercle entrepreneurs business', village],
  ['L’argent', 'La journée des sponsors', 'ballon', 'club', 'partenaires', 'La journée des sponsors', 'penalty journee sponsors', village], ['L’argent', 'Les dix jetons du budget', 'carnet', 'club', 'comite', 'Les dix jetons', 'budget jetons bocaux'],
  ['L’argent', 'Emprunter aux supporters', 'billet', 'club', 'caisse', 'La boîte à biscuits', 'pret supporters rembourser interets facture fausse signatures tele droits'], ['Bâtir et protéger', 'Concert, série et tapis', 'micro', 'club', 'stade', 'Autre chose que du foot', 'concert musique serie tele camera montage synthetique granulats liege tapis', (p) => !!p.plateau],
  ['Le public', 'La boîte à idées', 'lettre', 'club', 'supporters', 'Ce que le village raconte', 'boite idees papiers supporters char champions anciens tente sangliers but annee', (p) => !!p.dehors?.boite || !!p.honneurs], ['Le village', 'La maison de repos', 'fauteuil', 'club', 'village', 'La maison de repos', 'repos anciens odette vieux'], ['Le village', 'La collecte de sang', 'goutte', 'club', 'village', 'Donner un coup de main', 'sang collecte don'], ['Le village', 'Visiter les stades voisins', 'carte', 'club', 'carte', '', 'voisins visiter espionner'], ['Le village', 'Le journal du lundi', 'lettre', 'club', 'histoire', 'Le journal', 'journal gazette'],
  ['Vous', 'Le cap à cinq ans', 'drapeau', 'club', 'comite', 'Le cap à cinq ans', 'cap plan avenir vision'], ['Vous', 'Le mur aux ficelles', 'loupe', 'club', 'comite', 'Le mur aux ficelles', 'ficelles consequences suites decisions'], ['Vous', 'Le film du club', 'photo', 'club', 'comite', 'Le film du club', 'film'], ['Vous', 'La relève', 'public', 'club', 'comite', 'La relève', 'releve successeur succession', (p) => !!p.siege?.releve || relevePossible(p)],
];
export interface LieuDActivite extends Trouve { envie: (typeof THEMES_ENVIE)[number]; icone: string }
const OU: Record<string, string> = { caisse: 'Club › Finances › Caisse', partenaires: 'Club › Finances › Sponsors', jeunes: 'Effectif › Jeunes', supporters: 'Club › Public › Supporters', stade: 'Club › Stade › Installations', buvette: 'Club › Finances › Buvette', histoire: 'Club › Public › Histoire', recrutement: 'Effectif › Recrutement', vestiaire: 'Effectif › Vestiaire', staff: 'Club › Personnel › Entraîneurs', comite: 'Club › Direction › Comité', village: 'Club › Public › Le village', carte: 'Club › Public › La région' };
/** Tout ce qui existe dans ce club, avec le chemin pour y aller. */
export function annuaire(p: Partie): LieuDActivite[] {
  return ACTIVITES.filter(([, , , , , , , si]) => !si || si(p)).map(([envie, nom, icone, menu, onglet, cible]) => ({ id: `envie:${nom}`, sorte: 'lieu', nom, detail: OU[onglet]!, menu, onglet, envie, icone, ...(nom === 'Numéros, brassard et murs' ? { lieu: 'cabine' as const } : {}), ...(cible ? { cible } : {}) }));
}

export const aplatir = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`.-]/g, ' ').replace(/œ/g, 'oe').replace(/\s+/g, ' ').trim();
/** Une seule faute de frappe : une lettre en trop, en moins, changée ou deux inversées. */
function presque(a: string, b: string): boolean {
  if (a === b) return true; if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
/** 0 : rien à voir. Plus c'est haut, plus c'est ce qu'on cherche. */
function accord(q: string[], nom: string, mots = ''): number {
  const n = aplatir(nom).split(' '), m = aplatir(mots).split(' '), f = aplatir(nom); let s = 0;
  for (const w of q) {
    const k = n.includes(w) ? 10 : n.some((x) => x.startsWith(w)) ? 8 : m.includes(w) ? 7 : w.length >= 3 && m.some((x) => x.startsWith(w)) ? 5 : w.length >= 4 && [...n, ...m].some((x) => presque(w, x) || (x.length > w.length && presque(w, x.slice(0, w.length)))) ? 3 : 0;
    if (!k) return 0; s += k;
  }
  return s / q.length + (f === q.join(' ') ? 4 : f.startsWith(q.join(' ')) ? 2 : 0);
}

function tout(p: Partie): (Trouve & { mots?: string; poids?: number })[] {
  const l: (Trouve & { mots?: string; poids?: number })[] = [], v = assurerVie(p), jour = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
  for (const [nom, menu, onglet, mots, cible, si] of ENDROITS) {
    if (si && !si(p)) continue;
    const lieu = nom === 'Chez vous' ? 'maison' as const : nom === 'Le club à pied' ? 'pied' as const : undefined;
    l.push({ id: `lieu:${nom}`, sorte: 'lieu', nom: nom === 'Buvette' ? selonClub(p, 'Buvette', 'Billets et bars') : nom, detail: { accueil: 'Accueil', effectif: 'Effectif', competition: 'Compétition', club: 'Club', president: 'Président' }[menu], menu, mots, poids: 1.5, ...(onglet ? { onglet } : {}), ...(cible ? { cible } : {}), ...(lieu ? { lieu } : {}) });
  }
  for (const x of annuaire(p)) l.push({ ...x, mots: ACTIVITES.find((a) => a[1] === x.nom)![6], poids: -2 });
  for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) l.push({ id: `j:${id}`, sorte: 'joueur', nom: `${j.firstName} ${j.lastName}`, detail: 'Votre équipe', menu: 'effectif', onglet: 'joueurs', joueur: id, visage: id, genre: 'player', poids: 2 }); }
  const vus = new Set<string>(), gens = (x: { id: string; nom: string; role: string; visage: string; genre: NonNullable<Trouve['genre']>; menu: MenuLoupe; onglet: string; cible?: string }) => {
    if (vus.has(x.visage)) return; vus.add(x.visage);
    l.push({ id: x.id, sorte: 'personne', nom: x.nom, detail: x.role, menu: x.menu, onglet: x.onglet, cible: x.cible ?? x.nom, visage: x.visage, genre: x.genre, mots: x.role, poids: 1 });
  };
  for (const m of p.encadrement ? assurerEncadrement(p).membres : []) gens({ id: `s:${m.id}`, nom: m.nom, role: NOMS_POSTES[m.poste], visage: m.id, genre: 'staff', menu: 'club', onglet: 'staff' });
  for (const m of assurerResponsables(p).membres) gens({ id: `r:${m.id}`, nom: m.nom, role: POLES[m.pole].titre, visage: m.id, genre: 'staff', menu: 'club', onglet: POLES[m.pole].famille === 'sportif' ? 'sportif' : 'responsables' });
  for (const m of assurerComite(p).administrateurs) gens({ id: `c:${m.id}`, nom: m.nom, role: `${selonClub(p, 'Comité', 'Conseil')}, ${m.fonction}`, visage: m.id, genre: 'owner', menu: 'club', onglet: 'comite' });
  if (!enPro(p)) for (const b of v.benevoles) gens({ id: `b:${b.id}`, nom: b.nom, role: `Bénévole, ${b.role}`, visage: b.id, genre: 'staff', menu: 'club', onglet: 'benevoles' });
  for (const s of v.sponsors) gens({ id: `p:${s.id}`, nom: s.nom, role: 'Partenaire', visage: `sponsor-${s.id}`, genre: 'partner', menu: 'club', onglet: 'partenaires' });
  for (const r of ROLES_VILLAGE) { const h = assurerVillage(p).habitants[r]; gens({ id: `v:${r}`, nom: h.nom, role: titreHabitant(h, p), visage: `village-${r}`, genre: r === 'doyen' ? 'supporter' : 'staff', menu: 'club', onglet: 'village' }); }
  for (const c of contacts(p)) if (c.id.startsWith('club:')) gens({ id: `k:${c.id}`, nom: c.nom, role: c.role, visage: c.visage, genre: 'partner', menu: 'president', onglet: 'vous', cible: 'Carnet' });
  // Les clubs : le nôtre et sa série d'abord, puis tout le pays.
  const n = prochainRendezVous(p), adv = n && (n.homeId === p.clubId ? n.awayId : n.homeId);
  for (const s of Object.values(p.pyramid.series)) {
    const chez = s.id === p.seriesId, t = chez ? seriesTable(p.pyramid, s.id).map((x) => x.clubId) : s.clubIds;
    t.forEach((id, i) => { const c = p.pyramid.clubs[id]; if (c) l.push({ id: `club:${id}`, sorte: 'club', nom: c.name, mots: c.short, detail: id === adv ? `Prochain adversaire, le ${jour(n!.date)}` : chez ? `${i + 1}${i ? 'e' : 'er'} de votre série` : s.name, menu: 'competition', onglet: 'serie', serie: s.id, club: id, cible: c.short, poids: id === adv ? 2.5 : chez ? 1 : 0 }); });
  }
  p.matchs.forEach((m, i) => { const a = p.pyramid.clubs[m.homeId === p.clubId ? m.awayId : m.homeId]; if (a) l.push({ id: `m:${i}`, sorte: 'match', nom: `${p.pyramid.clubs[m.homeId]!.short} ${m.result.homeGoals}-${m.result.awayGoals} ${p.pyramid.clubs[m.awayId]!.short}`, mots: `${a.name} match`, detail: `Match du ${jour(m.date)}`, menu: 'competition', onglet: 'calendrier', match: i, poids: -1 + i / 1000 }); });
  return l;
}

export function chercherPartout(p: Partie, texte: string, max = 14): Trouve[] {
  const q = aplatir(texte).split(' ').filter((w) => w.length > 1 && !['le', 'la', 'les', 'de', 'du', 'des', 'un', 'une', 'en', 'au', 'mon', 'ma', 'mes'].includes(w)); if (!q.length) return [];
  const nous = aplatir(`${p.pyramid.clubs[p.clubId]!.name} ${p.pyramid.clubs[p.clubId]!.short}`);
  const l = tout(p).map((x) => ({ x, s: x.sorte === 'match' && q.every((w) => nous.includes(w)) ? 0 : accord(q, x.nom, x.mots) })).filter((y) => y.s > 0), sur = l.some((y) => y.s >= 7);
  // Les à-peu-près ne servent que si rien ne tombe juste.
  return l.filter((y) => !sur || y.s >= 5).sort((a, b) => b.s + (b.x.poids ?? 0) - a.s - (a.x.poids ?? 0) || a.x.nom.localeCompare(b.x.nom)).slice(0, max).map(({ x: { mots: _m, poids: _p, ...x } }) => x);
}
