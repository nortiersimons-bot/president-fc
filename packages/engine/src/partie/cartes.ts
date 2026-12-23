/**
 * De nouvelles lettres, écrites en données : pour chaque réponse, ce qu'elle coûte, ce qu'elle déplace tout de suite,
 * ce qu'elle ouvre au club pour de bon (acquis.ts) et la lettre qu'elle fera revenir plus tard. Une réponse sans aucune
 * suite n'existe pas : un test le vérifie pour toutes les cartes du jeu.
 */
import type { Rng } from '../rng.ts';
import type { Partie } from './types.ts';
import { ACQUIS, acquerir, aDeja, bouger, petit, supporteCharge, type IdAcquis, type Mensuel } from './acquis.ts';
import { enMilliers, enPro } from './grandclub.ts';
import { assurerGamins } from './gamins.ts';
import { formerAuxGestes } from './liens.ts';
import { matchRecent } from './rythme.ts';
import type { ModeleSituation } from './situations.ts';
import { assurerVie, mouvement, type Categorie } from './vie.ts';

interface Suite { dit: string; /** Euros de P4 dans un petit club, milliers dans un grand. */ caisse?: number; cat?: Categorie; g?: Partial<Record<Mensuel, number>>; ouvre?: IdAcquis; /** Lettre qui reviendra, et dans combien de jours. */ puis?: [string, number]; /** Ce que la réponse change ailleurs au club (liens.ts, gamins.ts). */ aussi?: (p: Partie) => void }
interface Reponse extends Suite { l: string; /** Une fois sur combien ça tourne autrement. */ sinon?: Suite & { p: number } }
interface Carte { de: string | string[]; objet: string; texte: string | string[]; choix: Reponse[]; silence?: Suite; si?: (p: Partie) => boolean; delai?: number; suite?: true }

const mois = (...l: number[]) => (p: Partie) => l.includes(Number(p.date.slice(5, 7)));
const bras = (n: number) => (p: Partie) => assurerVie(p).benevoles.length >= n;
const petits = (p: Partie) => (p.jeunes?.equipes.length ?? 0) >= 2;
const saison = mois(9, 10, 11, 12, 1, 2, 3, 4, 5);

/** Le courrier d'un petit club. */
export const CARTES: Record<string, Carte> = {
  apprenti: { de: 'L’assistante sociale de la commune', objet: 'Un jeune à occuper', texte: 'Il a dix-sept ans, il ne va plus à l’école et il connaît le nom de toutes les herbes. Il pourrait aider au terrain, quelques heures par semaine, contre un petit défraiement.', delai: 500, choix: [
    { l: 'Le prendre pour la saison', dit: 'Il est arrivé avec dix minutes d’avance et son propre râteau.', ouvre: 'apprenti', g: { commune: 2, benevoles: -1 } },
    { l: 'Le prendre à l’essai un samedi', dit: 'Il a tracé les lignes comme au cordeau.', puis: ['apprentiSuite', 28], g: { terrain: 2 } },
    { l: 'On n’a personne pour l’encadrer', dit: 'L’assistante sociale raccroche en soupirant. L’échevin l’apprendra.', g: { commune: -3 } }] },
  apprentiSuite: { suite: true, de: 'Le responsable du terrain', objet: 'Le gamin de l’autre samedi', texte: 'Il est revenu trois samedis sans qu’on lui demande rien. Il attend devant la grille avant moi. Je veux bien m’en occuper, si vous le défrayez.', choix: [
    { l: 'D’accord, jusqu’à l’été', dit: 'Il a reçu une veste du club. Il dort peut-être avec.', ouvre: 'apprenti', g: { benevoles: 2, commune: 2 } },
    { l: 'La caisse ne suit pas', dit: 'Le lundi suivant, il n’était pas devant la grille.', g: { benevoles: -4, commune: -2 } }] },
  champion: { de: 'Un ancien champion cycliste du village', objet: 'Je m’ennuie, président', texte: 'J’ai gagné trois étapes, il y a longtemps. Je peux parler aux gamins : la défaite, l’effort, le dentifrice aussi. Je ne demande qu’un café.', si: petits, delai: 700, choix: [
    { l: 'L’inviter chaque mois', dit: 'Il a apporté son maillot. Les gamins font la file pour le toucher.', ouvre: 'champion', g: { enfants: 1, benevoles: -1 } },
    { l: 'Une soirée payante avec lui', dit: 'Salle pleine, trois heures d’anecdotes, dont deux vraies.', caisse: 260, cat: 'événements', g: { supporters: 2, benevoles: -2 } },
    { l: 'Le remercier', dit: 'Il a compris. Il ira raconter ça au café d’en face.', g: { supporters: -2 } }] },
  potager: { de: 'Une bénévole de la buvette', objet: 'Il y a de la place derrière', texte: 'Le talus derrière la buvette ne sert qu’à perdre des ballons. Avec trois planches, on y met un potager. La soupe du dimanche viendrait de chez nous.', si: (p) => bras(5)(p) && mois(2, 3, 4, 5)(p), delai: 600, choix: [
    { l: 'Lui donner le talus et un budget', dit: 'Trois planches, huit bénévoles et déjà une dispute sur les poireaux.', caisse: -220, cat: 'matériel', ouvre: 'potager', g: { benevoles: 3 } },
    { l: 'Oui, mais avec ses propres planches', dit: 'Elle a trouvé des palettes. C’est tordu, mais ça pousse.', ouvre: 'potager', g: { benevoles: -2 }, sinon: { p: .4, dit: 'Les lapins ont tout mangé en une nuit. On n’en a plus parlé.', g: { benevoles: -3 } } },
    { l: 'Non : on y perd assez de ballons', dit: 'Elle a rangé son plan dans la poche de son tablier.', g: { benevoles: -4 } }] },
  camp: { de: 'Le chef du groupe scout', objet: 'Trente tentes au mois d’août', texte: 'Notre prairie est vendue. Pourrions-nous camper sur votre terrain annexe, chaque été ? Nous laissons l’endroit propre. Presque.', si: (p) => !p.commune?.annexeVendue && mois(3, 4, 5, 6, 7)(p), delai: 700, choix: [
    { l: 'Oui, contre un loyer', dit: 'Trente tentes, un drapeau, et une herbe couchée jusqu’en septembre.', ouvre: 'camp', g: { terrain: -4 } },
    { l: 'Oui, gratuitement', dit: 'Les parents scouts ont repeint la barrière pour dire merci.', g: { commune: 6, enfants: 2, terrain: -5, benevoles: 2 } },
    { l: 'La pelouse passe avant', dit: 'Ils camperont chez le voisin. Leur chef est aussi conseiller communal.', g: { commune: -4, terrain: 1 } }] },
  jumeauPro: { de: 'Le centre de formation d’un club professionnel', objet: 'Travailler ensemble', texte: 'Nos entraîneurs viendraient chez vous une fois par mois, et nous paierions une somme chaque saison. En échange, nous parlons les premiers à vos meilleurs jeunes.', si: (p) => petits(p) && !p.marche?.partenaire, delai: 900, choix: [
    { l: 'Signer pour deux ans', dit: 'Leurs entraîneurs ont de beaux survêtements. Les parents ont déjà posé la question.', ouvre: 'jumeauPro', g: { jeunes: 2, supporters: -2 } },
    { l: 'Négocier : un entraîneur, pas de priorité', dit: 'Ils envoient quelqu’un quatre fois, puis plus personne. C’était toujours ça.', g: { jeunes: 2 }, sinon: { p: .5, dit: 'Ils ont signé avec le club voisin.', g: { enfants: -2 } } },
    { l: 'Nos jeunes restent à nous', dit: 'Applaudissements au bar. Deux pères de bons joueurs n’ont pas applaudi.', g: { supporters: 3, enfants: -1 } }] },
  fresqueEcole: { de: 'Un instituteur', objet: 'Cent vingt dessins', texte: 'Mes élèves ont dessiné votre club. Il y a un gardien à quatre bras et un président très grand. Peut-on les accrocher au mur du stade ?', si: saison, delai: 700, choix: [
    { l: 'Les imprimer en grand sur le mur', dit: 'Le jour de l’accrochage, il y avait plus de monde qu’au derby.', caisse: -380, cat: 'travaux', ouvre: 'fresqueEcole', g: { supporters: 2 } },
    { l: 'Les afficher à la buvette un mois', dit: 'Les parents sont venus. Le gardien à quatre bras a été vendu aux enchères.', caisse: 90, cat: 'buvette', g: { commune: 1 } },
    { l: 'Pas le moment', dit: 'L’instituteur a dit aux élèves que le président était très occupé.', g: { commune: -3 } }] },
  veillee: { de: 'L’aide-ménagère du quartier', objet: 'Monsieur Albert mange seul', texte: 'Et il n’est pas le seul. Le dimanche, je compte onze personnes qui ne parlent à personne. Votre buvette est chauffée, non ?', si: (p) => bras(5)(p) && mois(10, 11, 12, 1, 2)(p), delai: 700, choix: [
    { l: 'Une grande table, un dimanche par mois', dit: 'Monsieur Albert avait mis une cravate.', ouvre: 'veillee', g: { commune: 3, benevoles: -2 } },
    { l: 'Un repas pour Noël', dit: 'Onze couverts, une dinde, et une chanson que personne ne connaissait en entier.', caisse: -140, cat: 'événements', g: { commune: 2, supporters: 2 } },
    { l: 'Ce n’est pas le rôle du club', dit: 'Elle n’a pas insisté. Elle en a parlé à la doyenne.', g: { commune: -3, supporters: -2 } }] },
  marcheClub: { de: 'Trois producteurs du coin', objet: 'Votre parking, le samedi matin', texte: 'Un fromager, une maraîchère et un boucher cherchent un endroit. Votre parking est vide le samedi matin. On paie, et on boit nos cafés chez vous.', si: bras(5), delai: 700, choix: [
    { l: 'Leur ouvrir le parking', dit: 'À dix heures, il n’y avait plus de fromage. Les jeunes se garent à l’école.', ouvre: 'marcheClub', g: { benevoles: -2 } },
    { l: 'Seulement les jours de match', dit: 'Ils sont venus une fois, avec du saucisson pour tout le monde.', caisse: 110, cat: 'locations', g: { supporters: 2 } },
    { l: 'Les parents ont besoin des places', dit: 'Les parents vous remercient. Les producteurs moins.', g: { commune: -2, benevoles: 1 } }] },
  collecte: { de: 'Le service du sang', objet: 'Quatre après-midi par an', texte: 'Il nous faut une grande pièce, des toilettes propres et des biscuits. Votre clubhouse serait parfait. Certains de vos joueurs aussi.', delai: 900, choix: [
    { l: 'Ouvrir le clubhouse quatre fois par an', dit: 'Le défenseur le plus dur du club s’est évanoui avant l’aiguille.', ouvre: 'collecte', g: { benevoles: -2, reputation: 1 } },
    { l: 'Y aller en équipe, ailleurs', dit: 'Vingt-deux bras tendus. Dimanche, les jambes étaient un peu molles.', g: { commune: 2, vestiaire: 2 } },
    { l: 'Refuser', dit: 'La commune prêtera sa salle. Elle l’a fait remarquer.', g: { commune: -2 } }] },
  brocante: { de: 'Le comité de quartier', objet: 'Reprendre la brocante', texte: 'On est trop vieux pour porter des barrières. La brocante du printemps cherche un nouveau patron. Elle rapporte, mais elle use.', si: bras(6), delai: 900, choix: [
    { l: 'La reprendre', dit: 'Deux cents emplacements, un orage, et une caisse bien lourde.', ouvre: 'brocante', g: { benevoles: -4, commune: 2 } },
    { l: 'Tenir seulement le bar', dit: 'Quatorze heures debout, et plus une saucisse.', caisse: 280, cat: 'buvette', g: { benevoles: -3 } },
    { l: 'Laisser tomber', dit: 'La brocante disparaît. On vous en parlera encore dans dix ans.', g: { commune: -3, supporters: -1 } }] },
  malaise: { de: 'Le délégué du club', objet: 'Un homme est tombé en tribune', texte: 'À la 60e, un spectateur s’est écroulé. Les secours ont mis onze minutes. Il va bien, mais on a tous compté les minutes.', si: (p) => !!matchRecent(p, 6, true) && !aDeja(p, 'defibrillateur'), delai: 900, choix: [
    { l: 'Acheter un défibrillateur cette semaine', dit: 'Il est au mur. L’homme est venu le voir, avec sa femme et une tarte.', caisse: -1500, cat: 'matériel', ouvre: 'defibrillateur', g: { supporters: 4 } },
    { l: 'Former des bénévoles aux premiers gestes', dit: 'Dix bénévoles à genoux sur la moquette, un samedi entier.', caisse: -180, cat: 'bénévoles', g: { benevoles: 3, supporters: 1 }, aussi: formerAuxGestes },
    { l: 'Il va bien, on n’en parle plus', dit: 'Sa femme, elle, en parle.', g: { supporters: -5, commune: -2 } }], silence: { dit: 'la famille s’étonne qu’aucun responsable n’ait appelé.', g: { supporters: -5 } } },
  sauvetage: { de: 'Le délégué du club', objet: 'Il a servi', texte: 'Dimanche, un arrière-grand-père est tombé près de la buvette. Quatre minutes, le boîtier sous l’horloge, et il a rouvert les yeux. Il demande qui paie sa bière.', si: (p) => aDeja(p, 'defibrillateur') && !!matchRecent(p, 6, true), delai: 2000, choix: [
    { l: 'Réunir tous ceux qui ont aidé', dit: 'Silence, puis une ovation. Personne n’avait vu pleurer le boucher.', g: { supporters: 6, benevoles: 5, commune: 4 } },
    { l: 'Ouvrir une formation à tout le village', dit: 'Soixante inscrits. Le club a appris quelque chose à tout le monde.', caisse: -240, cat: 'bénévoles', g: { commune: 7, reputation: 2 } }] },
  projecteurs: { de: 'Un voisin insomniaque', objet: 'Vos projecteurs dans ma chambre', texte: 'Il est vingt-deux heures quarante et je lis cette lettre sans allumer. Vous vous entraînez encore. Moi, je me lève à cinq heures.', si: saison, delai: 300, choix: [
    { l: 'Éteindre à vingt et une heures trente', dit: 'Le voisin dort. L’entraîneur coupe la séance au milieu d’un exercice.', g: { commune: 4, vestiaire: -3 } },
    { l: 'Payer des caches sur les pylônes', dit: 'Deux caches noirs, une nuit noire, et une bouteille devant votre porte.', caisse: -320, cat: 'travaux', g: { commune: 5 } },
    { l: 'On s’entraîne quand on peut', dit: 'Il écrira à la commune. Il écrit très bien, la nuit.', g: { commune: -5, vestiaire: 1 }, puis: ['projecteursSuite', 40] }], silence: { dit: 'il a envoyé la même lettre au bourgmestre.', g: { commune: -5 } } },
  projecteursSuite: { suite: true, de: 'Le service de l’environnement', objet: 'Contrôle de votre éclairage', texte: 'Suite à la plainte d’un riverain, un agent a mesuré la lumière chez lui. On peut y lire un journal. Le club a un mois pour agir.', choix: [
    { l: 'Poser les caches, enfin', dit: 'Plus cher qu’au début, mais c’est réglé.', caisse: -520, cat: 'travaux', g: { commune: 2 } },
    { l: 'Contester les mesures', dit: 'L’appareil était mal réglé. Le voisin a acheté des volets.', g: { commune: -2 }, sinon: { p: .6, dit: 'Contestation rejetée : une amende, et les caches en plus.', caisse: -900, cat: 'frais fixes', g: { commune: -4 } } }], silence: { dit: 'l’amende est tombée, avec les caches à payer.', caisse: -900, cat: 'frais fixes', g: { commune: -4 } } },
  bourseChaussures: { de: 'Une maman des U9', objet: 'Des chaussures à soixante euros', texte: 'Mon fils change de pointure deux fois par an. On pourrait échanger les anciennes au club, non ? J’ai déjà un carton.', si: petits, delai: 400, choix: [
    { l: 'Un grand troc à la buvette', dit: 'Cent dix paires, une seule qui pue vraiment, et du café toute la journée.', caisse: 90, cat: 'buvette', g: { enfants: 2, benevoles: -1, commune: 1 } },
    { l: 'Le club achète un petit stock', dit: 'Une armoire de chaussures : on rend, on prend, on ne dit rien.', caisse: -260, cat: 'jeunes', g: { enfants: 3, commune: 3 } },
    { l: 'À chacun ses chaussures', dit: 'Son fils jouera au judo. On y va pieds nus.', g: { enfants: -1, benevoles: -1 } }] },
  tagueurs: { de: 'Le garde champêtre', objet: 'On a attrapé vos tagueurs', texte: 'Ils sont deux, ils ont quatorze ans, et ils écrivent mal le nom du club d’à côté. Je vous les laisse avant d’appeler les parents.', delai: 500, choix: [
    { l: 'Les faire repeindre le mur', dit: 'Trois samedis de peinture. L’un des deux joue maintenant au foot chez vous.', g: { enfants: 1, commune: 3, benevoles: -1 } },
    { l: 'Porter plainte', dit: 'Le mur sera payé. Les parents ne vous saluent plus.', caisse: 320, cat: 'événements', g: { commune: -2, supporters: -1 } },
    { l: 'Leur donner un vrai mur', dit: 'Ils ont peint le gardien. Il est ressemblant, c’est gênant.', caisse: -120, cat: 'matériel', g: { supporters: 3, commune: 1 } }] },
  friterie: { de: 'Le patron d’une friterie ambulante', objet: 'Ma place, votre pourcentage', texte: 'Le dimanche, vos gens ont faim et votre friteuse a deux ans de plus que moi. Laissez-moi l’entrée du stade : je vous donne une part.', si: (p) => bras(4)(p) && saison(p), delai: 500, choix: [
    { l: 'Accepter pour toute la saison', dit: 'La file fait le tour du parking. Votre friteuse prend la poussière.', caisse: 420, cat: 'locations', g: { benevoles: -5, supporters: 2 } },
    { l: 'Seulement les jours de derby', dit: 'Deux dimanches, deux victoires pour les estomacs.', caisse: 130, cat: 'locations', g: { supporters: 1 } },
    { l: 'Soutenir notre friteuse', dit: 'La responsable du bar vous a servi la première barquette. Trop de sel, beaucoup de fierté.', caisse: -90, cat: 'matériel', g: { benevoles: 5 } }] },
  gamin: { de: 'Mathis, neuf ans', objet: 'pour le presidant', texte: '« Bonjour. Mon papi venait voir tous les matchs. Il est mort. Est-ce que je peux aller sur le terrain avec les joueurs une fois ? Il avait la même écharpe. »', si: (p) => petits(p) && saison(p), delai: 1500, choix: [
    { l: 'Oui, avec l’écharpe de son papi', dit: 'Il a tenu la main du capitaine. Personne n’a parlé pendant une minute entière.', g: { supporters: 5, vestiaire: 3 } },
    { l: 'Oui, et une plaque pour le papi', dit: 'La place numéro 14 porte son nom. Mathis s’y assoit.', caisse: -80, cat: 'événements', ouvre: 'plaques', g: { supporters: 4 } },
    { l: 'Répondre plus tard', dit: 'La lettre est restée sous une pile. La bénévole qui l’a retrouvée ne vous a rien dit.', g: { benevoles: -4 } }], silence: { dit: 'une bénévole a retrouvé la lettre du petit. Elle ne vous a rien dit.', g: { benevoles: -4, supporters: -2 } } },
  chien: { de: 'La capitaine des dames du club de marche', objet: 'Le chien du dimanche', texte: 'Un chien dort dans votre abri de touche depuis trois semaines. Il connaît déjà la règle du hors-jeu. Quelqu’un doit s’en occuper.', delai: 1500, choix: [
    { l: 'L’adopter comme mascotte', dit: 'Il a un collier aux couleurs du club et un avis sur l’arbitrage.', caisse: -110, cat: 'supporters', g: { supporters: 4, vestiaire: 2, abonnes: 6 } },
    { l: 'Lui trouver une famille', dit: 'Il vit chez le gardien. Il revient seul, les jours de match.', g: { commune: 2, supporters: 1 } },
    { l: 'Appeler le refuge', dit: 'Le banc est vide. Le vestiaire fait la tête.', g: { vestiaire: -3, supporters: -1 } }] },
  heritage: { de: 'Un notaire de la ville', objet: 'Succession de Mme Germaine D.', texte: 'Elle n’a jamais manqué un match. Elle laisse au club une petite somme, à une condition : que son banc reste au bord du terrain.', si: (p) => p.historique.length >= 1, delai: 3000, choix: [
    { l: 'Accepter, et garder le banc', dit: 'Le banc est repeint. On ne s’y assoit pas.', caisse: 1900, cat: 'événements', ouvre: 'plaques', g: { supporters: 2 } },
    { l: 'Accepter, et ranger le banc', dit: 'L’argent est arrivé. Le banc est au grenier. Tout le village le sait.', caisse: 1900, cat: 'événements', g: { supporters: -9, commune: -4 } },
    { l: 'Donner la somme aux jeunes', dit: 'Un équipement complet pour les petits, et son prénom sur la porte du local.', g: { jeunes: 3, enfants: 2, commune: 4 } }] },
  busScolaire: { de: 'La directrice du bus scolaire', objet: 'Un car qui part à la casse', texte: 'Il roule encore, il est jaune et il fait un bruit de tracteur. Je vous le donne. L’assurance et le contrôle, c’est pour vous.', si: (p) => petits(p) && !p.gamins?.minibus, delai: 1200, choix: [
    { l: 'Le prendre et le repeindre', dit: 'Il démarre en troisième. Les jeunes l’adorent.', caisse: -850, cat: 'matériel', ouvre: 'covoiturage', g: { enfants: 3 }, aussi: (p) => { assurerGamins(p).minibus ??= p.date; } },
    { l: 'Le revendre aussitôt', dit: 'Un ferrailleur l’a payé en liquide. La directrice l’a vu passer.', caisse: 480, cat: 'événements', g: { commune: -4 } },
    { l: 'Le refuser', dit: 'Il finira au club voisin. Vous l’entendrez arriver.', g: { enfants: -1 } }] },
  rumeur: { de: 'La patronne du café', objet: 'Ce qu’on dit au comptoir', texte: 'On raconte que vous vendez le terrain, que vous partez et que l’entraîneur a une maîtresse. Je sers des bières, pas des vérités, mais il faudrait répondre.', si: saison, delai: 420, choix: [
    { l: 'Convoquer tout le monde un soir', dit: 'Deux heures de questions, dont une sur la maîtresse. On repart rassuré.', g: { supporters: 4, comite: -1, benevoles: 2 } },
    { l: 'En rire dans le journal local', dit: 'Votre réponse a fait rire tout le village. Sauf la femme de l’entraîneur.', g: { reputation: 1, vestiaire: -3, supporters: 2 } },
    { l: 'Laisser dire', dit: 'La semaine suivante, vous étiez aussi ruiné.', g: { supporters: -4, comite: -2 } }] },

  /* ---------- Suites données aux lettres d'avant ---------- */
  eclairageRetombe: { suite: true, de: 'Le responsable du terrain', objet: 'Le fil de fer a lâché', texte: 'Le bricolage a tenu quelques semaines. Cette fois, c’est tout le tableau qui a pris l’eau. L’électricien dit qu’il aurait fallu l’appeler la première fois.', choix: [
    { l: 'Le faire venir, au prix fort', dit: 'Tout est neuf. La facture aussi.', caisse: -800, cat: 'matériel', g: { benevoles: 2 } },
    { l: 'Finir la saison dans le noir', dit: 'On distribue des lampes frontales. Ce n’est pas une blague.', ouvre: 'noir', g: { vestiaire: -3 } }], silence: { dit: 'on s’entraîne à la lampe frontale.', g: { vestiaire: -5 }, ouvre: 'noir' } },
  adjointRevanche: { suite: true, de: 'L’entraîneur', objet: 'Votre adjoint, encore', texte: 'Il s’est tenu tranquille un mois. Hier, il a changé ma composition pendant que je parlais à la presse. C’est lui ou moi, à la fin de la saison.', choix: [
    { l: 'Soutenir l’entraîneur, devant l’adjoint', dit: 'La porte est restée ouverte exprès. L’adjoint range ses plots en silence.', g: { vestiaire: 4 } },
    { l: 'Leur donner à chacun son travail', dit: 'L’un dirige, l’autre prend les coups de pied arrêtés. On verra.', g: { vestiaire: 3 }, sinon: { p: .4, dit: 'Ils se partagent le vestiaire. Le vestiaire aussi.', g: { vestiaire: -6 } } }], silence: { dit: 'le vestiaire ne sait plus qui écouter.', g: { vestiaire: -6 } } },
  gardeRancune: { suite: true, de: 'Le directeur technique d’un club voisin', objet: 'Merci pour les enfants', texte: 'Vous n’aviez pas le temps d’aller à l’école communale. Nous, si. Huit élèves se sont inscrits chez nous. Sans rancune ?', choix: [
    { l: 'Aller à l’école, cette fois', dit: 'La directrice vous reçoit entre deux portes. Trois enfants viennent quand même.', g: { enfants: 2, benevoles: -2, commune: 1 } },
    { l: 'Lui répondre avec le sourire', dit: 'Votre réponse est affichée dans leur buvette. À côté des huit photos.', g: { enfants: -2, reputation: 1 } }] },
};

/** Le courrier d'un grand club. */
export const CARTES_PRO: Record<string, Carte> = {
  proFilm: { de: 'Une réalisatrice', objet: 'Un film, pas une publicité', texte: 'Je veux filmer ceux qu’on ne voit pas : la lingère, le jardinier, le remplaçant qui n’entre jamais. Je garde le montage. Je ne vous montrerai rien avant.', delai: 1500, choix: [
    { l: 'Lui donner les clés', dit: 'Elle dort presque au stade. La lingère a demandé un maquilleur.', ouvre: 'documentaire', g: { reputation: 2, comite: -2 } },
    { l: 'Oui, si on relit le montage', dit: 'Elle a refusé et raconté pourquoi, à la radio.', g: { reputation: -2, supporters: -1 }, sinon: { p: .4, dit: 'Elle a cédé. Le film est joli et personne ne le regarde.', g: { abonnes: 3 } } },
    { l: 'Pas de caméra ici', dit: 'La lingère est déçue. Elle vous l’a dit, elle.', g: { vestiaire: -1, supporters: -1 } }] },
  proHopital: { de: 'La cheffe de pédiatrie', objet: 'Pas une photo, une visite', texte: 'Les clubs viennent en décembre avec un photographe. Mes patients sont là aussi en mars. Deux joueurs, une heure, sans caméra ?', delai: 900, choix: [
    { l: 'Un mardi par mois, sans caméra', dit: 'Le dur du vestiaire est ressorti le dernier. Il a demandé à y retourner.', ouvre: 'maillotHopital', g: { vestiaire: 2 } },
    { l: 'Une grande visite, avec les médias', dit: 'De belles images. La cheffe de service a serré les mains sans sourire.', g: { abonnes: 8, reputation: -1, commune: 1 } },
    { l: 'Envoyer un chèque', dit: 'Elle a remercié. Elle aurait préféré une heure.', caisse: -25, cat: 'événements', g: { commune: 3 } }] },
  proCadres: { de: 'Le capitaine', objet: 'On se parle trop tard', texte: 'Quand vous apprenez un problème, tout le monde le connaît depuis un mois. Laissez-nous un café par mois avec vous, à quatre. L’entraîneur n’est pas contre. Il n’est pas pour non plus.', delai: 700, choix: [
    { l: 'Un café par mois, porte fermée', dit: 'Premier café : trois problèmes, dont un vrai.', ouvre: 'tableCapitaines', g: { vestiaire: 3, comite: -2 } },
    { l: 'D’accord, avec l’entraîneur autour de la table', dit: 'On a beaucoup souri. On n’a pas dit grand-chose.', g: { vestiaire: 1, comite: 1 } },
    { l: 'Ils ont un entraîneur pour ça', dit: 'L’entraîneur vous remercie. Le capitaine a cessé de prévenir.', g: { vestiaire: -5 } }] },
  proArbitres: { de: 'Le département de l’arbitrage', objet: 'Expliquer nos décisions chez vous', texte: 'Un arbitre reverrait ses images avec votre public, une fois par mois. Aucun club n’a osé. Le premier soir sera long.', si: saison, delai: 900, choix: [
    { l: 'Ouvrir la salle de presse', dit: 'Le premier soir a duré trois heures. À la fin, la salle s’est levée pour lui.', ouvre: 'arbitrageOuvert', g: { supporters: -1, reputation: 2 } },
    { l: 'Un seul soir, pour essayer', dit: 'Le penalty de la saison passée a été rejoué onze fois.', g: { reputation: 1, supporters: 2 } },
    { l: 'Notre public n’est pas prêt', dit: 'C’est sorti dans la presse. Le public se demande ce que vous vouliez dire.', g: { supporters: -4 } }] },
  proSono: { de: 'Le meneur de la tribune debout', objet: 'Il nous faut un vrai micro', texte: 'Je crie dans un cône de chantier. Donnez-nous une sono et un tambour, et je vous donne une tribune. Je ne promets rien sur les paroles.', si: saison, delai: 700, choix: [
    { l: 'Payer la sono', dit: 'On l’entend depuis la gare. Les paroles aussi.', caisse: -18, cat: 'supporters', ouvre: 'chantreTribune', g: { supporters: 4 } },
    { l: 'La sono, contre une charte des chants', dit: 'Ils ont signé la charte. Ils l’ont aussi mise en chanson.', caisse: -18, cat: 'supporters', ouvre: 'chantreTribune', g: { commune: 2 }, sinon: { p: .35, dit: 'Ils ont refusé la charte et gardé le cône. Il a une banderole, maintenant.', g: { supporters: -5 } } },
    { l: 'Le cône suffit', dit: 'Samedi, le stade a entendu ce que le meneur pense de vous. Au cône.', g: { supporters: -5 } }] },
  proSiege: { de: 'La fédération des clubs de supporters', objet: 'Deux chaises autour de la table', texte: 'Ailleurs, des supporters siègent au conseil, avec une voix pour parler, pas pour voter. Nous voulons savoir où va notre argent.', delai: 1200, choix: [
    { l: 'Leur ouvrir la salle du conseil', dit: 'Leur première question : le prix du café des administrateurs.', ouvre: 'conseilSupporters', g: { supporters: 6, comite: -5 } },
    { l: 'Publier les comptes chaque trimestre', dit: 'Trois cents lecteurs, dont deux comptables très bavards.', g: { supporters: 3, comite: -1, reputation: 1 } },
    { l: 'Un conseil n’est pas un parlement', dit: 'Les administrateurs applaudissent. Dehors, on prépare des banderoles.', g: { supporters: -7, comite: 3 }, puis: ['proSiegeSuite', 45] }], silence: { dit: 'les supporters ont lu votre silence à voix haute, au micro.', g: { supporters: -6 } } },
  proSiegeSuite: { suite: true, de: 'La fédération des clubs de supporters', objet: 'Onze mille signatures', texte: 'Vous nous aviez répondu qu’un conseil n’est pas un parlement. Voici onze mille signatures. Il a fallu deux brouettes.', choix: [
    { l: 'Leur ouvrir deux chaises', dit: 'Ils sont entrés avec les brouettes. Le conseil s’est serré.', ouvre: 'conseilSupporters', g: { supporters: 5, comite: -6 } },
    { l: 'Les recevoir, sans rien promettre', dit: 'Poignées de main et photos. Ils ont laissé les brouettes devant l’entrée.', g: { supporters: -3 } }], silence: { dit: 'les brouettes sont toujours devant l’entrée.', g: { supporters: -8, reputation: -2 } } },
  proPari: { de: 'Un site de paris', objet: 'Votre manche, notre logo', texte: 'Nous contournons la loi avec un site de « résultats » qui porte notre nom. C’est permis, nos avocats sont formels. Le chèque est très gros.', delai: 1200, choix: [
    { l: 'Refuser, et le dire', dit: 'Le communiqué fait trois lignes. Des parents vous arrêtent dans la rue.', ouvre: 'pariPropre', g: { comite: -3, supporters: 3 } },
    { l: 'Accepter le chèque', dit: 'L’argent est là. Un père a découpé la manche de son fils.', caisse: 520, cat: 'sponsors', g: { supporters: -5, reputation: -3, commune: -4 }, puis: ['proPariSuite', 80] },
    { l: 'Refuser en silence', dit: 'Personne ne saura ce que vous avez refusé. Sauf le directeur financier.', g: { comite: -2 } }] },
  proPariSuite: { suite: true, de: 'La commission des jeux', objet: 'Votre manche nous intéresse', texte: 'Le site de « résultats » affiché sur votre manche mène en deux clics à des paris. Expliquez-nous comment vous ne l’avez pas vu.', choix: [
    { l: 'Retirer le logo et rendre une partie', dit: 'La manche est nue. L’amende reste petite.', caisse: -260, cat: 'sponsors', g: { reputation: 1, supporters: 2 } },
    { l: 'Laisser les avocats répondre', dit: 'Six mois de courriers, puis plus rien. Ils étaient vraiment bons.', caisse: -60, cat: 'frais fixes', sinon: { p: .6, dit: 'Amende maximale, et votre nom dans tous les journaux.', caisse: -640, cat: 'arbitrage', g: { reputation: -4, supporters: -4 } } }], silence: { dit: 'amende maximale, faute de réponse.', caisse: -640, cat: 'arbitrage', g: { reputation: -4 } } },
  proUniversite: { de: 'Une professeure d’université', objet: 'Prêtez-nous vos muscles', texte: 'Mes doctorants veulent mesurer des sprints. Vos joueurs en font. Nous partageons tout ce que nous trouvons, avec vous et avec tout le monde.', delai: 1000, choix: [
    { l: 'Signer pour deux ans', dit: 'Des trépieds partout. Un ailier a appris qu’il freinait mal.', ouvre: 'donneesPartagees', g: { vestiaire: -1 } },
    { l: 'Oui, mais pour nous seuls', dit: 'Elle a refusé : la science n’a pas de maillot.', g: { reputation: -1 }, sinon: { p: .35, dit: 'Un seul doctorant viendra, le vendredi. Il est très motivé.', caisse: -15, cat: 'personnel', g: { jeunes: 1 } } },
    { l: 'Nos joueurs ne sont pas des souris', dit: 'Le vestiaire a ri. Elle a signé avec un rival.', g: { vestiaire: 2, reputation: -1 } }] },
  proStade: { de: 'Le bourgmestre', objet: 'Le stade dort six jours sur sept', texte: 'Écoles, associations, handisport : ils cherchent un lieu. Une journée par mois, votre stade serait à la ville. Votre jardinier n’est pas encore au courant.', delai: 900, choix: [
    { l: 'Ouvrir une journée par mois', dit: 'Quatre cents enfants sur la pelouse. Le jardinier a regardé ailleurs.', ouvre: 'stadePrete', g: { commune: 5, terrain: -3 } },
    { l: 'Les abords, pas la pelouse', dit: 'Le parking est plein de vélos et de musique. La pelouse va bien.', g: { commune: 2 } },
    { l: 'Le stade est un outil de travail', dit: 'Le bourgmestre note la phrase. Il note tout.', g: { commune: -6 } }] },
  proFrites: { de: 'Une coopérative de producteurs', objet: 'Des frites qui viennent d’ici', texte: 'Vos frites font deux mille kilomètres. Les nôtres en font neuf. Elles coûtent plus cher, et ça se goûte.', delai: 900, choix: [
    { l: 'Changer toute la carte', dit: 'Première mi-temps : une file de quarante mètres et une critique dans le journal. Bonne.', ouvre: 'cuisinierLocal', g: { supporters: 2 } },
    { l: 'Seulement dans les salons', dit: 'Les partenaires adorent. En tribune, on l’a su, on a sifflé la frite.', caisse: 14, cat: 'hospitalité', g: { supporters: -3 } },
    { l: 'Garder le fournisseur', dit: 'Il a baissé ses prix pour vous remercier. Les producteurs sont garés devant le stade, avec leurs patates.', caisse: 25, cat: 'buvette', g: { commune: -4 } }] },
  proDrone: { de: 'Le responsable de la sécurité', objet: 'Un drone au-dessus de l’entraînement', texte: 'On l’a fait tomber avec un ballon. Le tir était superbe. Dedans, il y a douze séances filmées, et la facture au nom de votre prochain adversaire.', si: saison, delai: 1500, choix: [
    { l: 'Le rendre en public, à leur président', dit: 'La photo de la remise fait le tour du pays. Le vestiaire l’a encadrée.', g: { vestiaire: 5, supporters: 4, reputation: 1 } },
    { l: 'Porter plainte auprès de la ligue', dit: 'Amende pour eux, la moitié pour vous. Leur président ne décroche plus.', caisse: 60, cat: 'événements', g: { comite: 2, reputation: -1 } },
    { l: 'Répéter de fausses tactiques sous un autre drone', dit: 'Ils ont préparé tout le match contre un ailier gauche qui n’existe pas.', g: { vestiaire: 4 }, sinon: { p: .4, dit: 'Un joueur l’a raconté en riant à la télévision. La ligue ne rit pas.', caisse: -45, cat: 'arbitrage', g: { reputation: -3 } } }] },
  proAncien: { de: 'La femme d’un ancien joueur', objet: 'Il ne vous le dira jamais', texte: 'Il a marqué pour vous en finale. Aujourd’hui, il ne sort plus et les factures s’empilent. Il ne sait pas que j’écris.', delai: 1500, choix: [
    { l: 'Lui donner un travail à l’école des jeunes', dit: 'Il a mis une semaine à dire oui. Les gamins ne savaient pas qui il était. Leurs pères, si.', ouvre: 'champion', caisse: -8, cat: 'jeunes', g: { supporters: 3 } },
    { l: 'Organiser un match pour lui', dit: 'Le stade s’est levé à la 9e minute, son numéro. Il pleurait dans le tunnel.', caisse: -30, cat: 'événements', g: { supporters: 7, reputation: 2 } },
    { l: 'Payer les factures, sans bruit', dit: 'Il a compris tout seul. Il ne vous en a jamais parlé, et il vous serre la main plus longtemps.', caisse: -20, cat: 'événements', g: { vestiaire: 2 } },
    { l: 'Le club ne peut pas aider tout le monde', dit: 'Un ancien coéquipier l’a raconté à un journaliste.', g: { supporters: -6, reputation: -2 } }], silence: { dit: 'un journaliste a retrouvé la lettre avant vous.', g: { supporters: -7, reputation: -3 } } },
  proBillets: { de: 'Le responsable de la billetterie', objet: 'Huit cents faux billets', texte: 'Pour la prochaine affiche, huit cents places ont été vendues deux fois. Les acheteurs sont de bonne foi. Ils seront tous devant la même porte.', si: saison, delai: 1200, choix: [
    { l: 'Leur ouvrir une tribune, à nos frais', dit: 'Huit cents personnes racontent encore comment vous les avez fait entrer.', caisse: -28, cat: 'entrées', g: { supporters: 6, abonnes: 5 } },
    { l: 'Les renvoyer vers la police', dit: 'Bousculade à la porte 4, trois familles en larmes, une télévision.', g: { supporters: -6, commune: -3 } },
    { l: 'Passer aux billets nominatifs', dit: 'Plus un seul faux. Plus un seul billet offert à un ami non plus.', caisse: -40, cat: 'personnel', g: { supporters: -2, commune: 3, reputation: 1 } }], silence: { dit: 'huit cents personnes sont restées dehors.', g: { supporters: -8 } } },
  proPersonnel: { de: 'Les employés du club', objet: 'Nous aussi, on travaille ici', texte: 'La lingerie, l’accueil, les jardiniers : aucune augmentation depuis trois ans. Le dernier transfert coûtait quarante fois nos salaires réunis. On a fait le calcul à midi.', delai: 900, choix: [
    { l: 'Les augmenter tous', dit: 'La lingère vous a embrassé. Vos chemises n’ont jamais été aussi blanches.', caisse: -95, cat: 'personnel', g: { vestiaire: 2, supporters: 2, comite: -2 } },
    { l: 'Une prime, une seule fois', dit: 'Ils ont dit merci. Ils ont aussi noté la date.', caisse: -35, cat: 'personnel', g: { comite: 1 } },
    { l: 'Leur expliquer les comptes', dit: 'Le jour du match, les maillots sont arrivés humides. Tous.', g: { vestiaire: -4, supporters: -2 } }], silence: { dit: 'les maillots sont arrivés humides au dernier match.', g: { vestiaire: -5 } } },
  proInfluenceur: { de: 'Un créateur de vidéos', objet: 'Trois millions de gens regardent ma cuisine', texte: 'Je veux passer une semaine avec votre équipe et finir par tirer un penalty à la mi-temps. Je ne sais pas tirer. C’est ça qui est bien.', si: saison, delai: 900, choix: [
    { l: 'Toute la semaine, penalty compris', dit: 'Il a tiré dans la tribune. Deux millions de vues en une nuit.', g: { abonnes: 25, vestiaire: -3, supporters: -1 } },
    { l: 'Le penalty seulement', dit: 'Le gardien l’a laissé marquer. Il a pleuré pour de vrai.', g: { abonnes: 10, supporters: 2 } },
    { l: 'Le stade n’est pas une cuisine', dit: 'Il est allé chez le voisin. Leur gardien, lui, a plongé.', g: { abonnes: -4, supporters: 1 } }] },
  proVoitures: { de: 'Un constructeur automobile', objet: 'Vingt voitures, vingt sourires', texte: 'Une voiture par joueur, neuve, à vos couleurs. En échange, ils arrivent tous au stade dedans, même le gardien de deux mètres. Ce sont de petites voitures.', delai: 1000, choix: [
    { l: 'Accepter pour toute la saison', dit: 'Le gardien conduit la tête dehors. Le constructeur est aux anges.', caisse: 190, cat: 'sponsors', g: { vestiaire: -4, abonnes: 4 } },
    { l: 'Les prêter aux éducateurs des jeunes', dit: 'Moins de photos, mais plus personne ne vient à l’entraînement en trois bus.', caisse: 60, cat: 'sponsors', g: { jeunes: 2, commune: 1 } },
    { l: 'Refuser', dit: 'Le vestiaire a appris ce que vous aviez refusé. Le gardien vous remercie.', g: { vestiaire: 2, comite: -2 } }] },
};

/* ---------- Des données aux lettres ---------- */

const argentDe = (p: Partie, s: Suite): number => (!s.caisse ? 0 : enPro(p) ? Math.sign(s.caisse) * enMilliers(p, Math.abs(s.caisse)) : petit(p, s.caisse));

export function cartes(programmer: (p: Partie, modele: string, jours: number, info?: string) => void, quoi: Record<string, Carte>): Record<string, ModeleSituation> {
  const faire = (p: Partie, s: Suite, origine: string): string => {
    const n = argentDe(p, s);
    if (n) mouvement(p, s.cat ?? 'événements', n);
    for (const [m, d] of Object.entries(s.g ?? {}) as [Mensuel, number][]) bouger(p, m, d);
    if (s.ouvre) acquerir(p, s.ouvre, origine);
    s.aussi?.(p);
    if (s.puis) programmer(p, s.puis[0], s.puis[1]);
    return s.dit;
  };
  const ouvre = (c: Carte) => c.choix.flatMap((r) => (r.ouvre && r.ouvre !== 'plaques' ? [r.ouvre] : []));
  return Object.fromEntries(Object.entries(quoi).map(([id, c]): [string, ModeleSituation] => [id, {
    // On ne propose pas ce que le club a déjà, ni ce qu'il ne pourrait pas payer six mois.
    possible: (p) => (c.si?.(p) ?? true) && ouvre(c).every((x) => !aDeja(p, x) && supporteCharge(p, x)),
    ecrire: (_p: Partie, rng: Rng) => ({ de: typeof c.de === 'string' ? c.de : rng.pick(c.de), objet: c.objet, texte: typeof c.texte === 'string' ? c.texte : rng.pick(c.texte), choix: c.choix.map((r) => r.l) }),
    repondre: (p, i, rng) => { const r = c.choix[i]!; return faire(p, r.sinon && rng.chance(r.sinon.p) ? r.sinon : r, c.objet); },
    ...(c.silence ? { silence: (p: Partie) => faire(p, c.silence!, c.objet) } : {}),
    ...(c.suite ? { suite: true } : {}), delai: c.delai ?? 300,
  }]));
}
/** Nom de ce qu'une chose ouvre, pour les résumés. */
export const nomAcquis = (id: IdAcquis): string => ACQUIS[id].nom;
