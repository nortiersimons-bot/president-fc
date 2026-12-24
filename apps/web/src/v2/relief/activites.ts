/**
 * Tout ce que l'on peut faire aujourd'hui au club, du plus pressant au plus facultatif.
 * Le stade n'en montre que quelques-uns ; le programme du jour, sur l'accueil, les montre tous.
 */
import {
  annonceMaman, invitationGroupe, messagesGroupe, parieurEnVue, retourMaman, bebeEnVisite, jeunePropose, papaDuJour, tractationEnCours, controlePossible, repriseDuJour, carPossible, grevePossible, pariAPayer, pariPropose, policeEnCours, presidentDe,
  chienDehors, chienPropose, deblaiPossible, kickerPossible, pompePossible, rondePossible, decouvrir, bilanAVoirRecrues, assurerVie, offresListe, optionsOuvertes, soirPossible, detectionPossible, tuyauEnCours, assurerInformateurs, empechementBureau, huisClosATrancher, radioAEcouter, radioAProposer, fanzonePossible, gobeletsAProposer, abordsAProposer, fideleASaluer, vieuxFidele, gobeletsManquent, stadeAChoisir, equipeAuBar, feuilleAControler, presidentARecevoir, entreeDuJour, arbitreASaluer, grandMatchDuJour, jourDeMatch, motsEnReserve, alertes, decisionsOuvertes, enPro, NOMS_FETES, motsInstallation, photoAFaire, visiteAFaire, projetsEnCours, selonClub, controleAttendu, inaugurationPadel, nuitAgitee, anniversaireOuvert, obstacleMenage, visiteArenePossible, matineePossible, equipeU23, pretesU23, soireeSalon, voyageEurope, weekday, scrutinPossible, curieuxPresent, tropheeOuvert, valiseOuverte, clubEnFermeture, coupureADire, reformeADire, siffletOuvert, budgetAFaire, ancienCoachEnFace, ancienPresent, casierDemande, journalNonLu, crueAFaire, demandeSang, sangDuJour, demandeKop, venteRetroOuverte, colisAPreparer, obstacleJournee, tablePossible, terrainSec, demandeEnCours, etatDesLieux, joggingDuJour, LOCATIONS, veilleeDuJour, VEILLEES, brocanteDuJour, brocantePossible, marcheDuJour, soireeDuJour, vendeursLas, chantierDuSamedi, tonteAFaire, departTournoi, incidentParent, invitationPaques, jeudiDevoirs, lavagePossible, albumPossible, mercrediFilles, mercrediGants, seanceEveilPossible, catGamin, gaminEnSouci, nicolasPossible, samediPossible, trajetEnCours, candidatsCoach, lireDesaccord, lundiPossible, malaiseEnCours, stagiaireAccueil, stagiaireFin, aAccueillir, mercrediAVoir, rueAVisiter, seanceMentalePossible, parkingDuJour, patronAVoir, seanceDEte, ACQUIS, acquisNeufs, adieuDuJour, alHopital, brassardARemettre, conflitEnCours, conseilEnCours, hommageAuNumero, quiRevient, repasPossible, type IdFete, type Installation, type Partie,
} from '@president-fc/engine';
import { allerA, demanderOnglet } from '../nav.ts';
import { etatClub } from './etat.ts';
import type { Endroit } from './club.ts';

type Menu = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';
export interface ActiviteDuJour {
  id: string; ou: Endroit; icone: string; court: string; label: string; ton?: 'alerte' | 'or';
  onClick?: () => void;
  /** Facultatif : ne prend une place sur le stade que s'il y a moins de repères que ce nombre. */ appoint?: number;
}
export interface Gestes { go: (m: Menu) => void; decor: () => void; photo: () => void; seance: () => void; decisions: (ou: Endroit) => void }
interface Jour { match: boolean; entrainement: boolean; fete: { id: IdFete; stand: boolean } | null }

const joursEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

const LIEU_DECISION: Record<string, [Endroit, string]> = { match: ['tribune', 'public'], vestiaire: ['vestiaire', 'maillot'], lettre: ['bureau', 'lettre'], histoire: ['buvette', 'coeur'], presse: ['bureau', 'chant'], tele: ['bureau', 'chant'], recrue: ['jeunes', 'maillot'], entourage: ['buvette', 'coeur'] };
const LIEU_ALERTE: Record<string, [Endroit, string, string]> = {
  buvette: ['buvette', 'biere', 'Buvette'], benevoles: ['parking', 'public', 'Bénévoles'], stade: ['tribune', 'chantier', 'Licence'], supporters: ['tribune', 'public', 'Supporters'], staff: ['vestiaire', 'maillot', 'Entraîneur'],
  recrutement: ['jeunes', 'maillot', 'Recrutement'], caisse: ['bureau', 'billet', 'Caisse'], materiel: ['pelouse', 'ballon', 'Matériel'], commune: ['village', 'carte', 'Commune'], pro: ['bureau', 'lettre', 'Dossier pro'], responsables: ['bureau', 'public', 'Personnel'],
};
export const LIEU_INST: Record<Installation, Endroit> = { terrain: 'pelouse', eclairage: 'eclairage', vestiaires: 'vestiaire', tribune: 'tribune', buvette: 'buvette' };
export const ICONE_INST: Record<Installation, string> = { terrain: 'ballon', eclairage: 'lampe', vestiaires: 'maillot', tribune: 'public', buvette: 'biere' };


export function activitesDuJour(p: Partie, e: Jour, a: Gestes): ActiviteDuJour[] {
  const l: ActiviteDuJour[] = [], bulle = (icone: string, court: string) => ({ icone, court });
  const poser = (ou: Endroit, { contenu, label, ...r }: Omit<ActiviteDuJour, 'ou' | 'icone' | 'court' | 'label'> & { contenu: { icone: string; court: string }; label?: string }) => { l.push({ ...r, ...contenu, label: label ?? contenu.court, ou }); };
  const appoint = (n: number, ou: Endroit, r: Parameters<typeof poser>[1]) => poser(ou, { ...r, appoint: n });
  if (e.match) poser('pelouse', { id: 'match', ton: 'or', contenu: bulle('ballon', 'Jour de match') });
  if (deblaiPossible(p)) poser('pelouse', { id: 'deblai', ton: 'alerte', contenu: bulle(deblaiPossible(p)!.type === 'neige' ? 'alerte' : 'goutte', deblaiPossible(p)!.type === 'neige' ? 'La neige !' : 'L’eau !'), label: 'Le match de demain est remis : dégager le terrain pour le sauver', onClick: () => allerA({ quoi: 'deblai' }) });
  if (repriseDuJour(p)) poser('pelouse', { id: 'reprise', ton: 'alerte', contenu: bulle('sifflet', 'La fin'), label: 'La fin du match arrêté se joue ce soir : choisir comment', onClick: () => allerA({ quoi: 'reprise' }) });
  if (controlePossible(p)) poser('vestiaire', { id: 'dopage', ton: 'alerte', contenu: bulle('goutte', 'Le contrôle'), label: 'Un médecin contrôle trois de vos joueurs : rester avec eux', onClick: () => allerA({ quoi: 'dopage' }) });
  if (papaDuJour(p)) { const n = p.players[papaDuJour(p)!]!.lastName; poser('parking', { id: 'papa', ton: 'alerte', contenu: bulle('telephone', n), label: `${n} attend un bébé, peut-être aujourd’hui : aller le voir`, onClick: () => allerA({ quoi: 'papa' }) }); }
  if (tractationEnCours(p) && !e.match) { const x = tractationEnCours(p)!; poser('buvette', { id: 'tractation', ton: 'alerte', contenu: bulle('cafe', 'Il le veut'), label: `${x.qui} veut votre entraîneur : s’asseoir avec eux`, onClick: () => allerA({ quoi: 'tractation' }) }); }
  if (bebeEnVisite(p)) { const x = bebeEnVisite(p)!; poser('vestiaire', { id: 'bebe', ton: 'or', contenu: bulle('coeur', x.enfant), label: `${p.players[x.id]!.lastName} vient présenter ${x.enfant}`, onClick: () => allerA({ quoi: 'bebe' }) }); }
  if (jeunePropose(p) && !e.match) poser('terrasse', { id: 'jeune', contenu: bulle('lampe', 'Ce soir'), label: 'Le ramadan a commencé : des joueurs aimeraient en parler', onClick: () => allerA({ quoi: 'jeune' }) });
  if (annonceMaman(p) && !e.match) poser('vestiaire', { id: 'maman', ton: 'or', contenu: bulle('coeur', annonceMaman(p)!.nom.split(' ')[0]!), label: `${annonceMaman(p)!.nom}, de l’équipe dames, aimerait vous parler`, onClick: () => allerA({ quoi: 'maman' }) });
  if (retourMaman(p)) poser('pelouse', { id: 'retourmaman', ton: 'or', contenu: bulle('velo', retourMaman(p)!.nom.split(' ')[0]!), label: `${retourMaman(p)!.nom} recourt : l’accompagner à vélo`, onClick: () => allerA({ quoi: 'retourmaman' }) });
  if (parieurEnVue(p)) poser('vestiaire', { id: 'parieur', ton: 'alerte', contenu: bulle('billet', 'Un pari ?'), label: 'Un joueur parie sur des matchs : ouvrir l’œil au vestiaire', onClick: () => allerA({ quoi: 'parieur' }) });
  if (grevePossible(p)) poser('village', { id: 'piquet', ton: 'alerte', contenu: bulle('alerte', 'Le barrage'), label: 'Grève nationale : le car des visiteurs est bloqué au rond-point', onClick: () => allerA({ quoi: 'piquet' }) });
  if (policeEnCours(p)) poser('bureau', { id: 'police', ton: 'alerte', contenu: bulle('telephone', 'La police'), label: 'Il manque des policiers pour le prochain match : refaire le plan', onClick: () => allerA({ quoi: 'police' }) });
  if (carPossible(p)) poser('parking', { id: 'car', ton: 'or', contenu: bulle('volant', 'Le car'), label: 'Le car de l’équipe part dans dix minutes : monter avec eux', onClick: () => allerA({ quoi: 'car' }) });
  if (pariPropose(p)) poser('bureau', { id: 'pari', ton: 'or', contenu: bulle('telephone', 'Un pari ?'), label: `${presidentDe(p, pariPropose(p)!.adv)} veut parier sur le match`, onClick: () => allerA({ quoi: 'pari' }) });
  else if (pariAPayer(p) && !e.match) poser('terrasse', { id: 'pari', ton: 'or', contenu: bulle('photo', 'Le pari'), label: pariAPayer(p)!.etat === 'gagne' ? `${presidentDe(p, pariAPayer(p)!.adv)} vient payer son pari` : 'Un pari perdu : aller le payer', onClick: () => allerA({ quoi: 'pari' }) });
  if (chienDehors(p)) poser('jeux', { id: 'chien', ton: 'or', contenu: bulle('pied', p.mains!.chien!.nom), label: `${p.mains!.chien!.nom} est entré sur le terrain : l’attraper`, onClick: () => allerA({ quoi: 'chien' }) });
  if (chienPropose(p) && !e.match) poser('maison', { id: 'chien', ton: 'or', contenu: bulle('coeur', 'Un chien'), label: 'Un chien sans collier attend devant la buvette', onClick: () => allerA({ quoi: 'chien' }) });
  if (adieuDuJour(p)) { const n = p.players[adieuDuJour(p)!]!.lastName; poser('terrasse', { id: 'adieu', ton: 'or', contenu: bulle('coeur', n), label: `Le dernier match de ${n} : l’accompagner`, onClick: () => allerA({ quoi: 'adieu' }) }); }
  if (voyageEurope(p)) poser('parking', { id: 'escale', ton: 'or', contenu: bulle('drapeau', 'L’avion'), label: `L’avion part pour ${p.pyramid.clubs[voyageEurope(p)!.chez]?.short ?? 'l’Europe'} : embarquer`, onClick: () => allerA({ quoi: 'escale' }) });
  if (soireeSalon(p)) poser('terrasse', { id: 'salonvip', ton: 'or', contenu: bulle('cafe', 'Le salon'), label: 'Le salon est plein : passer de table en table', onClick: () => allerA({ quoi: 'salonvip' }) });
  if (p.arene?.etape === 'demenage' && !e.match) poser('tribune', { id: 'arene', ton: 'or', contenu: bulle('maison', 'Le dernier soir'), label: 'Le nouveau stade est prêt : charger le camion', onClick: () => allerA({ quoi: 'arene' }) });
  if (scrutinPossible(p) && !e.match) poser('panneaux', { id: 'siege', ton: 'or', contenu: bulle('lettre', scrutinPossible(p) === 'siege' ? 'Un siège' : 'Un texte'), label: scrutinPossible(p) === 'siege' ? 'La fédération vote : aller défendre votre place' : 'À la fédération : proposer un texte', onClick: () => allerA({ quoi: 'siege' }) });
  if (tropheeOuvert(p) && !e.match) poser('terrasse', { id: 'trophee', ton: 'or', contenu: bulle('coupe', 'Meilleur joueur'), label: 'La soirée du meilleur joueur : voter', onClick: () => allerA({ quoi: 'trophee' }) });
  if (valiseOuverte(p)) poser('vestiaire', { id: 'valise', ton: 'or', contenu: bulle('drapeau', 'La valise'), label: `${valiseOuverte(p)!.nom} part en sélection : sa valise est ouverte`, onClick: () => allerA({ quoi: 'valise' }) });
  if (curieuxPresent(p)) poser('parking', { id: 'curieux', ton: 'or', contenu: bulle('photo', 'Un voyageur'), label: `${curieuxPresent(p)!.nom} collectionne les stades : lui faire visiter`, onClick: () => allerA({ quoi: 'curieux' }) });
  if (siffletOuvert(p)) poser('pelouse', { id: 'sifflet', ton: 'or', contenu: bulle('sifflet', 'Sans arbitre'), label: 'Pas d’arbitres ce week-end : prendre le sifflet pour les gamins', onClick: () => allerA({ quoi: 'sifflet' }) });
  if (clubEnFermeture(p) && !e.match) poser('panneaux', { id: 'orphelins', ton: 'alerte', contenu: bulle('alerte', `${clubEnFermeture(p)!.nom} ferme`), label: `${clubEnFermeture(p)!.nom} ferme : aller voir ceux qui attendent`, onClick: () => allerA({ quoi: 'orphelins' }) });
  if ((reformeADire(p) || coupureADire(p)) && !e.match) poser('bureau', { id: 'divisions', ton: 'or', contenu: bulle('coupe', coupureADire(p) ? 'Le fil rouge' : 'Nouvelle série'), label: coupureADire(p) ? 'La série se coupe en deux : voir le tableau' : 'Les divisions sont refaites : voir le tableau', onClick: () => allerA({ quoi: 'divisions' }) });
  if (ancienCoachEnFace(p)) poser('bureau', { id: 'coachrival', ton: 'alerte', contenu: bulle('carnet', 'Il dessine'), label: `${ancienCoachEnFace(p)!.nom}, votre ancien entraîneur, prépare son plan : aller voir`, onClick: () => allerA({ quoi: 'coachrival' }) });
  if (ancienPresent(p)) poser('panneaux', { id: 'ancien', ton: 'or', contenu: bulle('coeur', ancienPresent(p)!.nom.split(' ')[0]!), label: `${ancienPresent(p)!.nom} est de passage : l’accueillir`, onClick: () => allerA({ quoi: 'ancien' }) });
  if (casierDemande(p) && !e.match) poser('vestiaire', { id: 'casier', contenu: bulle('maillot', 'Son casier'), label: `${casierDemande(p)!.nom} demande si son casier est pris`, onClick: () => allerA({ quoi: 'ancien' }) });
  if (alHopital(p) && !e.match) { const n = p.players[alHopital(p)!]!.lastName; poser('village', { id: 'hopital', ton: 'or', contenu: bulle('coeur', n), label: `${n} est à l’hôpital : aller le voir`, onClick: () => allerA({ quoi: 'hopital' }) }); }
  if (quiRevient(p) && !e.match) { const n = p.players[quiRevient(p)!]!.lastName; poser('jeunes', { id: 'retour', contenu: bulle('pied', n), label: `${n} revient de blessure : le voir à l’essai`, onClick: () => allerA({ quoi: 'retour' }) }); }
  if (parkingDuJour(p)) poser('parking', { id: 'parking', ton: 'or', contenu: bulle('volant', 'Les voitures'), label: 'Départ en déplacement : répartir les joueurs dans les voitures', onClick: () => allerA({ quoi: 'parking' }) });
  if (patronAVoir(p) && !e.match) { const k = patronAVoir(p)!, n = p.players[k.id]!.lastName; poser('village', { id: 'patron', ton: 'alerte', contenu: bulle('usine', n), label: `${n} travaille le jour du match : aller voir son patron`, onClick: () => allerA({ quoi: 'patron' }) }); }
  if (malaiseEnCours(p)) poser('tribune', { id: 'malaise', ton: 'alerte', contenu: bulle('coeur', 'Vite !'), label: 'Un malaise en tribune : y courir', onClick: () => allerA({ quoi: 'secours' }) });
  if (lireDesaccord(p) && !e.match) poser('bureau', { id: 'dispute', ton: 'alerte', contenu: bulle('chant', 'Ça discute'), label: 'Deux membres du staff ne sont pas d’accord : les écouter', onClick: () => allerA({ quoi: 'dispute' }) });
  if (soireeDuJour(p) && !e.match) poser('buvette', { id: 'tables', ton: 'or', contenu: bulle('biere', 'Ce soir'), label: `${soireeDuJour(p)!.nom} : passer de table en table`, onClick: () => allerA({ quoi: 'tables' }) });
  if (controleAttendu(p)) poser('buvette', { id: 'controleur', ton: 'alerte', contenu: bulle('loupe', 'Contrôle !'), label: 'Le contrôleur arrive à la buvette : courir derrière le bar', onClick: () => allerA({ quoi: 'controleur' }) });
  if (tablePossible(p) && !e.match) poser('buvette', { id: 'cercle', contenu: bulle('coupe', 'Le cercle'), label: 'Le cercle des entrepreneurs attend sa table', onClick: () => allerA({ quoi: 'cercle' }) });
  if (!enPro(p) && !obstacleJournee(p) && !e.match) poser('pelouse', { id: 'journeesponsors', ton: 'or', contenu: bulle('ballon', 'Les sponsors'), label: 'La journée des sponsors : garder le but', onClick: () => allerA({ quoi: 'journeesponsors' }) });
  if (venteRetroOuverte(p) && !e.match) poser('buvette', { id: 'venteretro', ton: 'or', contenu: bulle('maillot', 'La vente'), label: 'La vente des maillots d’époque', onClick: () => allerA({ quoi: 'venteretro' }) });
  if (colisAPreparer(p).length && !e.match) poser('bureau', { id: 'colis', contenu: bulle('carte', 'Colis'), label: `${colisAPreparer(p).length} colis de la boutique à préparer`, onClick: () => allerA({ quoi: 'web' }) });
  if (anniversaireOuvert(p) && !e.match) poser('buvette', { id: 'anniversaire', ton: 'or', contenu: bulle('coeur', 'Le gâteau'), label: 'C’est l’anniversaire du club : souffler les bougies', onClick: () => allerA({ quoi: 'anniversaire' }) });
  if (!obstacleMenage(p) && !e.match && p.date.slice(5) <= '04-05') poser('panneaux', { id: 'menage', contenu: bulle('eponge', 'Au propre'), label: 'Le grand nettoyage de printemps : y aller', onClick: () => allerA({ quoi: 'menage' }) });
  if (crueAFaire(p)) poser('village', { id: 'crue', ton: 'alerte', contenu: bulle('goutte', 'La rivière !'), label: 'La rivière est sortie : aider le village', onClick: () => allerA({ quoi: 'crue' }) });
  if (sangDuJour(p) && !e.match) poser('buvette', { id: 'sang', ton: 'or', contenu: bulle('goutte', 'La collecte'), label: 'La collecte de sang est ce soir : tenir la table des gaufres', onClick: () => allerA({ quoi: 'sang' }) });
  if (demandeSang(p) && !e.match) poser('bureau', { id: 'demandesang', contenu: bulle('lettre', 'Une salle ?'), label: 'On cherche une salle pour une collecte de sang', onClick: () => allerA({ quoi: 'sang' }) });
  if (demandeKop(p) && !e.match) poser('tribune', { id: 'kop', contenu: bulle('chant', 'Le kop'), label: 'Un meneur du kop veut vous parler', onClick: () => allerA({ quoi: 'kop' }) });
  if (nuitAgitee(p)) poser('bureau', { id: 'veille', ton: 'alerte', contenu: bulle('lampe', 'L’alarme !'), label: 'L’alarme sonne au club : regarder les caméras', onClick: () => allerA({ quoi: 'veille' }) });
  if (inaugurationPadel(p) && !e.match) poser('village', { id: 'padel', ton: 'or', contenu: bulle('ballon', 'Le padel'), label: 'Le terrain de padel ouvre : jouer contre l’échevin', onClick: () => allerA({ quoi: 'padel' }) });
  if (veilleeDuJour(p) && !e.match) { const j = veilleeDuJour(p)!.jeu; poser('buvette', { id: 'veillee', ton: 'or', contenu: bulle('carte', j === 'cartes' ? 'Les cartes' : j === 'quiz' ? 'Le quiz' : 'Le bingo'), label: `${VEILLEES[j].nom}, c’est ce soir : y aller`, onClick: () => allerA({ quoi: 'veillee' }) }); }
  if (joggingDuJour(p) && !e.match) poser('village', { id: 'jogging', ton: 'or', contenu: bulle('pied', 'Le jogging'), label: 'C’est le jour du jogging : prendre le départ', onClick: () => allerA({ quoi: 'jogging' }) });
  if (etatDesLieux(p)) poser('buvette', { id: 'lieux', ton: 'alerte', contenu: bulle('loupe', 'La salle'), label: 'La salle louée vous attend : faire l’état des lieux', onClick: () => allerA({ quoi: 'location' }) });
  if (demandeEnCours(p) && !e.match) poser('fete', { id: 'location', contenu: bulle('lettre', 'La salle'), label: `${LOCATIONS[demandeEnCours(p)!.quoi].nom} : on voudrait louer la salle`, onClick: () => allerA({ quoi: 'location' }) });
  if (brocanteDuJour(p) && !e.match) poser('parking', { id: 'brocante', ton: 'or', contenu: bulle('loupe', 'La brocante'), label: 'C’est le jour de la brocante : y faire un tour', onClick: () => allerA({ quoi: 'brocante' }) });
  if (marcheDuJour(p) && !e.match) poser('village', { id: 'gourmande', ton: 'or', contenu: bulle('pied', 'La marche'), label: 'C’est le jour de la marche gourmande : nouer son tablier', onClick: () => allerA({ quoi: 'gourmande' }) });
  if (vendeursLas(p).length && !e.match) poser('vestiaire', { id: 'cartons', ton: 'alerte', contenu: bulle('gaufre', 'Ras-le-bol'), label: 'Des joueurs en ont assez de vendre : aller les écouter', onClick: () => allerA({ quoi: 'cartons' }) });
  if (nicolasPossible(p) && !e.match) poser('buvette', { id: 'nicolas', ton: 'or', contenu: bulle('coeur', 'Saint-Nicolas'), label: 'La Saint-Nicolas au clubhouse : remplir la hotte', onClick: () => allerA({ quoi: 'nicolas' }) });
  if (trajetEnCours(p) && !e.match) poser('parking', { id: 'ramassage', ton: 'alerte', contenu: bulle('volant', `Les ${trajetEnCours(p)!.cat}`), label: 'Il manque des voitures pour le déplacement des petits', onClick: () => allerA({ quoi: 'ramassage' }) });
  if (incidentParent(p) && !e.match) poser(gaminEnSouci(p) ? 'panneaux' : 'jeux', { id: 'parents', ton: 'alerte', contenu: bulle('alerte', incidentParent(p)!.nom), label: `${incidentParent(p)!.nom} a crié au bord du terrain des petits : aller lui parler`, onClick: () => allerA({ quoi: 'parents' }) });
  if (samediPossible(p) && !e.match) poser('jeunes', { id: 'samedi', ton: 'or', contenu: bulle('ballon', 'Les petits'), label: 'Samedi matin : les petits jouent', onClick: () => allerA({ quoi: 'samedi' }) });
  if (gaminEnSouci(p) && !e.match) { const g = gaminEnSouci(p)!; poser('jeux', { id: 'gamin', contenu: bulle('coeur', g.prenom), label: `${g.prenom}, ${catGamin(p, g)}, voudrait vous dire un mot`, onClick: () => allerA({ quoi: 'gamin', id: g.id }) }); }
  if (aAccueillir(p) && !e.match) { const n = p.players[aAccueillir(p)!]!.lastName; poser('maison', { id: 'accueilloin', ton: 'or', contenu: bulle('coeur', n), label: `${n} arrive de loin : lui trouver un toit`, onClick: () => allerA({ quoi: 'accueilloin' }) }); }
  if (mercrediAVoir(p) && !e.match) { const n = p.players[mercrediAVoir(p)!]!.lastName; poser('jeux', { id: 'mercredi', contenu: bulle('ballon', n), label: `Mercredi : ${n} entraîne les enfants`, onClick: () => allerA({ quoi: 'mercredi' }) }); }
  if (seanceDEte(p) && !e.match) poser('jeunes', { id: 'cote', ton: 'or', contenu: bulle('pied', 'La côte'), label: 'Préparation d’été : regarder la séance dans les bois', onClick: () => allerA({ quoi: 'cote' }) });
  if (visiteAFaire(p)) poser('pelouse', { id: 'visite', ton: 'or', contenu: bulle('pied', 'La visite'), label: 'On vous attend pour faire le tour du club', onClick: () => allerA({ quoi: 'visite' }) });
  if (grandMatchDuJour(p)) poser('parking', { id: 'accueil', ton: 'or', contenu: bulle('public', 'L’accueil'), label: 'Grand match : préparer l’accueil du public', onClick: () => allerA({ quoi: 'accueil' }) });
  if (entreeDuJour(p)) poser('jeunes', { id: 'entree', ton: 'or', contenu: bulle('public', 'L’entrée'), label: 'Préparer l’entrée des joueurs', onClick: () => allerA({ quoi: 'entree' }) });
  if (presidentARecevoir(p)) poser('buvette', { id: 'president', contenu: bulle('cafe', 'Leur président'), label: 'Le président adverse est arrivé : le recevoir', onClick: () => allerA({ quoi: 'president' }) });
  if (equipeAuBar(p)) poser('buvette', { id: 'bar', ton: 'or', contenu: bulle('biere', 'Au bar'), label: 'L’équipe adverse est à la porte du bar', onClick: () => allerA({ quoi: 'bar' }) });
  if (arbitreASaluer(p)) poser('tribune', { id: 'arbitre', contenu: bulle('sifflet', 'L’arbitre'), label: 'L’arbitre est arrivé : passer le saluer', onClick: () => allerA({ quoi: 'arbitre' }) });
  if (jourDeMatch(p) && motsEnReserve(p) > 0) poser('vestiaire', { id: 'mots', ton: 'or', contenu: bulle('maillot', 'Leur parler'), label: 'Parler aux joueurs avant le match', onClick: () => allerA({ quoi: 'mots' }) });
  if (conseilEnCours(p) && !e.match) { const n = p.players[conseilEnCours(p)!.id]!.lastName; poser('vestiaire', { id: 'conseil', ton: 'alerte', contenu: bulle('carte', 'Le conseil'), label: `${n} attend devant la porte : tenir le conseil de discipline`, onClick: () => allerA({ quoi: 'conseil' }) }); }
  if (feuilleAControler(p) && !arbitreASaluer(p)) poser('tribune', { id: 'feuille', ton: 'or', contenu: bulle('lettre', 'Les feuilles'), label: 'Contrôler les feuilles de match', onClick: () => allerA({ quoi: 'arbitre' }) });
  if (huisClosATrancher(p)) poser('tribune', { id: 'huisclos', ton: 'alerte', contenu: bulle('alerte', 'Huis clos'), label: 'La commission ordonne un huis clos : répondre', onClick: () => allerA({ quoi: 'huisclos' }) });
  if (p.groupes?.suivre && !empechementBureau(p, p.groupes.suivre.id)) { const id = p.groupes.suivre.id; poser('bureau', { id: 'ami', ton: 'alerte', contenu: bulle('maillot', p.players[id]!.lastName), label: `${p.players[id]!.lastName} a perdu son ami et pense à partir : le recevoir`, onClick: () => allerA({ quoi: 'convoquer', id }) }); }
  if (soirPossible(p)) poser('bureau', { id: 'soir', ton: 'alerte', contenu: bulle('telephone', 'Dernier soir'), label: 'Le mercato ferme à minuit : s’installer au bureau', onClick: () => allerA({ quoi: 'soir' }) });
  if (offresListe(p).length) { const o = offresListe(p)[0]!; poser('bureau', { id: 'vente', ton: 'or', contenu: bulle('maillot', p.players[o.playerId]!.lastName), label: `${p.pyramid.clubs[o.clubId]!.short} veut acheter ${p.players[o.playerId]!.lastName}`, onClick: () => { demanderOnglet('recrutement'); a.go('effectif'); } }); }
  if (bilanAVoirRecrues(p) && !e.match) poser('pelouse', { id: 'recrues', contenu: bulle('maillot', 'Vos recrues'), label: 'Le bilan de vos recrues de la saison', onClick: () => allerA({ quoi: 'recrues' }) });
  if (p.date.slice(5) >= '05-10' && optionsOuvertes(p).length) poser('vestiaire', { id: 'option', contenu: bulle('maillot', p.players[optionsOuvertes(p)[0]!]!.lastName), label: `Garder ${p.players[optionsOuvertes(p)[0]!]!.lastName} : son prêt finit en juin`, onClick: () => { demanderOnglet('recrutement'); a.go('effectif'); } });
  if (stadeAChoisir(p)) poser('pelouse', { id: 'stadecoupe', ton: 'or', contenu: bulle('billet', 'Grand match'), label: 'Un club professionnel tiré en coupe : choisir le stade', onClick: () => allerA({ quoi: 'stadecoupe' }) });
  if (fanzonePossible(p)) poser('parking', { id: 'fanzone', ton: 'or', contenu: bulle('chant', 'Fan-zone'), label: 'Grand match cette semaine : préparer la place', onClick: () => allerA({ quoi: 'fanzone' }) });
  if (fideleASaluer(p) || (!e.match && abordsAProposer(p))) poser('parking', { id: 'devant', ...(fideleASaluer(p) ? { ton: 'or' as const } : {}), contenu: bulle('fauteuil', vieuxFidele(p).prenom), label: fideleASaluer(p) ? `${vieuxFidele(p).nom} revient au stade` : `${vieuxFidele(p).nom} est arrêté devant les marches`, onClick: () => allerA({ quoi: 'devant' }) });
  if (repasPossible(p) && !e.match) poser('buvette', { id: 'repas', contenu: bulle('frites', 'Le souper'), label: 'Vendredi soir : manger avec l’équipe', onClick: () => allerA({ quoi: 'repas' }) });
  if (conflitEnCours(p) && !e.match) { const n = conflitEnCours(p)!.num; poser('vestiaire', { id: 'numero', ton: 'or', contenu: bulle('maillot', `Le ${n}`), label: `Deux joueurs veulent le numéro ${n}`, onClick: () => allerA({ quoi: 'cabine', onglet: 'numeros' }) }); }
  if (hommageAuNumero(p) && !e.match) poser('vestiaire', { id: 'hommage', ton: 'or', contenu: bulle('maillot', `Le ${hommageAuNumero(p)!.num}`), label: `${hommageAuNumero(p)!.nom} est parti : que faire de son numéro ?`, onClick: () => allerA({ quoi: 'cabine', onglet: 'numeros' }) });
  if (brassardARemettre(p) && !e.match) poser('vestiaire', { id: 'brassard', contenu: bulle('maillot', 'Le brassard'), label: 'Choisir le capitaine de la saison', onClick: () => allerA({ quoi: 'cabine', onglet: 'capitaine' }) });
  if (tuyauEnCours(p) && !e.match) poser('buvette', { id: 'tuyau', ton: 'or', contenu: bulle('cafe', 'Un tuyau'), label: `${assurerInformateurs(p).gens[tuyauEnCours(p)!.de].nom} a entendu parler d’un joueur`, onClick: () => allerA({ quoi: 'tuyau' }) });
  if (gobeletsManquent(p) || (!e.match && gobeletsAProposer(p))) poser('buvette', { id: 'gobelets', contenu: bulle('biere', 'Les gobelets'), label: p.gobelets ? 'Il manque des gobelets au bar' : 'Des gobelets que l’on rend au bar', onClick: () => allerA({ quoi: 'gobelets' }) });
  if (radioAEcouter(p) || (!e.match && radioAProposer(p))) poser('terrasse', { id: 'radio', ton: 'or', contenu: bulle('chant', 'La webradio'), label: p.radio ? 'La webradio du club attend une réponse' : 'Quelqu’un veut commenter les matchs en ligne', onClick: () => allerA({ quoi: 'radio' }) });
  if (candidatsCoach(p).length && !e.match) poser('bureau', { id: 'candidats', ton: 'or', contenu: bulle('sifflet', 'Candidats'), label: 'Des entraîneurs attendent leur entretien', onClick: () => allerA({ quoi: 'candidats' }) });
  if ((stagiaireFin(p) || stagiaireAccueil(p)) && !e.match) { const s = (stagiaireFin(p) ?? stagiaireAccueil(p))!; poser('maison', { id: 'stage', contenu: bulle('maillot', s.nom.split(' ')[0]!), label: `${s.nom}, stagiaire : ${s.fin ? 'dernier jour' : 'premier jour'}`, onClick: () => allerA({ quoi: 'stage' }) }); }
  if (lundiPossible(p) && !e.match) poser('buvette', { id: 'lundi', contenu: bulle('cafe', 'Le lundi'), label: 'La réunion du lundi : s’asseoir avec le staff', onClick: () => allerA({ quoi: 'lundi' }) });
  const decisions = decisionsOuvertes(p), parLieu = new Map<Endroit, { n: number; icone: string; titre: string }>();
  for (const d of decisions) { const [ou, icone] = LIEU_DECISION[d.source] ?? ['bureau', 'lettre']; const x = parLieu.get(ou); if (x) x.n++; else parLieu.set(ou, { n: 1, icone, titre: d.categorie }); }
  for (const [ou, x] of parLieu) poser(ou, { id: `d-${ou}`, ton: 'alerte', label: `${x.n > 1 ? `${x.n} décisions` : x.titre} : y aller`, contenu: bulle(x.icone, x.n > 1 ? `${x.n} décisions` : x.titre), onClick: () => a.decisions(ou) });
  const v = assurerVie(p);
  if (v.offre) poser('panneaux', { id: 'offre', ton: 'or', label: `Offre de ${v.offre.nom} : négocier`, contenu: bulle('billet', v.offre.nom), onClick: () => { demanderOnglet('partenaires'); a.go('club'); } });
  for (const al of alertes(p)) {
    const l = al.onglet ? LIEU_ALERTE[al.onglet] : undefined; if (!l || al.onglet === 'partenaires') continue;
    poser(l[0], { id: `a-${al.onglet}`, ...(al.grave ? { ton: 'alerte' as const } : {}), label: `${l[2]} : ${al.texte}`, contenu: bulle(l[1], al.onglet === 'buvette' ? selonClub(p, 'Buvette', 'Bars') : l[2]), onClick: () => { demanderOnglet(al.onglet); a.go(al.menu); } });
  }
  if (journalNonLu(p) && !e.match) poser('maison', { id: 'journal', contenu: bulle('lettre', 'Le journal'), label: 'Le journal du lundi est arrivé : le feuilleter', onClick: () => allerA({ quoi: 'journal' }) });
  if (chantierDuSamedi(p) && !e.match) poser(chantierDuSamedi(p)!.installation === 'tribune' ? 'tribune' : chantierDuSamedi(p)!.installation === 'buvette' ? 'buvette' : 'vestiaire', { id: 'chantier', ton: 'or', contenu: bulle('chantier', 'Le mur'), label: 'Samedi de chantier : donner un coup de main aux bénévoles', onClick: () => allerA({ quoi: 'chantier' }) });
  for (const pr of projetsEnCours(p)) poser(LIEU_INST[pr.installation], { id: `c-${pr.installation}`, label: `${motsInstallation(p, pr.installation).nom} : voir le chantier`, contenu: bulle('chantier', pr.etape === 'dossier' ? 'Dossier' : `Fini dans ${joursEntre(p.date, pr.fin)} j`), onClick: () => { demanderOnglet('stade'); a.go('club'); } });
  if (photoAFaire(p)) poser('pelouse', { id: 'photo', ton: 'or', contenu: bulle('photo', 'Photo d’équipe'), label: 'Le photographe est là : placer tout le monde', onClick: a.photo });
  if (detectionPossible(p) && !e.match) poser('pelouse', { id: 'detection', contenu: bulle('sifflet', 'Détection'), label: 'Organiser une journée de détection : trente inconnus sur le terrain', onClick: () => allerA({ quoi: 'detection' }) });
  const neufs = e.match ? [] : acquisNeufs(p);
  if (neufs.length) { const x = neufs[neufs.length - 1]!, c = x.id === 'cellule'; poser(c ? 'bureau' : 'maison', { id: 'neuf', ton: 'or', contenu: bulle(c ? 'loupe' : 'maison', c ? 'La cellule' : 'Nouveau au club'), label: `${ACQUIS[x.id].nom} : aller voir`, onClick: () => allerA(c ? { quoi: 'cellule' } : { quoi: 'acquis', id: x.id }) }); }
  if (kickerPossible(p) && [3, 4].includes(weekday(p.date))) appoint(5, 'terrasse', { id: 'kicker', contenu: bulle('coupe', 'Le kicker'), label: 'Un tournoi de kicker : défier le bar et les joueurs', onClick: () => allerA({ quoi: 'kicker' }) });
  if (pompePossible(p)) appoint(6, 'buvette', { id: 'pompe', contenu: bulle('biere', 'La pompe'), label: 'Vendredi soir : passer derrière la pompe', onClick: () => allerA({ quoi: 'pompe' }) });
  if (rondePossible(p) && [1, 4].includes(weekday(p.date))) appoint(5, 'eclairage', { id: 'ronde', contenu: bulle('lampe', 'La ronde'), label: 'Faire le tour du club avant de fermer', onClick: () => allerA({ quoi: 'ronde' }) });
  if (terrainSec(p) && !e.match) appoint(6, 'pelouse', { id: 'arrosage', contenu: bulle('goutte', 'Il fait sec'), label: 'Le terrain jaunit : sortir le tuyau', onClick: () => allerA({ quoi: 'arrosage' }) });
  if (tonteAFaire(p)) appoint(6, 'pelouse', { id: 'tonte', contenu: bulle('volant', 'La tonte'), label: 'Match à domicile bientôt : tondre et tracer les lignes', onClick: () => allerA({ quoi: 'tonte' }) });
  const libre = !e.match;
  if (departTournoi(p) && !e.match) poser('parking', { id: 'tournoi', ton: 'or', contenu: bulle('coupe', 'Pâques'), label: 'Le car est là : partir en tournoi avec les petits', onClick: () => allerA({ quoi: 'tournoi' }) });
  if (libre && invitationPaques(p)) appoint(5, 'parking', { id: 'voyage', contenu: bulle('lettre', 'Pâques'), label: 'Une invitation pour un tournoi de jeunes à Pâques', onClick: () => allerA({ quoi: 'voyage' }) });
  if (libre && lavagePossible(p)) appoint(5, 'parking', { id: 'lavage', contenu: bulle('volant', 'Lavage'), label: 'Laver des voitures pour payer le voyage des petits', onClick: () => allerA({ quoi: 'lavage' }) });
  if (libre && brocantePossible(p)) appoint(5, 'parking', { id: 'brocante-plan', contenu: bulle('loupe', 'Brocante'), label: 'Une brocante en juin sur le parking : tracer les emplacements', onClick: () => allerA({ quoi: 'brocante' }) });
  if (libre && jeudiDevoirs(p)) appoint(5, 'buvette', { id: 'devoirs', contenu: bulle('lettre', 'Les devoirs'), label: 'Jeudi, 16 h : l’école des devoirs', onClick: () => allerA({ quoi: 'devoirs' }) });
  if (libre && (albumPossible(p) || !!p.ecoles?.album?.pochettes)) appoint(5, 'buvette', { id: 'album', contenu: bulle('photo', 'L’album'), label: albumPossible(p) ? 'Un album d’autocollants du club : le préparer' : 'Une pochette d’autocollants vous attend', onClick: () => allerA({ quoi: 'album' }) });
  if (libre && seanceEveilPossible(p)) appoint(5, 'jeux', { id: 'eveil', contenu: bulle('coeur', 'L’éveil'), label: 'Samedi, 9 h : les tout-petits de l’éveil', onClick: () => allerA({ quoi: 'eveil' }) });
  if (libre && mercrediFilles(p)) appoint(5, 'jeunes', { id: 'filles', contenu: bulle('ballon', 'Les filles'), label: 'Le mercredi des filles : un défi vous attend', onClick: () => allerA({ quoi: 'filles' }) });
  if (libre && mercrediGants(p)) appoint(5, 'jeux', { id: 'gants', contenu: bulle('sifflet', 'Les gardiens'), label: 'L’école des gardiens : aller tirer quelques ballons', onClick: () => allerA({ quoi: 'gants' }) });
  if (rueAVisiter(p) && !e.match) appoint(5, 'village', { id: 'rue', contenu: bulle('maison', 'Leur rue'), label: 'La rue où ont grandi vos joueurs : passer saluer les familles', onClick: () => allerA({ quoi: 'rue' }) });
  if (seanceMentalePossible(p) && !e.match) appoint(5, 'bureau', { id: 'mental', contenu: bulle('coeur', 'Au calme'), label: 'Le préparateur mental attend un joueur', onClick: () => allerA({ quoi: 'mental' }) });
  if (e.entrainement) poser('jeunes', { id: 'seance', contenu: bulle('ballon', 'Entraînement'), label: 'Entraînement ce soir : y assister', onClick: a.seance });
  if (e.fete && !e.fete.stand) poser('fete', { id: 'fete', ton: 'or', contenu: bulle('chant', NOMS_FETES[e.fete.id]), label: `${NOMS_FETES[e.fete.id]} : tenir un stand`, onClick: () => { a.decor(); } });
  if (weekday(p.date) === 5 && !e.match && equipeU23(p) && !pretesU23(p).length) appoint(4, 'parking', { id: 'u23', contenu: bulle('volant', 'Les U23'), label: 'Le bus des U23 part : y faire monter vos remplaçants', onClick: () => allerA({ quoi: 'u23' }) });
  if (matineePossible(p) && [2, 3].includes(weekday(p.date)) && !e.match) appoint(4, 'jeunes', { id: 'centre', contenu: bulle('sifflet', 'Le centre'), label: 'Séance au centre d’entraînement : y passer la matinée', onClick: () => allerA({ quoi: 'centre' }) });
  if (visiteArenePossible(p) && !e.match) appoint(4, 'tribune', { id: 'arene', contenu: bulle('chantier', 'Le chantier'), label: 'Le nouveau stade sort de terre : enfiler un casque', onClick: () => allerA({ quoi: 'arene' }) });
  // Le budget attend trois mois : il laisse la place à tout le reste.
  if (budgetAFaire(p) && !e.match) appoint(5, 'bureau', { id: 'budget', contenu: bulle('carnet', 'Dix jetons'), label: 'Répartir le budget de la saison dans les quatre bocaux', onClick: () => allerA({ quoi: 'budget' }) });  return l;
  if (invitationGroupe(p) || messagesGroupe(p).length) appoint(3, 'vestiaire', { id: 'groupe', contenu: bulle('telephone', 'Le groupe'), label: invitationGroupe(p) ? 'Le capitaine vous invite dans le groupe des joueurs' : 'Des photos dans le groupe des joueurs', onClick: () => allerA({ quoi: 'groupe' }) });
}

/** La journée telle que le président la connaît : la première saison, les petites choses arrivent peu à peu. */
export function journee(p: Partie, a: Gestes): { liste: ActiviteDuJour[]; neuves: Set<string>; match: boolean } {
  const e = etatClub(p), { visibles, neuves } = decouvrir(p, activitesDuJour(p, e, a));
  return { liste: visibles, neuves, match: e.match };
}

/** Ce qui tient sur le stade : une chose par endroit, les plus pressantes d'abord. */
export function surLeStade(l: ActiviteDuJour[], max: number): ActiviteDuJour[] {
  const pris = new Set<Endroit>(), r: ActiviteDuJour[] = [];
  for (const x of l) { if (pris.has(x.ou) || r.length >= Math.min(max, x.appoint ?? max)) continue; pris.add(x.ou); r.push(x); }
  return r;
}
