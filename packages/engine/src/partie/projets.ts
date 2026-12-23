/**
 * Les projets que le comité met sur la table : chacun, une fois voté et payé, ouvre quelque chose qui reste au club
 * (voir acquis.ts). Aucun n'est gratuit : de l'argent, des bras, ou des voisins fâchés.
 */
import type { Partie } from './types.ts';
import { ACQUIS, acquerir, aDeja, petit, supporteCharge, type IdAcquis } from './acquis.ts';
import type { Caractere } from './comite.ts';
import { enMilliers } from './grandclub.ts';
import { addDays } from '../world/dates.ts';
import { assurerVie, mouvement, peutPayer } from './vie.ts';

export type ProjetId =
  | 'muscu' | 'repasJeudi' | 'covoiturage' | 'echarpes' | 'marquoir' | 'jeunesArbitres' | 'defibrillateur' | 'journalClub' | 'salleLouee' | 'citerne' | 'robot' | 'kineLundi' | 'musee' | 'fanfare' | 'garderie' | 'parrains' | 'solidarite'
  | 'restaurant' | 'labo' | 'ecranGeant' | 'boutiqueVille' | 'reseauMonde' | 'studio' | 'psychologue' | 'residence' | 'prixVariables' | 'accueilJoueurs' | 'visites' | 'clubFrere' | 'sansLiquide' | 'laboPelouse' | 'carClub';

interface Projet { titre: string; texte: string; pro: boolean; /** En euros de P4 (petit club) ou en milliers (grand club). */ cout: number; avis: Partial<Record<Caractere, number>>; porteur: Caractere[]; fait: string; si?: (p: Partie) => boolean }

const bras = (n: number) => (p: Partie) => assurerVie(p).benevoles.length >= n;
const enfants = (p: Partie) => (p.jeunes?.equipes.length ?? 0) >= 2;

export const PROJETS: Record<ProjetId, Projet> = {
  muscu: { titre: 'Équiper un local de musculation', texte: 'Une salle de sport du coin ferme et brade ses machines. Le débarras derrière les vestiaires ferait l’affaire.', pro: false, cout: 1_400, avis: { ambitieux: 1, prudent: -1 }, porteur: ['ambitieux'], fait: 'Le débarras est vidé, les machines sont là. Le gardien s’est fait mal au dos en les portant.' },
  repasJeudi: { titre: 'Servir un repas après l’entraînement du jeudi', texte: 'Des pâtes pour vingt-cinq, chaque semaine. Il faut de quoi remplir la casserole, et quelqu’un pour la laver.', pro: false, cout: 60, avis: { traditionnel: 1, prudent: -1 }, porteur: ['traditionnel', 'ambitieux'], fait: 'Premier jeudi : vingt-six assiettes, aucun reste.', si: bras(4) },
  covoiturage: { titre: 'Organiser le covoiturage des jeunes', texte: 'Des parents ne peuvent pas conduire le mercredi. Un tableau et un peu de bonne volonté suffiraient.', pro: false, cout: 40, avis: { jeunes: 1 }, porteur: ['jeunes'], fait: 'Le tableau est accroché. Onze noms le premier soir.', si: enfants },
  echarpes: { titre: 'Vendre les écharpes du club sur internet', texte: 'Un petit stock, une page, et quelqu’un qui va à la poste. Les anciens partis loin en demandent.', pro: false, cout: 450, avis: { ambitieux: 1, traditionnel: 0, prudent: 1 }, porteur: ['ambitieux', 'prudent'], fait: 'La première commande vient du Canada.', si: (p) => bras(4)(p) && !p.garderobe?.web },
  marquoir: { titre: 'Acheter un marquoir lumineux', texte: 'Le panneau à chiffres en bois a perdu son 3. On ne sait jamais où on en est.', pro: false, cout: 2_600, avis: { ambitieux: 1, prudent: -1, traditionnel: -1 }, porteur: ['ambitieux'], fait: 'Il s’allume du premier coup. Le vieux panneau part dans le couloir.' , si: (p) => !p.stade?.equipements?.tableau },
  jeunesArbitres: { titre: 'Former de jeunes arbitres au club', texte: 'Les matchs de petits se jouent sans arbitre, ou avec un père. On pourrait former les nôtres.', pro: false, cout: 180, avis: { jeunes: 1, traditionnel: 1 }, porteur: ['jeunes'], fait: 'Quatre volontaires, un sifflet chacun, et beaucoup de sérieux.', si: enfants },
  defibrillateur: { titre: 'Installer un défibrillateur', texte: 'Le club d’à côté en a eu besoin l’hiver passé. Il faut l’appareil et une soirée pour apprendre à s’en servir.', pro: false, cout: 1_500, avis: { traditionnel: 1, prudent: 0, jeunes: 1 }, porteur: ['traditionnel', 'jeunes'], fait: 'Il est au mur, sous l’horloge. Dix personnes ont appris les gestes.' },
  journalClub: { titre: 'Relancer le journal du club', texte: 'Huit pages par mois, distribuées à la main. Les commerçants paieraient des annonces.', pro: false, cout: 120, avis: { traditionnel: 1, prudent: 1, ambitieux: -1 }, porteur: ['traditionnel'], fait: 'Le premier numéro est sorti, avec une photo à l’envers.', si: bras(5) },
  salleLouee: { titre: 'Louer la salle pour des fêtes', texte: 'Communions, anniversaires : la buvette est vide le samedi soir. Les voisins, eux, aiment ce silence.', pro: false, cout: 0, avis: { prudent: 1, traditionnel: -1 }, porteur: ['prudent'], fait: 'Trois samedis réservés dès la première semaine.', si: bras(4) },
  citerne: { titre: 'Enterrer une citerne d’eau de pluie', texte: 'L’arrosage coûte cher et l’eau du toit part à l’égout.', pro: false, cout: 2_400, avis: { prudent: 1, jeunes: 1, ambitieux: -1 }, porteur: ['prudent', 'jeunes'], fait: 'Un trou énorme pendant trois jours, puis plus rien. Elle se remplit.' },
  robot: { titre: 'Acheter un robot tondeuse', texte: 'Celui qui tond a soixante-dix-huit ans. Il ne le dira jamais, mais il fatigue.', pro: false, cout: 4_800, avis: { ambitieux: 1, traditionnel: -1, prudent: -1 }, porteur: ['ambitieux'], fait: 'Il tourne depuis ce matin. L’ancien le suit pas à pas, au cas où.' },
  kineLundi: { titre: 'Faire venir un kiné le lundi soir', texte: 'Les bobos du dimanche traînent jusqu’au dimanche suivant.', pro: false, cout: 80, avis: { ambitieux: 1, prudent: -1, jeunes: 0 }, porteur: ['ambitieux'], fait: 'Sept joueurs dans la file dès le premier lundi.', si: (p) => !p.encadrement?.membres.some((m) => m.poste === 'kine') },
  musee: { titre: 'Faire du couloir un petit musée', texte: 'Des cartons de photos et de maillots dorment au grenier. Un couloir et des cadres suffiraient.', pro: false, cout: 520, avis: { traditionnel: 1, prudent: 0, ambitieux: 0 }, porteur: ['traditionnel'], fait: 'Trois anciens ont passé la nuit à reconnaître des visages.' },
  fanfare: { titre: 'Inviter la fanfare avant les matchs', texte: 'Elle cherche où répéter, vous cherchez du monde. Elle demande un peu d’argent et beaucoup de boissons.', pro: false, cout: 0, avis: { traditionnel: 1, prudent: -1, ambitieux: 0 }, porteur: ['traditionnel'], fait: 'Elle a joué l’hymne du club. Personne ne savait qu’il existait.' },
  garderie: { titre: 'Garder les petits pendant les matchs', texte: 'De jeunes parents ne viennent plus. Deux personnes et une boîte de crayons les feraient revenir.', pro: false, cout: 160, avis: { jeunes: 1, traditionnel: -1 }, porteur: ['jeunes'], fait: 'Neuf enfants, quarante dessins, et des parents qui ont vu les buts.', si: bras(6) },
  parrains: { titre: 'Donner un parrain à chaque nouveau bénévole', texte: 'Les nouveaux restent trois mois et partent. Personne ne leur explique rien.', pro: false, cout: 0, avis: { traditionnel: 1, jeunes: 1, ambitieux: -1 }, porteur: ['traditionnel', 'jeunes'], fait: 'Chacun a reçu un nom et un numéro. On a ri, puis on s’est mis au travail.', si: bras(5) },
  solidarite: { titre: 'Ouvrir une caisse de solidarité', texte: 'Des enfants arrêtent parce que la cotisation tombe mal. Personne n’ose le dire.', pro: false, cout: 200, avis: { jeunes: 1, prudent: -1, traditionnel: 1 }, porteur: ['jeunes'], fait: 'Deux familles sont venues le premier soir, par la porte de derrière.', si: enfants },

  restaurant: { titre: 'Ouvrir un restaurant pour les joueurs', texte: 'Ils déjeunent dans leur voiture. Le médecin a compté les emballages.', pro: true, cout: 190, avis: { ambitieux: 1, prudent: -1 }, porteur: ['ambitieux'], fait: 'Premier service à midi. Le capitaine a repris du poisson.' },
  labo: { titre: 'Créer un laboratoire du sport', texte: 'Des capteurs, un dortoir de sieste, une chambre froide. Les blessures musculaires ont coûté cher l’an passé.', pro: true, cout: 330, avis: { ambitieux: 1, traditionnel: -1, prudent: 0 }, porteur: ['ambitieux'], fait: 'Les joueurs portent des capteurs même pour dormir.' },
  ecranGeant: { titre: 'Remplacer l’écran géant', texte: 'Il lui manque une colonne de pixels. Les partenaires paient pour y être vus en entier.', pro: true, cout: 460, avis: { ambitieux: 1, prudent: -1, traditionnel: 0 }, porteur: ['ambitieux', 'prudent'], fait: 'Test réussi à la tombée de la nuit : on le voit de l’autoroute.' },
  boutiqueVille: { titre: 'Ouvrir une boutique au centre-ville', texte: 'Un bail se libère dans la rue commerçante. Le loyer est rude, le passage énorme.', pro: true, cout: 420, avis: { ambitieux: 1, prudent: -1, traditionnel: 0 }, porteur: ['ambitieux'], fait: 'File sur le trottoir le jour de l’ouverture.' },
  reseauMonde: { titre: 'Bâtir un réseau de recruteurs à l’étranger', texte: 'Six personnes, six pays. On arrête d’acheter des joueurs vus sur des vidéos.', pro: true, cout: 90, avis: { ambitieux: 1, prudent: -1, traditionnel: -1 }, porteur: ['ambitieux'], fait: 'Le premier rapport est arrivé à trois heures du matin, avec quarante photos.' },
  studio: { titre: 'Monter un studio vidéo sous la tribune', texte: 'Les chaînes racontent le club à notre place. On pourrait le faire nous-mêmes.', pro: true, cout: 170, avis: { ambitieux: 1, traditionnel: -1 }, porteur: ['ambitieux'], fait: 'Première émission en direct. Le micro du président était ouvert avant.' },
  psychologue: { titre: 'Engager une psychologue pour le groupe', texte: 'Deux joueurs dorment mal, un troisième ne parle plus. L’entraîneur dit qu’il n’est pas formé pour ça.', pro: true, cout: 0, avis: { jeunes: 1, traditionnel: -1, ambitieux: 1 }, porteur: ['jeunes', 'ambitieux'], fait: 'Le capitaine y est allé le premier, pour montrer que c’était permis.' },
  residence: { titre: 'Construire une résidence pour les jeunes', texte: 'Les meilleurs de quinze ans signent là où ils peuvent dormir.', pro: true, cout: 620, avis: { jeunes: 1, prudent: -1, traditionnel: 1 }, porteur: ['jeunes'], fait: 'Vingt-quatre clés remises. Le couvre-feu a tenu un soir.' },
  prixVariables: { titre: 'Faire varier le prix des places', texte: 'Plus cher contre les grands, presque rien un lundi de pluie. La direction financière adore, la tribune beaucoup moins.', pro: true, cout: 0, avis: { prudent: 1, traditionnel: -1, ambitieux: 1, jeunes: -1 }, porteur: ['prudent'], fait: 'Le prochain derby affiche un prix que personne n’ose lire à voix haute.' },
  accueilJoueurs: { titre: 'Engager quelqu’un pour accueillir les nouveaux joueurs', texte: 'Le dernier arrivé a vécu six semaines à l’hôtel, avec deux enfants.', pro: true, cout: 0, avis: { traditionnel: 1, ambitieux: 1, prudent: -1 }, porteur: ['traditionnel', 'ambitieux'], fait: 'Première mission : trouver un dentiste un dimanche.' },
  visites: { titre: 'Ouvrir le stade aux visites', texte: 'Vestiaire, couloir, banc de touche. Des gens paieraient pour s’asseoir dans votre fauteuil.', pro: true, cout: 90, avis: { traditionnel: 1, prudent: 1 }, porteur: ['prudent', 'traditionnel'], fait: 'Le premier groupe a laissé un mot sur votre bureau.' },
  clubFrere: { titre: 'S’allier à un club formateur étranger', texte: 'Leurs meilleurs jeunes chez nous, nos entraîneurs chez eux. Il faut y aller souvent, et tenir parole.', pro: true, cout: 140, avis: { jeunes: 1, ambitieux: 1, prudent: -1, traditionnel: -1 }, porteur: ['jeunes', 'ambitieux'], fait: 'Poignée de main sous trente-huit degrés. Deux entraîneurs partent lundi.' },
  sansLiquide: { titre: 'Supprimer l’argent liquide au stade', texte: 'Des files plus courtes et plus de ventes. Les plus âgés devront s’y faire.', pro: true, cout: 80, avis: { prudent: 1, traditionnel: -1, ambitieux: 1 }, porteur: ['prudent'], fait: 'Un monsieur a gardé ses pièces sur le comptoir jusqu’à la mi-temps.' },
  laboPelouse: { titre: 'Acheter des lampes pour la pelouse', texte: 'Un virage ne voit pas le soleil de novembre à février. L’herbe non plus.', pro: true, cout: 260, avis: { ambitieux: 1, prudent: -1, traditionnel: 1 }, porteur: ['ambitieux', 'traditionnel'], fait: 'Elles brillent toute la nuit. Des voisins ont cru à un match.' },
  carClub: { titre: 'Acheter un car aux couleurs du club', texte: 'On loue le même car que l’équipe de basket. Il sent le basket.', pro: true, cout: 380, avis: { ambitieux: 1, prudent: -1, traditionnel: 1 }, porteur: ['ambitieux', 'traditionnel'], fait: 'Des enfants l’ont suivi à vélo jusqu’au rond-point.' },
};

export const coutProjet = (p: Partie, id: ProjetId): number => { const x = PROJETS[id]; return x.cout ? (x.pro ? enMilliers(p, x.cout) : petit(p, x.cout)) : 0; };

/** Un projet se propose s'il n'existe pas encore, si la caisse suit, et s'il n'a pas été fermé depuis peu. */
export function projetPossible(p: Partie, id: ProjetId): boolean {
  const x = PROJETS[id], c = coutProjet(p, id);
  if (aDeja(p, id) || !(x.si?.(p) ?? true)) return false;
  if (p.acquis?.some((q) => q.id === id && q.fin && addDays(q.fin, 500) > p.date)) return false;
  return peutPayer(p, c * 1.5) && supporteCharge(p, id);
}

export function ouvrirProjet(p: Partie, id: ProjetId): string {
  const x = PROJETS[id], c = coutProjet(p, id);
  if (c) mouvement(p, ACQUIS[id as IdAcquis].cat === 'personnel' ? 'personnel' : 'travaux', -c);
  acquerir(p, id, x.titre);
  return x.fait;
}
