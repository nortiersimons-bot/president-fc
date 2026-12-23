/**
 * Se promener dans son club : qui on y croise selon le jour et l'heure, ce que chacun a à dire, et ce que la réponse du
 * président change vraiment. Les gens parlent de ce qu'ils voient : la pelouse, les fûts vides, un joueur qui ne joue
 * pas, la cotisation. Chacun a son tour : parler à l'un n'empêche pas de parler à l'autre le même jour.
 */
import { Rng } from '../rng.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { addDays, weekday } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Player } from '../world/types.ts';
import type { Partie } from './types.ts';
import { detail, PROFILS } from './benevoles.ts';
import { alaCarte, assurerBuvette, commander, grandNettoyage, PRODUITS, type Produit } from './buvette.ts';
import { prochainRendezVous } from './core.ts';
import { assurerEncadrement, membre } from './encadrement.ts';
import { effetGeste } from './gestes.ts';
import { enPro } from './grandclub.ts';
import { assurerJeunes, formateurActif, FRAIS_ENFANT } from './jeunes.ts';
import { acheterMateriel, assurerMateriel, OBJETS, type Objet } from './materiel.ts';
import { assurerStade, remettreEnEtat } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import { SOIRS } from './terrain.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { habitant, souvenir, titreHabitant, type RoleVillage } from './village.ts';
import { assurerVie, ECHELLE, niveau, type Benevole, type Resultat } from './vie.ts';

export type LieuPromenade = 'pelouse' | 'buvette' | 'vestiaire' | 'bureau' | 'tribune' | 'jeunes' | 'parking' | 'village';
export interface Passant {
  id: string; nom: string; role: string; lieu: LieuPromenade;
  /** Présent de telle heure à telle heure. */ de: number; a: number;
  tenue: 'club' | 'travail' | 'civil';
  genre: 'player' | 'staff' | 'supporter';
  /** Graine du portrait, la même que dans les autres écrans. */ visage: string;
  /** Il a quelque chose à dire qui demande une réponse. */ attend: boolean;
}
export interface Echange { dit: string; reponses: string[] }
export interface Promenade { vus: Record<string, { date: string; sujet: string }> }

interface Reponse { texte: string; effet: () => string }
interface Sujet { cle: string; /** 0 : bavardage ; plus c'est haut, plus c'est pressant. */ poids: number; dit: string; reponses: Reponse[] }

const DELAI = 7;
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;
const etat = (p: Partie): Promenade => (p.promenade ??= { vus: {} });
const parleRecemment = (p: Partie, id: string) => { const v = p.promenade?.vus[id]; return !!v && addDays(v.date, DELAI) > p.date; };
const enSaison = (p: Partie) => { const m = Number(p.date.slice(5, 7)); return m >= 8 || m <= 5; };
/** Entraînement ce soir : pas les jours de match. */
const seanceCeSoir = (p: Partie) => enSaison(p) && SOIRS.some((s) => s.jour === weekday(p.date)) && prochainRendezVous(p)?.date !== p.date;

/* ---------- Qui est là ---------- */

function brut(p: Partie): Omit<Passant, 'attend'>[] {
  const v = assurerVie(p), l: Omit<Passant, 'attend'>[] = [], j = weekday(p.date), soir = seanceCeSoir(p), pro = enPro(p);
  const semaine = Math.floor(Date.parse(p.date) / 6048e5);
  // Les bénévoles viennent à tour de rôle : ce n'est pas toujours le même au bar.
  const tour = (role: Benevole['role']) => { const x = v.benevoles.filter((b) => b.role === role && b.motivation >= 15); return x.length ? x[(semaine + j) % x.length] : undefined; };
  const ajouter = (b: Benevole | undefined, role: string, lieu: LieuPromenade, de: number, a: number, tenue: Passant['tenue']) => { if (b) l.push({ id: b.id, nom: b.nom, role, lieu, de, a, tenue, genre: 'staff', visage: b.id }); };
  ajouter(tour('terrain'), 'Bénévole au terrain', 'pelouse', 8, 13, 'travail');
  ajouter(tour('secrétariat'), 'Bénévole au secrétariat', 'bureau', 9, 18, 'civil');
  ajouter(tour('buvette'), pro ? 'Bénévole au bar' : 'Bénévole à la buvette', 'buvette', 14, 23, 'club');
  const del = tour('délégué');
  ajouter(del, del && estPrenomFeminin(del.nom) ? 'Déléguée du club' : 'Délégué du club', 'vestiaire', 16, 21, 'club');
  if (enSaison(p) && (j === 3 || j === 6 || soir)) {
    const eq = assurerJeunes(p).equipes, e = eq.length ? eq[(semaine + j) % eq.length]! : undefined, b = e && formateurActif(p, e) ? v.benevoles.find((x) => x.id === e.formateur) : undefined;
    ajouter(b, `Entraîne les ${e?.cat ?? 'jeunes'}`, 'jeunes', 13, 18, 'club');
    const enfants = eq.reduce((a, x) => a + x.enfants, 0);
    if (enfants) { const rng = Rng.fromSeed(`parent:${p.seed}:${semaine}`), nom = `${rng.pick(['Sophie', 'Karim', 'Nathalie', 'David', 'Julie', 'Olivier', 'Samira', 'Benoît'])} ${rng.pick(['Lemaire', 'Haddad', 'Collin', 'Petit', 'Rossi', 'Delmotte', 'Goossens'])}`; l.push({ id: 'parent', nom, role: estPrenomFeminin(nom) ? 'Maman d’un jeune' : 'Papa d’un jeune', lieu: 'parking', de: 13, a: 19, tenue: 'civil', genre: 'supporter', visage: `parent-${nom}` }); }
  }
  assurerEncadrement(p);
  const coach = membre(p, 'entraineur');
  if (coach) l.push({ id: coach.id, nom: coach.nom, role: 'Entraîneur', lieu: soir ? 'jeunes' : 'vestiaire', de: soir ? 18 : pro ? 9 : 17, a: soir ? 22 : pro ? 17 : 20, tenue: 'club', genre: 'staff', visage: coach.id });
  if (soir || pro) {
    // Le capitaine, et celui que ça démange de parler.
    const cap = assurerVestiaire(p).capitaine, eff = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((x): x is Player => !!x);
    const bas = [...eff].filter((x) => x.id !== cap).sort((a, b) => a.morale - b.morale)[0], c = eff.find((x) => x.id === cap);
    for (const [x, role] of [[c, 'Capitaine'], [bas, 'Joueur']] as const) if (x) l.push({ id: x.id, nom: `${x.firstName} ${x.lastName}`, role, lieu: 'vestiaire', de: pro ? 9 : 17, a: pro ? 17 : 22, tenue: 'club', genre: 'player', visage: x.id });
  }
  const village: [RoleVillage, LieuPromenade, number, number, number[]][] = [['doyen', 'tribune', 9, 20, [0, 1, 2, 3, 4, 5, 6]], ['cafetier', 'village', 8, 23, [1, 2, 3, 4, 5, 6]], ['ancien', 'buvette', 16, 21, [0, 3, 5]], ['echevin', 'village', 9, 17, [2, 4]], ['journaliste', 'parking', 10, 19, [1, 4, 5]]];
  for (const [r, lieu, de, a, jours] of village) if (jours.includes(j)) { const h = habitant(p, r); l.push({ id: `village-${r}`, nom: h.nom, role: titreHabitant(h, p), lieu, de, a, tenue: 'civil', genre: r === 'doyen' ? 'supporter' : 'staff', visage: `village-${r}` }); }
  return l;
}

/** Ceux qu'on peut croiser aujourd'hui dans le club, avec leurs heures. */
export function passants(p: Partie): Passant[] {
  return brut(p).map((x) => ({ ...x, attend: !parleRecemment(p, x.id) && (sujetDe(p, x.id)?.poids ?? 0) > 0 }));
}

/* ---------- De quoi ils parlent ---------- */

/** Accorde un texte à la personne qui parle et au titre du président. */
export function accorder(p: Partie, t: string, elle = false): string {
  let x = t.replaceAll('{Il}', elle ? 'Elle' : 'Il').replaceAll('{il}', elle ? 'elle' : 'il');
  if (p.president.titre === 'Présidente') x = x.replaceAll('Le président', 'La présidente').replaceAll('le président', 'la présidente').replaceAll('du président', 'de la présidente').replace(/président\b/g, 'présidente').replaceAll('Président,', 'Présidente,');
  return x;
}
/** Derniers résultats : combien de victoires et de défaites sur trois matchs. */
function derniers(p: Partie): { v: number; d: number; n: number } {
  const r = p.matchs.slice(-3).map((m) => (m.homeId === p.clubId ? m.result.homeGoals - m.result.awayGoals : m.result.awayGoals - m.result.homeGoals));
  return { v: r.filter((x) => x > 0).length, d: r.filter((x) => x < 0).length, n: r.length };
}
/** Conversations sans enjeu : une phrase, deux réponses, un petit effet. */
type Mot = [dit: string, ...reponses: [texte: string, gain: number, suite: string][]];
const bavarder = (mots: Mot[], effet: (gain: number, cle: string) => void): Sujet[] => mots.map(([dit, ...r]) => ({ cle: dit.slice(0, 24), poids: 0, dit, reponses: r.map(([texte, gain, suite]) => ({ texte, effet: () => { effet(gain, texte); return suite; } })) }));
/** Action qui peut échouer (caisse vide, déjà fait) : la personne le voit bien. */
const tenter = (r: Resultat, oui: () => void, non: () => void): string => { if (r.ok) oui(); else non(); return r.texte; };

function sujetsBenevole(p: Partie, b: Benevole): Sujet[] {
  const l: Sujet[] = [], v = assurerVie(p), m = assurerMateriel(p), pro = enPro(p);
  const moral = (n: number) => { b.motivation = clamp(b.motivation + (n > 0 ? effetGeste(p, `parler:${b.id}`, n) : n)); };
  const acheter = (o: Objet): Reponse => ({ texte: `${OBJETS[o].achat} (${euros(OBJETS[o].cout)})`, effet: () => tenter(acheterMateriel(p, o), () => moral(8), () => moral(-2)) });
  if (b.motivation < 40) l.push({
    cle: 'fatigue', poids: 5, dit: 'Je vais vous parler franchement : je fatigue. On est toujours les mêmes à venir, et on ne nous dit pas souvent merci.',
    reponses: [
      { texte: 'Vous avez raison. Merci, vraiment.', effet: () => { moral(10); return 'Un vrai merci, les yeux dans les yeux. Ça se voit sur le visage.'; } },
      { texte: 'Prenez deux semaines, on se débrouillera', effet: () => { moral(16); for (const x of v.benevoles) if (x !== b && x.role === b.role) x.motivation = clamp(x.motivation - 3); return `${b.nom} souffle un peu. Les autres font sa part en attendant.`; } },
      { texte: 'Tout le monde est fatigué, vous savez', effet: () => { moral(-10); return `${b.nom} retourne à son travail sans un mot.`; } },
    ],
  });
  if (b.role === 'terrain') {
    const t = assurerStade(p).installations.terrain.etat;
    if (t < 55) l.push({
      cle: 'pelouse', poids: 4, dit: t < 35 ? 'Regardez-moi ça devant les buts : c’est de la boue. Si on ne fait rien, un arbitre va nous remettre un match.' : 'Le gazon souffre. Un bon samedi de travail, du sable et des semences, et il repart.',
      reponses: [
        { texte: 'On s’y met : je débloque le matériel', effet: () => tenter(remettreEnEtat(p, 'terrain'), () => moral(8), () => moral(-2)) },
        { texte: 'Laissez-le reposer cette semaine', effet: () => { const i = assurerStade(p).installations.terrain; i.etat = clamp(i.etat + 5); for (const id of p.squads[p.clubId] ?? []) { const x = p.players[id]; if (x) x.form = clamp(x.form - .5, -5, 5); } return 'Le terrain se repose un peu. L’équipe s’entraîne à l’étroit et râle.'; } },
        { texte: 'Il tiendra bien jusqu’au printemps', effet: () => { moral(-7); return `${b.nom} hausse les épaules : on verra bien.`; } },
      ],
    });
    if (!pro && m.etat.tondeuse < 35) l.push({ cle: 'tondeuse', poids: 4, dit: 'La tondeuse, c’est la prière à chaque démarrage. Un jour elle me lâchera au milieu du terrain.', reponses: [acheter('tondeuse'), { texte: 'Vous qui savez tout réparer…', effet: () => { m.etat.tondeuse = clamp(m.etat.tondeuse + 12); moral(-4); return 'Un samedi dans le cambouis : elle redémarre, pour un temps.'; } }] });
    if (!pro && m.etat.filets < 30) l.push({ cle: 'filets', poids: 3, dit: 'J’ai recousu les filets trois fois. Au prochain trou, l’arbitre nous fait une remarque.', reponses: [acheter('filets'), { texte: 'Recousez encore une fois', effet: () => { m.etat.filets = clamp(m.etat.filets + 10); moral(-3); return 'Une quatrième couture. Ça tiendra quelques matchs.'; } }] });
    l.push(...bavarder([
      ['Les taupes, président. Trois monticules ce matin, juste au point de penalty.', ['On fait venir quelqu’un ?', 2, '« Laissez, je m’en occupe. C’est entre elles et moi. »'], ['Dites aux attaquants de viser les trous', 4, 'Le rire s’entend jusqu’au parking.']],
      ['Vous sentez ? L’herbe coupée. Mes petits-enfants savent d’où je viens rien qu’à l’odeur.', ['Amenez-les un samedi', 5, 'Ils viendront voir la tondeuse. C’est elle, la vedette.'], ['Profitez-en, la pluie arrive', 2, 'Un regard au ciel, et la tondeuse accélère.']],
      ['On marche encore sur la pelouse pour aller au parking. Je mets des rubans, ils passent dessous.', ['Je ferai le tour, moi, promis', 4, 'Vous repartez par le chemin, sous surveillance.'], ['Mettez un panneau à mon nom', 5, '« Interdit, signé le président. » Le panneau est peint dans l’heure.']],
    ], (g) => moral(g)));
    l.push({ cle: 'lignes', poids: 0, dit: 'J’étais là à sept heures. Le matin, avec la rosée, c’est le plus beau moment pour voir le terrain.', reponses: [{ texte: 'Montrez-moi comment vous tracez', effet: () => { moral(6); return 'Dix minutes à marcher derrière la traceuse. Vos lignes ne sont pas droites, mais on a bien ri.'; } }, { texte: 'Je ne fais que passer, bon courage', effet: () => { moral(1); return 'Un signe de la main, et la traceuse repart.'; } }] });
  } else if (b.role === 'buvette') {
    const bu = assurerBuvette(p), vide = !pro ? (Object.keys(PRODUITS) as Produit[]).find((x) => alaCarte(bu, x) && bu.stock[x] < PRODUITS[x].lot * .5) : undefined;
    if (vide) l.push({
      cle: `stock-${vide}`, poids: 4, dit: `On va manquer : ${PRODUITS[vide].nom.toLowerCase()}, il ne reste presque rien. Un jour de match, les gens ne reviennent pas deux fois au comptoir.`,
      reponses: [{ texte: 'Je passe la commande', effet: () => tenter(commander(p, vide, Math.max(PRODUITS[vide].lot, PRODUITS[vide].conso * Math.max(40, v.derniereAffluence || ECHELLE[niveau(p)]!.spect) * 1.5)), () => moral(6), () => moral(-2)) }, { texte: 'On fera avec ce qu’il reste', effet: () => { moral(-5); return 'Il faudra dire non aux derniers de la file.'; } }],
    });
    if (bu.hygiene < 50) l.push({ cle: 'hygiene', poids: 3, dit: 'Derrière le bar, ça colle. Si un contrôleur passe, je ne réponds de rien.', reponses: [{ texte: 'Grand nettoyage, je viens aussi', effet: () => tenter(grandNettoyage(p), () => moral(9), () => moral(-2)) }, { texte: 'Un coup de torchon suffira', effet: () => { bu.hygiene = clamp(bu.hygiene + 5); moral(-4); return 'Le comptoir brille. Ce qu’il y a derrière, un peu moins.'; } }] });
    l.push(...bavarder([
      ['Goûtez-moi ça : la recette de ma mère. Les visiteurs demandent s’ils peuvent revenir sans le match.', ['Il faut mettre ça à la carte', 5, 'La recette reste secrète, mais le plat du samedi est trouvé.'], ['Un deuxième, alors', 6, 'Impossible de refuser le troisième.']],
      ['Le soir, quand tout le monde est parti, je compte la caisse deux fois. Toujours.', ['Je dors mieux grâce à vous', 5, 'La boîte à monnaie se referme d’un coup sec, avec fierté.'], ['Et vous trouvez quoi ?', 3, '« Deux boutons et un jeton de caddie. »']],
      ['Les anciens gardent leur table près de la vitre. Si quelqu’un d’autre s’y assied, c’est un drame.', ['On va leur mettre une plaque', 5, 'La plaque sera vissée samedi. Personne n’osera plus s’y asseoir.'], ['Laissez faire, ça fait vivre', 3, 'Une tournée plus tard, tout le monde partage la table.']],
    ], (g) => moral(g)));
    l.push({ cle: 'comptoir', poids: 0, dit: derniers(p).d >= 2 ? 'Après une défaite, ils boivent moins et parlent plus. Croyez-moi, j’entends tout.' : 'Ici, on sait tout avant tout le monde. Asseyez-vous cinq minutes.', reponses: [{ texte: 'Je passe derrière le bar avec vous', effet: () => { moral(6); const s = assurerSupporters(p); s.humeur = clamp(s.humeur + effetGeste(p, 'servir', 1.5)); return 'Une demi-heure à servir. Les habitués n’en reviennent pas de voir le président à la pompe.'; } }, { texte: 'Qu’est-ce qui se dit en ce moment ?', effet: () => { moral(2); const s = assurerSupporters(p).humeur; return s < 40 ? '« Que ça ne va pas, et que personne ne les écoute. »' : s < 65 ? '« Que l’équipe peut mieux faire, comme toujours. »' : '« Que le club va bien. Profitez-en, ça ne dure jamais. »'; } }] });
  } else if (b.role === 'secrétariat') {
    if (!p.bacASable && v.caisse < 0) l.push({ cle: 'factures', poids: 5, dit: `J’ai une pile de factures et la caisse est à ${euros(v.caisse)}. Qu’est-ce que je réponds aux fournisseurs ?`, reponses: [{ texte: 'La vérité, et une date', effet: () => { moral(6); return 'Les fournisseurs préfèrent savoir. Il faudra tenir la date.'; } }, { texte: 'Que c’est en cours', effet: () => { moral(-6); return `${b.nom} n’aime pas mentir au téléphone.`; } }] });
    const co = v.cotisation / Math.max(1, ECHELLE[niveau(p)]!.cotisation);
    if (!pro && co > 1.3) l.push({ cle: 'cotisation', poids: 2, dit: `Encore une famille qui trouve la cotisation trop chère. ${euros(v.cotisation)}, c’est une somme.`, reponses: [{ texte: 'Proposez-leur de payer en trois fois', effet: () => { moral(6); return 'Un petit tableau, trois dates, et tout le monde respire.'; } }, { texte: 'C’est le prix, le club en a besoin', effet: () => { moral(-3); return 'Le message passera, avec diplomatie.'; } }] });
    l.push(...bavarder([
      ['J’ai retrouvé la première feuille de match du club dans un carton. L’encre a tenu.', ['On l’encadre', 6, 'Elle sera au mur avant dimanche.'], ['Gardez-la bien au sec', 3, 'Elle rejoint le classeur des choses importantes.']],
      ['Le téléphone n’arrête pas : l’heure du match, l’adresse, s’il y aura des frites.', ['Et vous répondez quoi pour les frites ?', 4, '« Que c’est la seule question sérieuse. »'], ['Je prends le prochain appel', 6, 'C’était une grand-mère qui cherchait des chaussures oubliées. Retrouvées.']],
    ], (g) => moral(g)));
    l.push({ cle: 'dossiers', poids: 0, dit: 'Les affiliations, les assurances, les feuilles de match… On ne voit pas ce travail, mais sans lui personne ne joue.', reponses: [{ texte: 'Je sais ce que le club vous doit', effet: () => { moral(6); return 'Un sourire, et le téléphone sonne déjà.'; } }, { texte: 'Il me faudrait justement un papier…', effet: () => { moral(-1); return 'Le papier est retrouvé en trente secondes. Tout est classé ici.'; } }] });
  } else if (b.role === 'délégué') {
    if (!pro && m.etat.maillots < 35) l.push({ cle: 'maillots', poids: 4, dit: 'Les maillots partent en morceaux. Dimanche, le numéro 6 jouait avec un 8 décollé.', reponses: [acheter('maillots'), { texte: 'Un coup de fer sur les numéros', effet: () => { m.etat.maillots = clamp(m.etat.maillots + 8); moral(-3); return 'Les numéros tiennent. Pour combien de lavages ?'; } }] });
    if (!pro && m.etat.trousse < 30) l.push({ cle: 'trousse', poids: 4, dit: 'La trousse de soins est vide. J’ai soigné une cheville avec du ruban adhésif.', reponses: [acheter('trousse'), { texte: 'On demandera au kiné', effet: () => { moral(-4); return 'Il faudra croiser les doigts d’ici là.'; } }] });
    l.push(...bavarder([
      ['J’ai toujours deux paires de lacets dans la poche. Il y en a un qui casse à chaque match.', ['Vous pensez à tout', 5, 'La poche s’ouvre : il y a aussi du sparadrap et un sifflet.'], ['Toujours le même ?', 3, '« Toujours le même. »']],
      ['Avant le match, je fais le tour du vestiaire adverse. Un accueil correct, c’est la moitié du travail.', ['Les clubs m’en parlent', 5, 'Un compliment qui sera répété à la maison.'], ['Pas trop correct quand même', 3, 'Un clin d’œil, et le chauffage est réglé un peu plus haut chez nous.']],
    ], (g) => moral(g)));
    l.push({ cle: 'arbitre', poids: 0, dit: 'Mon secret avec les arbitres : un café chaud à leur arrivée. Après, on se parle normalement.', reponses: [{ texte: 'Gardez ce rituel, il fait notre réputation', effet: () => { moral(5); return 'La cafetière restera allumée.'; } }, { texte: 'Et quand on perd ?', effet: () => { moral(3); return '« Un deuxième café. »'; } }] });
  } else {
    const e = assurerJeunes(p).equipes.find((x) => x.formateur === b.id);
    if (!pro && m.ballons < 12) l.push({ cle: 'ballons', poids: 4, dit: `${m.ballons} ballons pour toute l’école. Les petits font la file au lieu de jouer.`, reponses: [acheter('ballons'), { texte: 'Partagez-les entre les équipes', effet: () => { moral(-5); return 'Ce sera un ballon pour trois.'; } }] });
    if (e) l.push(...bavarder([
      ['Aujourd’hui, un petit a marqué contre son camp et a fait le tour du terrain, les bras en l’air.', ['Et vous l’avez applaudi ?', 5, '« Évidemment. »'], ['Il a l’avenir devant lui', 4, 'Le héros du jour vous fait un signe.']],
      ['Le plus difficile, ce n’est pas les enfants. C’est le papa qui crie depuis la barrière.', ['Je vais lui dire un mot', 6, 'Cinq minutes au bord du terrain, et le calme revient.'], ['Donnez-lui les plots à ranger', 5, 'Le papa range les plots. Il a l’air content.']],
      ['Vous vous souvenez de votre premier entraînement, vous ?', ['Comme si c’était hier', 4, 'Vous restez un moment à en parler, pendant que les enfants vident leurs gourdes.'], ['J’étais sur le banc', 5, '« Alors vous étiez fait pour présider. »']],
    ], (g) => moral(g)));
    if (e) l.push({ cle: 'equipe', poids: 0, dit: `${e.enfants} enfants en ${e.cat} cette saison. ${e.qualite >= 55 ? 'Il y en a deux ou trois qui ont quelque chose.' : 'Ils progressent doucement, mais ils reviennent à chaque fois.'}`, reponses: [{ texte: 'Je regarde la fin de l’entraînement', effet: () => { moral(6); e.qualite = clamp(e.qualite + effetGeste(p, `regarder:${e.cat}`, 1)); return 'Vous restez au bord du terrain. Les enfants courent deux fois plus vite.'; } }, { texte: 'L’important, c’est qu’ils s’amusent', effet: () => { moral(4); return '« C’est ce que je répète aux parents. »'; } }] });
    else l.push({ cle: 'sans-equipe', poids: 1, dit: 'Je viens donner un coup de main aux entraînements, mais je n’ai pas d’équipe à moi.', reponses: [{ texte: 'On vous en trouvera une', effet: () => { moral(5); return `${b.nom} attend sa première équipe avec impatience.`; } }, { texte: 'Continuez comme ça', effet: () => { moral(1); return 'Les autres formateurs sont contents de l’avoir.'; } }] });
  }
  return l;
}

function sujetsJoueur(p: Partie, x: Player): Sujet[] {
  const l: Sujet[] = [], ve = assurerVestiaire(p), cap = ve.capitaine === x.id;
  const moral = (n: number) => { x.morale = clamp(x.morale + (n > 0 ? effetGeste(p, `parler:${x.id}`, n) : n)); };
  if (x.injuryDays > 0) l.push({ cle: 'blesse', poids: 3, dit: `Encore ${x.injuryDays} jours sans jouer. Le plus dur, c’est de regarder les autres s’entraîner.`, reponses: [{ texte: 'Venez au club quand même, vous comptez', effet: () => { moral(7); return 'Il restera avec le groupe, même en civil.'; } }, { texte: 'Prenez votre temps', effet: () => { moral(3); return 'Il hoche la tête.'; } }] });
  if (x.morale < 45) l.push({
    cle: 'moral', poids: 4, dit: 'Je ne vais pas tourner autour du pot : en ce moment, je viens à l’entraînement à reculons.',
    reponses: [
      { texte: 'Dites-moi ce qui ne va pas', effet: () => { moral(8); return 'Un quart d’heure sur le banc du vestiaire. Il repart plus léger.'; } },
      { texte: 'J’en parlerai à l’entraîneur', effet: () => { moral(5); ve.ambiance = clamp(ve.ambiance - 1); return 'Il apprécie. L’entraîneur, un peu moins, de l’apprendre par vous.'; } },
      { texte: 'Montrez-le plutôt sur le terrain', effet: () => { moral(-5); return 'Il serre les dents et s’en va.'; } },
    ],
  });
  if (cap && ve.ambiance < 45) l.push({ cle: 'ambiance', poids: 4, dit: 'Président, le vestiaire ne va pas bien. Il y a des silences qui ne trompent pas.', reponses: [{ texte: 'Réunissez tout le monde, je paie le repas', effet: () => { ve.ambiance = clamp(ve.ambiance + effetGeste(p, 'repas:vestiaire', 6)); moral(3); return 'Une longue table, des assiettes qui se vident et deux ou trois choses dites.'; } }, { texte: 'C’est votre rôle de capitaine', effet: () => { moral(-3); ve.ambiance = clamp(ve.ambiance + 2); return 'Il prend les choses en main, sans grand enthousiasme.'; } }] });
  const d = derniers(p);
  l.push(...bavarder([
    ['Ma grand-mère regarde tous les résultats. Elle m’appelle avant même que je sorte de la douche.', ['Invitez-la dimanche', 4, 'Une place au premier rang sera gardée pour elle.'], ['Elle est contente de vous ?', 2, '« Ça dépend des dimanches. »']],
    ['J’ai changé de chaussures. Les anciennes ne savaient plus marquer.', ['Gardez-les, on ne sait jamais', 3, 'Elles restent au fond de l’armoire.'], ['Et celles-ci, elles savent ?', 3, '« Réponse dimanche. »']],
    ['Quand vous passez au vestiaire, ils se tiennent droit pendant dix minutes.', ['Je passerai plus souvent', 3, '« Pas trop non plus. »'], ['Et après ?', 2, '« Après, ils remettent la musique. »']],
  ], (g) => moral(g)));
  l.push({ cle: 'match', poids: 0, dit: d.v >= 2 ? 'Le groupe y croit. On se le dit sans se le dire.' : d.d >= 2 ? 'On n’a pas besoin de discours, on a besoin d’une victoire.' : cap ? 'Le groupe est bon. Il manque parfois un peu de voix.' : 'Ça va, on travaille. Le reste viendra.', reponses: [{ texte: 'Je suis derrière vous', effet: () => { moral(4); return 'Une poignée de main, et il file s’échauffer.'; } }, { texte: 'Je veux trois points dimanche', effet: () => { moral(x.morale >= 55 ? 3 : -2); return x.morale >= 55 ? '« Vous les aurez. »' : 'Il baisse un peu la tête. Encore de la pression.'; } }] });
  return l;
}

function sujetsCoach(p: Partie): Sujet[] {
  const l: Sujet[] = [], ve = assurerVestiaire(p), m = assurerMateriel(p), d = derniers(p), eff = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((x): x is Player => !!x);
  const groupe = (n: number) => { for (const x of eff) x.morale = clamp(x.morale + n); };
  const blesses = eff.filter((x) => x.injuryDays > 0).length, fatigue = eff.reduce((a, x) => a + x.fatigue, 0) / Math.max(1, eff.length);
  if (!enPro(p) && m.ballons < 12) l.push({ cle: 'ballons', poids: 4, dit: `Avec ${m.ballons} ballons, je ne peux pas faire tourner deux ateliers en même temps.`, reponses: [{ texte: `${OBJETS.ballons.achat} (${euros(OBJETS.ballons.cout)})`, effet: () => tenter(acheterMateriel(p, 'ballons'), () => groupe(1), () => {}) }, { texte: 'Il faudra faire sans', effet: () => { ve.ambiance = clamp(ve.ambiance - 2); return 'Il replie son plan d’entraînement en deux.'; } }] });
  if (d.n === 3 && d.d >= 2) l.push({ cle: 'defaites', poids: 4, dit: 'Je sais ce qui se dit. Donnez-moi un peu de temps, le travail est bon.', reponses: [{ texte: 'Vous avez ma confiance', effet: () => { groupe(effetGeste(p, 'confiance:coach', 3)); return 'Le groupe apprend que le président ne panique pas.'; } }, { texte: 'Il me faut des résultats, vite', effet: () => { groupe(-2); for (const x of eff) x.form = clamp(x.form + .5, -5, 5); return 'La séance du soir est plus dure que d’habitude.'; } }] });
  if (blesses >= 4 || fatigue > 55) l.push({ cle: 'fatigue', poids: 3, dit: blesses >= 4 ? `${blesses} blessés. Je finis les entraînements à treize contre douze, et le treizième, c’est moi.` : 'Ils tirent la langue. Je peux lever le pied cette semaine, mais on sera moins affûtés.', reponses: [{ texte: 'Levez le pied', effet: () => { for (const x of eff) { x.fatigue = clamp(x.fatigue - 8); x.form = clamp(x.form - .5, -5, 5); } return 'Séance légère et vestiaire souriant.'; } }, { texte: 'On ne lâche rien', effet: () => { for (const x of eff) { x.fatigue = clamp(x.fatigue + 4); x.form = clamp(x.form + .5, -5, 5); } return 'Les tours de terrain s’enchaînent.'; } }] });
  l.push(...bavarder([
    ['Je refais mon tableau tous les soirs. Ma femme dit que je parle de pressing en dormant.', ['Et ça marche, en rêve ?', 2, '« On gagne toujours trois à zéro. »'], ['Rentrez plus tôt, on tiendra', 1.5, 'Il range ses aimants, et les remet aussitôt.']],
    ['Le plus dur, ce n’est pas de choisir les onze. C’est de regarder les autres après.', ['Ils respectent votre franchise', 2, 'Il hoche la tête et retourne vers le groupe.'], ['Dites-leur que leur tour viendra', 1.5, 'Le message passera avant l’échauffement.']],
    ['Regardez-les courir. En juillet, la moitié demandait où était la buvette.', ['Et maintenant ?', 1.5, '« Maintenant ils demandent après. »'], ['Beau travail', 2, 'Un hochement de tête : les compliments, il les garde pour le groupe.']],
  ], (g) => groupe(effetGeste(p, 'parler:coach', g))));
  l.push({ cle: 'foot', poids: 0, dit: 'Restez donc voir la fin. On travaille les phases arrêtées, c’est là que se gagnent les matchs serrés.', reponses: [{ texte: 'Volontiers, expliquez-moi', effet: () => { groupe(effetGeste(p, 'regarder:equipe', 1.5)); return 'Vous restez jusqu’à l’extinction des projecteurs. L’équipe l’a remarqué.'; } }, { texte: 'Je vous laisse travailler', effet: () => { groupe(effetGeste(p, 'laisser:equipe', 0.5)); return 'Un coup de sifflet, et tout repart.'; } }] });
  return l;
}

function sujetsParent(p: Partie): Sujet[] {
  const l: Sujet[] = [], j = assurerJeunes(p), s = assurerSupporters(p), sans = j.equipes.find((e) => !formateurActif(p, e) && e.enfants > 0);
  const humeur = (n: number) => { s.humeur = clamp(s.humeur + (n > 0 ? effetGeste(p, 'parler:parent', n) : n)); };
  if (sans) l.push({ cle: `sans-${sans.cat}`, poids: 4, dit: `Mon fils est en ${sans.cat}. Personne pour les entraîner la semaine passée : ils ont joué seuls une heure.`, reponses: [{ texte: 'Je cherche quelqu’un dès ce soir', effet: () => { humeur(2); return 'La promesse est notée. Il faudra trouver un formateur dans l’école des jeunes.'; } }, { texte: 'Et vous, ça ne vous tente pas ?', effet: () => { humeur(1); sans.qualite = clamp(sans.qualite + 2); return 'Un rire gêné… puis un coup de main pour ce soir, en attendant mieux.'; } }, { texte: 'C’est une exception', effet: () => { humeur(-2); sans.enfants = Math.max(0, sans.enfants - 1); return 'Le lendemain, un enfant est inscrit au club voisin.'; } }] });
  if (j.cotisation > 260 && j.cotisation > FRAIS_ENFANT * 2) l.push({ cle: 'prix', poids: 2, dit: `${euros(j.cotisation)} par enfant, et j’en ai deux. Ça commence à compter.`, reponses: [{ texte: 'On peut étaler le paiement', effet: () => { humeur(2); return 'Trois virements au lieu d’un. Les deux enfants restent.'; } }, { texte: 'C’est ce que coûte un bon encadrement', effet: () => { humeur(-1); return 'L’argument passe à moitié.'; } }] });
  l.push(...bavarder([
    ['On fait la route à quatre dans la même voiture, chacun son mercredi. Ça crée des liens.', ['C’est ça, un club', 1.5, 'Les quatre familles mangeront ensemble samedi.'], ['Et le gagnant choisit la musique ?', 1.5, '« Le perdant. Sinon ils ne parlent plus. »']],
    ['Il a perdu sa gourde. Encore. C’est la cinquième.', ['Voyez au secrétariat, il y a un carton', 1.5, 'Les cinq gourdes y sont.'], ['Écrivez son nom en grand', 1, 'Le feutre du club fera l’affaire.']],
  ], humeur));
  l.push({ cle: 'merci', poids: 0, dit: 'Le petit dort avec son maillot. Le mercredi, il est prêt une heure à l’avance.', reponses: [{ texte: 'C’est pour ça qu’on fait tout ça', effet: () => { humeur(1.5); return 'Le petit vous fait un signe depuis le terrain.'; } }, { texte: 'On cherche toujours des bras pour la buvette…', effet: () => { humeur(.5); const b = assurerVie(p).benevoles.find((x) => x.role === 'buvette'); if (b) b.motivation = clamp(b.motivation + 3); return 'Un parent de plus derrière le bar ce samedi.'; } }] });
  return l;
}

function sujetsVillage(p: Partie, r: RoleVillage): Sujet[] {
  const l: Sujet[] = [], v = assurerVie(p), s = assurerSupporters(p), h = habitant(p, r), d = derniers(p), pro = enPro(p), rp = rangActuel(p);
  const lien = (texte: string, n: number) => souvenir(p, r, accorder(p, texte), n > 0 ? effetGeste(p, `parler:${r}`, n) : n);
  const ref = ECHELLE[niveau(p)]!;
  if (r === 'doyen') {
    if (v.prixEntree > ref.entree * 1.35) l.push({ cle: 'entree', poids: 3, dit: `${euros(v.prixEntree)} l’entrée ! Moi je paie, mais j’en connais qui regardent par-dessus la haie.`, reponses: [{ texte: 'Le club a des frais, vous le savez', effet: () => { lien('Le président a pris le temps d’expliquer le prix des places', 1); return '{Il} grommelle, mais {il} a compris.'; } }, { texte: 'Je vais y réfléchir', effet: () => { lien('Le président a promis de revoir le prix des places', 2); return '{Il} s’en souviendra, {il} n’oublie jamais rien.'; } }] });
    if (d.n === 3 && d.d >= 2) l.push({ cle: 'defaites', poids: 2, dit: 'J’en ai vu, des mauvaises passes. Mais là, ils ne se parlent plus sur le terrain.', reponses: [{ texte: 'Venez le leur dire avec moi', effet: () => { lien('Une visite au vestiaire avec le président', 5); const ve = assurerVestiaire(p); ve.ambiance = clamp(ve.ambiance + 3); return 'Cinquante ans de tribune parlent pendant deux minutes. On entendrait une mouche voler.'; } }, { texte: 'Ça va revenir', effet: () => { lien('Le président a balayé son inquiétude', -1); return '{Il} remet sa casquette.'; } }] });
    l.push(...bavarder([
      ['Vous entendez ce silence ? Dimanche, à trois heures, on ne s’entendra plus.', ['Vous chanterez ?', 2, '« Je ne chante pas. Je crie. »'], ['J’aime bien ce moment aussi', 2.5, 'Vous restez côte à côte, sans rien dire.']],
      ['De mon temps, le ballon pesait une brique quand il pleuvait. On ne mettait pas la tête deux fois.', ['Vous jouiez à quel poste ?', 3, '« Où il restait de la place. »'], ['Ceux d’aujourd’hui ont de la chance', 2, '« Ils ne le savent pas. »']],
      ['J’ai la même écharpe depuis la montée. Ma famille voulait la laver. J’ai dit non.', ['Surtout pas', 3, 'L’écharpe restera comme elle est.'], ['Elle nous portera chance', 2.5, 'Un nœud serré, et la promesse d’être là.']],
    ], (g) => lien(`Une conversation au bord du terrain`, g)));
    l.push({ cle: 'souvenir', poids: 0, dit: 'Ma place est là, au milieu. Mon père m’y a mis quand j’avais six ans.', reponses: [{ texte: 'Racontez-moi le plus beau match', effet: () => { lien('Une longue conversation au bord du terrain', 3); return '{Il} refait le match minute par minute. Le soleil a tourné quand {il} s’arrête.'; } }, { texte: 'Elle vous attendra dimanche', effet: () => { lien('Le président m’a gardé ma place', 1); return '« J’y compte bien. »'; } }] });
  } else if (r === 'cafetier') {
    l.push(...bavarder([
      ['J’ai accroché le maillot du club au-dessus du bar. Deux clients ont râlé, six ont applaudi.', ['Je vous en apporte un signé', 4, 'Il aura la meilleure place, à côté de l’horloge.'], ['Six à deux, belle victoire', 2, '« Avec un but contre notre camp. »']],
      ['Les visiteurs demandent toujours le chemin du stade. Je leur fais faire le grand tour.', ['Continuez', 2, 'Un sourire de complice.'], ['Envoyez-les plutôt chez nous boire un verre', 1.5, '« Après être passés chez moi, alors. »']],
    ], (g) => lien(`Un moment au café avec le président`, g)));
    l.push({ cle: 'cafe', poids: 0, dit: rp && rp <= 3 ? 'Depuis que vous gagnez, je rajoute des chaises le dimanche soir.' : 'Quand vous fermez la buvette tôt, mes tables se remplissent. Je ne vais pas me plaindre.', reponses: [{ texte: 'Je vous envoie l’équipe après le match', effet: () => { lien('L’équipe est venue après le match', 4); const ve = assurerVestiaire(p); ve.ambiance = clamp(ve.ambiance + effetGeste(p, 'cafe:equipe', 2)); return 'La première tournée sera pour la maison.'; } }, { texte: 'Un café, et je file', effet: () => { lien('Un café pris au comptoir', 1.5); return 'Il est bon, son café.'; } }] });
  } else if (r === 'ancien') {
    if (h.relation < 45) l.push({ cle: 'rancune', poids: 3, dit: 'Vous passez enfin me voir. J’ai tenu ce club dix-huit ans, vous savez.', reponses: [{ texte: 'Votre avis m’aiderait', effet: () => { lien('Une visite du président, qui voulait mon avis', 6); return '{Il} a trois idées, dont une très bonne.'; } }, { texte: 'Les temps ont changé', effet: () => { lien('Le président m’a fait sentir que mon temps était passé', -5); return '{Il} finit son verre et s’en va.'; } }] });
    l.push(...bavarder([
      ['J’ai gardé la clé du local pendant dix ans après mon départ. Personne ne me l’a demandée.', ['Gardez-la', 4, 'La clé retourne dans la poche, à sa place.'], ['Elle ouvre encore ?', 2, '« J’ai vérifié. »']],
      ['On me demande encore des nouvelles du club à la boulangerie. Je réponds que ça va.', ['Et c’est vrai ?', 2, '« Ces temps-ci, oui. »'], ['Merci de nous défendre', 3, 'Une main sur votre épaule, un peu longue.']],
    ], (g) => lien(`Une discussion entre présidents`, g)));
    l.push({ cle: 'conseil', poids: 0, dit: 'Un conseil gratuit : ne décidez jamais rien un dimanche soir.', reponses: [{ texte: 'Je le retiens', effet: () => { lien('Le président écoute les anciens', 2.5); return '{Il} est heureux d’avoir servi à quelque chose.'; } }, { texte: 'Même après une victoire ?', effet: () => { lien('On a bien ri avec le président', 2); return '« Surtout après une victoire. »'; } }] });
  } else if (r === 'echevin') {
    if (v.commune.relation < 40) l.push({ cle: 'tension', poids: 3, dit: 'Entre nous, votre dossier n’est pas en haut de la pile. On ne vous voit qu’en période de subsides.', reponses: [{ texte: 'Je vous invite au prochain match', effet: () => { lien('Le président m’a invité au match', 5); return 'C’est noté dans son agenda.'; } }, { texte: 'Le club fait vivre la commune', effet: () => { lien('Le président a haussé le ton dans la rue', -3); return '{Il} sourit, un peu crispé.'; } }] });
    l.push({ cle: 'commune', poids: 0, dit: pro ? 'Les soirs de match, je reçois les messages des riverains avant votre score.' : 'Les enfants du club, c’est ma meilleure publicité pour le sport.', reponses: [{ texte: pro ? 'On améliore le plan de circulation' : 'Passez les voir un mercredi', effet: () => { lien('Une discussion utile avec le club', 3); return 'Une poignée de main devant témoins.'; } }, { texte: 'Et la subvention ?', effet: () => { lien('Le président parle toujours d’argent', -1); return '« Remettez-moi un dossier, comme tout le monde. »'; } }] });
  } else {
    l.push({ cle: 'papier', poids: 1, dit: d.v >= 2 ? 'Une phrase pour mon papier de demain ? Vous êtes sur une belle série.' : d.d >= 2 ? 'Une phrase pour mon papier de demain ? Les lecteurs s’inquiètent.' : 'Une phrase pour mon papier de demain ?', reponses: [{ texte: '« Le mérite revient au groupe »', effet: () => { lien('Le président a mis les joueurs en avant', 2); for (const id of p.squads[p.clubId] ?? []) { const x = p.players[id]; if (x) x.morale = clamp(x.morale + effetGeste(p, `papier:${id}`, 1.5)); } return 'Les joueurs ont découpé l’article.'; } }, { texte: '« On vise plus haut »', effet: () => { lien('Une vraie phrase du président', 3); s.humeur = clamp(s.humeur + 1.5); v.comite.confiance = clamp(v.comite.confiance - 1); return 'Le titre plaît aux supporters. Le comité aurait aimé être prévenu.'; } }, { texte: 'Pas de commentaire', effet: () => { lien('Le président n’a rien voulu dire', -3); return '{Il} écrira sans vous.'; } }] });
  }
  return l;
}
function rangActuel(p: Partie): number { return p.matchs.length ? seriesTable(p.pyramid, p.seriesId).findIndex((x) => x.clubId === p.clubId) + 1 : 0; }

function sujetsDe(p: Partie, id: string): Sujet[] {
  if (id === 'parent') return sujetsParent(p);
  if (id.startsWith('village-')) return sujetsVillage(p, id.slice(8) as RoleVillage);
  const b = assurerVie(p).benevoles.find((x) => x.id === id);
  if (b) return sujetsBenevole(p, b);
  if (membre(p, 'entraineur')?.id === id) return sujetsCoach(p);
  const x = p.players[id];
  return x && (p.squads[p.clubId] ?? []).includes(id) ? sujetsJoueur(p, x) : [];
}
/** Le sujet du moment : le plus pressant, sans répéter ce qui a été dit la fois passée s'il y a autre chose. */
function sujetDe(p: Partie, id: string): Sujet | null {
  const l = sujetsDe(p, id).sort((a, b) => b.poids - a.poids), avant = p.promenade?.vus[id]?.sujet, neufs = l.filter((x) => x.cle !== avant);
  if (neufs[0]?.poids) return neufs[0];
  return neufs.length ? Rng.fromSeed(`mot:${p.seed}:${id}:${Math.floor(Date.parse(p.date) / 6048e5)}`).pick(neufs) : l[0] ?? null;
}

const DEJA = ['On s’est déjà tout dit cette semaine. Bonne journée, président.', 'Ça avance, je n’ai rien de neuf depuis l’autre jour.', 'Je pense encore à ce que vous m’avez dit.'];

/** Ce que dit la personne quand on s'approche. Sans réponse possible si on lui a parlé il y a moins d'une semaine. */
export function aborder(p: Partie, id: string): Echange | null {
  if (!brut(p).some((x) => x.id === id)) return null;
  if (parleRecemment(p, id)) return { dit: accorder(p, Rng.fromSeed(`deja:${p.seed}:${id}:${p.date}`).pick(DEJA)), reponses: [] };
  const s = sujetDe(p, id);
  return s ? { dit: accorder(p, s.dit), reponses: s.reponses.map((x) => x.texte) } : null;
}
/** Répond à la personne ; l'effet est immédiat. */
export function repondrePassant(p: Partie, id: string, i: number): Resultat {
  if (parleRecemment(p, id)) return { ok: false, texte: 'Vous lui avez déjà parlé cette semaine.' };
  const s = brut(p).some((x) => x.id === id) ? sujetDe(p, id) : null, r = s?.reponses[i];
  if (!s || !r) return { ok: false, texte: 'La personne est partie.' };
  const elle = estPrenomFeminin(brut(p).find((x) => x.id === id)!.nom), texte = accorder(p, r.effet(), elle);
  etat(p).vus[id] = { date: p.date, sujet: s.cle };
  return { ok: true, texte };
}
/** Quelques mots sur la personne, pour la situer. */
export function motPassant(p: Partie, id: string): string {
  const b = assurerVie(p).benevoles.find((x) => x.id === id);
  if (b) return PROFILS[detail(p, b).profil].nom;
  return '';
}
