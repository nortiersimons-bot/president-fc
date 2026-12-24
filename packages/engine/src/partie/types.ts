/**
 * Nouvelle partie « de la P4 à la Pro League » : un président reprend un vrai club de la pyramide belge
 * et le fait vivre semaine après semaine avec le bouton Continuer.
 */
import type { MatchResult } from '../match/types.ts';
import type { Pyramid } from '../pyramid/types.ts';
import type { CoachProfile, IsoDate, Player } from '../world/types.ts';
import type { Vie } from './vie.ts';
import type { Materiel } from './materiel.ts';
import type { Pro } from './pro.ts';
import type { Responsables } from './responsables.ts';
import type { Terrain } from './terrain.ts';
import type { Stade } from './stade.ts';
import type { Mercato } from './mercato.ts';
import type { Marche } from './marche.ts';
import type { Sections } from './sections.ts';
import type { Commune } from './commune.ts';
import type { Presidence } from './presidence.ts';
import type { Quotidien } from './quotidien.ts';
import type { Jeunes } from './jeunes.ts';
import type { Reserve } from './reserve.ts';
import type { Encadrement } from './encadrement.ts';
import type { Vestiaire } from './vestiaire.ts';
import type { Coupes } from './coupes.ts';
import type { Comite } from './comite.ts';
import type { Dettes } from './dettes.ts';
import type { Carriere } from './carriere.ts';
import type { Buvette } from './buvette.ts';
import type { Supporters } from './supporters.ts';
import type { Courrier } from './courrier.ts';
import type { Defis } from './defis.ts';

export const PARTIE_VERSION = 1;

/** Président seul : l'entraîneur gère le terrain. Gestion totale : le joueur fait aussi la compo et l'entraînement. */
export type ModeGestion = 'president' | 'total';

export interface Nouvelle {
  date: IsoDate;
  texte: string;
  type: 'match' | 'club' | 'pyramide' | 'saison';
}

export interface MatchJoue {
  date: IsoDate;
  seriesId: string;
  round: number;
  homeId: string;
  awayId: string;
  result: MatchResult;
  /** Score décidé par la fédération, quand il a remplacé celui du terrain. */
  tapis?: [number, number];
  /** Dernière journée : les buts des autres terrains. */
  ailleurs?: import('./ailleurs.ts').MatchAilleurs[];
}

export interface SaisonPassee {
  annee: number;
  seriesId: string;
  seriesName: string;
  level: number;
  position: number;
  points: number;
  issue: 'montée' | 'descente' | 'maintien';
  /** Club présidé cette saison-là (absent des anciennes sauvegardes). */
  clubId?: string;
}

export interface Partie {
  version: number;
  seed: string;
  date: IsoDate;
  president: { nom: string; titre: 'Président' | 'Présidente'; look?: import('./personnage.ts').Look; passe?: import('./personnage.ts').PassePresident;
    /** Club où il a commencé, enfant. */ enfance?: import('./entourage.ts').Enfance; /** Rang de sa maison. */ maison?: number; /** Reçus à la maison : contact → date. */ recus?: Record<string, string> };
  /** Carnet d'adresses, promesses, affaires personnelles (créé au besoin). */
  entourage?: import('./entourage.ts').Entourage;
  /** Visite du premier jour avec l'ancien président. */
  visite?: import('./visite.ts').Visite;
  /** Photos d'équipe, de la plus ancienne à la plus récente. */
  photos?: import('./photo.ts').PhotoEquipe[];
  mode: ModeGestion;
  /** Bac à sable : argent illimité et aucune sanction financière. */
  bacASable: boolean;
  /** Mode réalisme total (choisi à la création). */
  realisme?: boolean;
  /** Partie française réglée sur les vrais budgets (absent : commencée avant). */
  mesure?: number;
  clubId: string;
  pyramid: Pyramid;
  /** Série jouée en détail cette saison (celle du club). */
  seriesId: string;
  players: Record<string, Player>;
  /** Effectifs des clubs de la série jouée en détail. */
  squads: Record<string, string[]>;
  coaches: Record<string, CoachProfile>;
  /** Matchs du club du joueur, saison en cours. */
  matchs: MatchJoue[];
  nouvelles: Nouvelle[];
  historique: SaisonPassee[];
  nextPlayer: number;
  /** Vie du club : caisse, buvette, bénévoles, sponsors, commune, comité (créée au besoin). */
  vie?: Vie;
  /** Gestion totale : composition, entraînement, causeries (créée au besoin). */
  terrain?: Terrain;
  /** Stade et installations (créé au besoin). */
  stade?: Stade;
  /** Transferts : candidats, départs annoncés, promesses (créé au besoin). */
  mercato?: Mercato;
  /** Prêts, club pro partenaire, clauses de revente, dernier jour du mercato (créé au besoin). */
  marche?: Marche;
  /** Autres équipes : dames, vétérans, walking, foot adapté, futsal, e-sport (créé au besoin). */
  sections?: Sections;
  /** Commune et terrain : bail, drainage, énergie, cohabitation, élections, fusion (créé au besoin). */
  commune?: Commune;
  /** Vie du président, lettres, cagnottes, jumelage, télé, votes, forme juridique (créé au besoin). */
  presidence?: Presidence;
  /** Blessures longues, matchs remis, sécurité, sponsoring en nature (créé au besoin). */
  quotidien?: Quotidien;
  /** École des jeunes (créée au besoin). */
  jeunes?: Jeunes;
  /** Équipe réserve (créée au besoin). */
  reserve?: Reserve;
  /** Staff : entraîneurs, kiné (créé au besoin). */
  encadrement?: Encadrement;
  /** Vestiaire : capitaine, ambiance, situations (créé au besoin). */
  vestiaire?: Vestiaire;
  /** Coupes et amicaux de la saison (créés au besoin). */
  coupes?: Coupes;
  /** Les autres clubs : faits de la saison et palmarès des séries. */
  monde?: import('./monde.ts').Monde;
  /** Parcours européen de la saison. */
  europe?: import('./europe.ts').Europe;
  /** Place européenne gagnée pour la saison suivante. */
  europeQualif?: { comp: import('../world/europeData.ts').EuroComp; etape: import('../competition/europe.ts').EuroStage };
  /** Comité (conseil d'administration) : membres, réunions, assemblée (créé au besoin). */
  comite?: Comite;
  dettes?: Dettes;
  /** Contrôle des comptes du printemps pour monter (24 avril, recours le 22 mai). */
  controleComptes?: { annee: number; ok: boolean };
  /** Carrière du président : réputation, compétences, palmarès, offres (créée au besoin). */
  carriere?: Carriere;
  /** Buvette : carte, stock, brasseur, bière du club (créée au besoin). */
  buvette?: Buvette;
  /** Supporters, abonnements, boutique (créés au besoin). */
  supporters?: Supporters;
  /** Courrier, réseaux sociaux (créés au besoin). */
  courrier?: Courrier;
  /** Défis de la semaine et de carrière (créés au besoin). */
  defis?: Defis;
  /** Matériel : ballons, maillots, tondeuse… (créé au besoin). */
  materiel?: Materiel;
  /** Football professionnel : contrats, offres, licence, presse (créé au besoin). */
  pro?: Pro;
  /** Sièges business et loges (football professionnel). */
  business?: import('./business.ts').Business;
  /** Actionnaire du club (nationale et pro). */
  actionnaire?: import('./business.ts').Actionnaire;
  /** Responsables des pôles du club et délégation (créés au besoin). */
  responsables?: Responsables;
  /** Photo du club au début de la saison (pour le bilan). */
  photoSaison?: import('./bilan.ts').PhotoSaison;
  /** Bilans des saisons terminées (les dix dernières). */
  bilansSaison?: import('./bilan.ts').BilanSaison[];
  /** Impôt sur les bénéfices : pertes à déduire, somme à payer. */
  fisc?: import('./partage.ts').Fisc;
  /** Alertes prises en compte : clé → date jusqu'à laquelle elles sont masquées. */
  alertesReportees?: Record<string, string>;
  courbes?: import('./courbes.ts').Courbes;
  village?: import('./village.ts').Village;
  /** Rivalité née de l'histoire (en plus de la proximité), par club. */
  rivalites?: Record<string, number>;
  memoire?: import('./memoire.ts').Memoire;
  soiree?: import('./soiree.ts').Soiree;
  jourMatch?: import('./jourdematch.ts').JourMatch;
  /** Consignes du président pour les questions de routine des jours de match, valables pour la saison. */
  consignes?: import('./jourdematch.ts').Consignes;
  /** Ordres donnés pendant le dernier match à domicile. */
  placeMatch?: import('./regarder.ts').PlaceFaite;
  mots?: import('./mots.ts').MotsVestiaire;
  miTemps?: import('./mitemps.ts').MiTempsFaite;
  accueil?: import('./foule.ts').Accueil;
  /** Ce que les arbitres gardent de nous. */
  arbitres?: Record<string, import('./arbitres.ts').SouvenirArbitre>;
  entree?: import('./entree.ts').EntreeReglee;
  speaker?: import('./entree.ts').Speaker;
  hommages?: { date: string; nom: string; type: import('./entree.ts').TypeHommage | null }[];
  tirMilieu?: import('./milieu.ts').TirMilieu;
  /** Heure convenue avec un visiteur, président et équipe reçus, feuille contrôlée et réclamation en cours. */
  horaire?: import('./horaire.ts').Horaire;
  visiteurs?: import('./visiteurs.ts').Visiteurs;
  controleFeuille?: import('./feuille.ts').Controle;
  /** Nos matchs remis après coup d'envoi : la date de la journée, et celle où l'on rejoue. */
  reports?: { annee: number; k: number; base: string; date: string }[];
  huisClos?: import('./huisclos.ts').HuisClos;
  /** Date du match où la panne d'éclairage a été réglée. */
  panneReglee?: string;
  /** Date du dernier match où l'on a salué la tribune (ou refusé de le faire). */
  salut?: string;
  radio?: import('./radio.ts').Radio;
  radioProposee?: string;
  /** Fan-zone du prochain grand match, date refusée, et humeur des camions (-3 à 2). */
  fanzone?: import('./fanzone.ts').Zone;
  fanzoneRefusee?: string;
  camions?: number;
  grandStade?: import('./grandstade.ts').GrandStade;
  gobelets?: import('./gobelets.ts').Gobelets;
  gobeletsPlusTard?: number;
  /** Travail en plus après la séance, amitiés du vestiaire, entretiens au bureau. */
  travail?: Record<string, import('./travail.ts').Travail>;
  groupes?: import('./groupes.ts').Groupes;
  /** Joueurs suivis par le recruteur, tuyaux du village, journée de détection. */
  suivis?: Record<string, import('./recruteur.ts').Suivi>;
  informateurs?: import('./informateurs.ts').Informateurs;
  detection?: import('./detection.ts').Detection;
  /** Ventes, échanges, bonus, enchères et recrues. */
  affaires?: import('./affaires.ts').Affaires;
  /** Numéros, brassard, charte, discipline, repas et décor du vestiaire. */
  cabine?: import('./cabine.ts').Cabine;
  /** Visites médicales, blessés, gardiens, changements de poste, adieux. */
  clinique?: import('./clinique.ts').Clinique;
  /** Le travail des joueurs en semaine, les voitures, la préparation d'été. */
  metiers?: import('./metiers.ts').Metiers;
  /** Ce qui attache les joueurs au club. */
  racines?: import('./racines.ts').Racines;
  vieStaff?: import('./tablee.ts').VieStaff;
  gamins?: import('./gamins.ts').EtatGamins;
  /** Album d'autocollants, éveil, école des filles, école des gardiens. */
  ecoles?: import('./ecoles.ts').EtatEcoles;
  /** Tournoi de Pâques, école des devoirs, charte des parents, sport-études. */
  jeunesse?: import('./jeunesse.ts').EtatJeunesse;
  /** Ce que les décisions du président ont laissé au club, et qui continue. */
  acquis?: import('./acquis.ts').Acquis[];
  /** Les décisions prises avant que ces choses existent ont été reprises ce jour-là. */
  acquisRattrapes?: string;
  /** Le jour où les choses du club ont été reliées entre elles (liens.ts). */
  liensNoues?: string;
  site?: import('./amenagement.ts').EtatSite;
  agapes?: import('./agapes.ts').EtatAgapes;
  veillees?: import('./veillees.ts').EtatVeillees;
  installes?: import('./installes.ts').EtatInstalles;
  pendant?: import('./pendant.ts').EtatPendant;
  confidences?: import('./confidences.ts').EtatConfidences;
  vies?: import('./vies.ts').EtatVies;
  dehors?: import('./dehors.ts').EtatDehors;
  tresor?: import('./tresor.ts').EtatTresor;
  plateau?: import('./plateau.ts').EtatPlateau;
  honneurs?: import('./honneurs.ts').EtatHonneurs;
  avantMatch?: import('./avantmatch.ts').EtatAvant;
  mains?: import('./mains.ts').EtatMains;
  protege?: import('./protege.ts').EtatProtege;
  commerces?: import('./commerces.ts').EtatCommerces;
  /** Maillot extérieur, maillot d'époque et sa vente, boutique en ligne. */
  garderobe?: import('./garderobe.ts').EtatGarderobe;
  /** Les meneurs du kop, leur local, leur drap, et le nom de la tribune. */
  kop?: import('./kop.ts').EtatKop;
  /** Le petit musée, l'anniversaire du club et le nettoyage de printemps. */
  souvenirs?: import('./souvenirs.ts').EtatSouvenirs;
  /** La maison de repos, la collecte de sang et la crue. */
  entraide?: import('./entraide.ts').EtatEntraide;
  /** Le journal du lundi : équipe type, anciens suivis, ancien entraîneur en face. */
  lundi?: import('./lundi.ts').EtatLundi;
  /** Le cap à cinq ans, les jetons du budget et le film du club. */
  arene?: import('./arene.ts').EtatArene;
  centre?: import('./centre.ts').EtatCentre;
  sorties?: import('./sorties.ts').EtatSorties;
  siege?: import('./siege.ts').EtatSiege;
  horizon?: import('./horizon.ts').EtatHorizon;
  voisinage?: import('./voisinage.ts').EtatVoisinage;
  cap?: import('./cap.ts').EtatCap;
  convocations?: import('./convocation.ts').Convocations;
  /** Devant le stade : accès pour tous, vélos, navette, tribune des familles. */
  abords?: import('./abords.ts').Abords;
  affaireFeuille?: import('./feuille.ts').AffaireFeuille;
  ordres?: import('./ordres.ts').OrdresFaits;
  /** Gestes du président cette saison : répétés, ils s'usent. */
  gestes?: import('./gestes.ts').Gestes;
  /** Mécène assis au comité : il paie chaque saison. */
  mecene?: { nom: string; montant: number };
  /** Dates des sujets posés au président ces derniers jours. */
  sujetsRecents?: string[];
  /** Dernière fois que chaque sujet d'un jour de match a été posé au président. */
  sujetsMatch?: Record<string, string>;
  negociations?: Record<string, import('./negociation.ts').Discussion>;
  /** Scénario choisi à la création (objectif et délai). */
  scenario?: import('./scenarios.ts').ScenarioEtat;
  /** Obligations fédérales : discipline, fair-play, arbitres, comptes, cotisations impayées. */
  federation?: import('./federation.ts').Federation;
  /** Saison où le président a promis de viser plus haut. */
  promesseSoiree?: number;
  histoires?: import('./histoires.ts').Histoires;
  /** Écusson et maillot choisis à la création. */
  identite?: { motif: MotifEcusson; maillot: MotifMaillot };
  /** Guidage des premières semaines. */
  guide?: import('./guide.ts').Guide;
  /** Les petites choses à faire déjà rencontrées, et depuis quand. */
  decouvertes?: Record<string, string>;
  /** Gens rencontrés en se promenant dans le club : date et sujet de la dernière conversation. */
  promenade?: import('./promenade.ts').Promenade;
  /** Aménagements choisis par le président. */
  decor?: import('./decor.ts').Decor;
  /** Joueurs à qui le président a parlé à l'entraînement de ce soir. */
  visiteSeance?: import('./seance.ts').VisiteSeance;
  /** Le dernier bilan n'a pas encore été montré. */
  bilanAVoir?: boolean;
}

export interface Avance {
  /** Jours écoulés. */
  jours: number;
  /** Ce qui arrête l'avance. */
  arret: 'jour-de-match' | 'semaine' | 'nouvelle-saison' | 'reunion' | 'fin';
  match?: MatchJoue;
}

export type MotifEcusson = 'parti' | 'bande' | 'plein' | 'chevron' | 'croix' | 'etoile';
export type MotifMaillot = 'uni' | 'rayures' | 'cerceaux' | 'moitie' | 'echarpe' | 'manches';
