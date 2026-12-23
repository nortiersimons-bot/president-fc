/** Les écrans construits autour du monde en relief : tête de l'accueil, bâtir, vestiaire, région. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  bilanAVoirRecrues, offresListe, optionsOuvertes, soirPossible, detectionPossible, tuyauEnCours, assurerInformateurs, empechementBureau, liensDe, liensDuGroupe, reconcilier, huisClosATrancher, radioAEcouter, radioAProposer, fanzonePossible, gobeletsAProposer, abordsAProposer, fideleASaluer, vieuxFidele, gobeletsManquent, stadeAChoisir,
  equipeAuBar, feuilleAControler, presidentARecevoir, entreeDuJour, arbitreASaluer, grandMatchDuJour, jourDeMatch, motsEnReserve, abandonnerProjet, addDays, alertes, assurerSupporters, assurerTerrain, assurerVestiaire, assurerVie, choisirCapitaine, decisionsOuvertes, devis, enPro, ficheEvenement, humeur, INSTALLATIONS, lancerProjet, LEVEL_LABELS, NOMS_FETES,
  monEffectif, motsInstallation, niveau, organiserCar, organiserEvenement, playerAbility, photoAFaire, portraitOf, visiteAFaire, projetsEnCours, remettreEnEtat, rencontrerSupporters, rivalite, selonClub, type Evenement, type Installation, type Partie, type Player, type Resultat,
  controleAttendu, inaugurationPadel, nuitAgitee, anniversaireOuvert, obstacleMenage, aspectVoisin, visiteArenePossible, matineePossible, equipeU23, pretesU23, soireeSalon, voyageEurope, weekday, scrutinPossible, curieuxPresent, ideePour, tropheeOuvert, valiseOuverte, visitePossible, clubEnFermeture, coupureADire, motTravaux, reformeADire, siffletOuvert, budgetAFaire, ancienCoachEnFace, ancienPresent, casierDemande, journalNonLu, crueAFaire, demandeSang, sangDuJour, demandeKop, venteRetroOuverte, colisAPreparer, obstacleJournee, tablePossible, terrainSec, demandeEnCours, etatDesLieux, joggingDuJour, LOCATIONS, veilleeDuJour, VEILLEES, brocanteDuJour, brocantePossible, marcheDuJour, soireeDuJour, vendeursLas, chantierDuSamedi, chantierPossible, PART_BENEVOLES, tonteAFaire, departTournoi, incidentParent, invitationPaques, jeudiDevoirs, lavagePossible, albumPossible, mercrediFilles, mercrediGants, seanceEveilPossible, catGamin, gaminEnSouci, nicolasPossible, samediPossible, trajetEnCours, candidatsCoach, lireDesaccord, lundiPossible, malaiseEnCours, stagiaireAccueil, stagiaireFin, aAccueillir, mercrediAVoir, rueAVisiter, seanceMentalePossible, parkingDuJour, patronAVoir, seanceDEte,
  ACQUIS, acquisNeufs, adieuDuJour, alHopital, brassardARemettre, conflitEnCours, conseilEnCours, decorVestiaire, hommageAuNumero, numerosDe, quiRevient, repasPossible,
} from '@president-fc/engine';
import { animationsReduites, lireFinesse } from '../reglages.ts';
import { allerA, demanderOnglet } from '../nav.ts';
import { dateCourte, joursEntre, POSTES } from '../ui.tsx';
import { euros, eurosCourts } from '../ClubVie.tsx';
import { Visage } from '../Visage.tsx';
import { FicheJoueurSheet } from '../Fiche.tsx';
import { DecorRelief } from './Amenager.tsx';
import type { Endroit, MondeClub } from './club.ts';
import { empreinte, etatClub, graineDe, type EtatClub } from './etat.ts';
import type { JoueurVestiaire, MondeRegion, MondeVestiaire } from './lieux.ts';
import { Icone, reliefPossible, Scene, useUsine, type Repere } from './Relief.tsx';

type Menu = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';
type Changer = (t?: string) => void;

const barre = (v: number) => <span className="barre"><i className={v < 35 ? 'b' : v < 60 ? 'm' : ''} style={{ width: `${Math.round(v)}%` }} /></span>;
const bulle = (icone: string, texte: ReactNode) => <><span className="r"><Icone n={icone} /></span>{texte}</>;

/** Le jour affiché dans le décor : quand la date change, le soleil fait le tour. */
let jourVu = '';
function reglerClub(p: Partie, e: EtatClub) {
  return (m: MondeClub) => {
    m.regler(e);
    const cle = `${p.seed}:${p.clubId}`, jour = `${cle}:${p.date}`;
    if (jourVu !== jour) { if (jourVu.startsWith(cle) && !animationsReduites()) m.passerJour(); jourVu = jour; }
    if (!m.match.actif) m.remplir(e.match ? Math.max(.1, e.remplissage) : 0);
  };
}

/* ---------- Accueil : le club vivant ---------- */
const LIEU_DECISION: Record<string, [Endroit, string]> = { match: ['tribune', 'public'], vestiaire: ['vestiaire', 'maillot'], lettre: ['bureau', 'lettre'], histoire: ['buvette', 'coeur'], presse: ['bureau', 'chant'], tele: ['bureau', 'chant'], recrue: ['jeunes', 'maillot'], entourage: ['buvette', 'coeur'] };
const LIEU_ALERTE: Record<string, [Endroit, string, string]> = {
  buvette: ['buvette', 'biere', 'Buvette'], benevoles: ['parking', 'public', 'Bénévoles'], stade: ['tribune', 'chantier', 'Licence'], supporters: ['tribune', 'public', 'Supporters'], staff: ['vestiaire', 'maillot', 'Entraîneur'],
  recrutement: ['jeunes', 'maillot', 'Recrutement'], caisse: ['bureau', 'billet', 'Caisse'], materiel: ['pelouse', 'ballon', 'Matériel'], commune: ['village', 'carte', 'Commune'], pro: ['bureau', 'lettre', 'Dossier pro'], responsables: ['bureau', 'public', 'Personnel'],
};
const LIEU_INST: Record<Installation, Endroit> = { terrain: 'pelouse', eclairage: 'eclairage', vestiaires: 'vestiaire', tribune: 'tribune', buvette: 'buvette' };
const ICONE_INST: Record<Installation, string> = { terrain: 'ballon', eclairage: 'lampe', vestiaires: 'maillot', tribune: 'public', buvette: 'biere' };

export function TeteAccueil({ p, go, repli, onBalade, onSeance, onPhoto }: { onPhoto: () => void; onBalade: () => void; onSeance: () => void; p: Partie; go: (m: Menu) => void; repli: ReactNode }) {
  const e = etatClub(p), v = assurerVie(p), s = assurerSupporters(p);
  const [lieu, setLieu] = useState<string>('club');
  const reperes: Repere<MondeClub>[] = [], pris = new Set<Endroit>();
  const poser = (ou: Endroit, r: Omit<Repere<MondeClub>, 'at'>) => { if (pris.has(ou) || reperes.length >= (e.match ? 7 : 6)) return; pris.add(ou); reperes.push({ ...r, at: (m) => m.at[ou] }); };
  const versDecisions = (ou: Endroit) => {
    setLieu(ou === 'vestiaire' ? 'vestiaires' : ou === 'buvette' || ou === 'tribune' ? ou : 'club');
    setTimeout(() => { document.querySelector('.v2-zone-decider .v2-situation')?.scrollIntoView({ behavior: animationsReduites() ? 'auto' : 'smooth', block: 'center' }); setTimeout(() => setLieu('club'), 900); }, animationsReduites() ? 0 : 750);
  };
  if (e.match) poser('pelouse', { id: 'match', ton: 'or', contenu: bulle('ballon', 'Jour de match') });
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
  if (offresListe(p).length) { const o = offresListe(p)[0]!; poser('bureau', { id: 'vente', ton: 'or', contenu: bulle('maillot', p.players[o.playerId]!.lastName), label: `${p.pyramid.clubs[o.clubId]!.short} veut acheter ${p.players[o.playerId]!.lastName}`, onClick: () => { demanderOnglet('recrutement'); go('effectif'); } }); }
  if (bilanAVoirRecrues(p) && !e.match) poser('pelouse', { id: 'recrues', contenu: bulle('maillot', 'Vos recrues'), label: 'Le bilan de vos recrues de la saison', onClick: () => allerA({ quoi: 'recrues' }) });
  if (p.date.slice(5) >= '05-10' && optionsOuvertes(p).length) poser('vestiaire', { id: 'option', contenu: bulle('maillot', p.players[optionsOuvertes(p)[0]!]!.lastName), label: `Garder ${p.players[optionsOuvertes(p)[0]!]!.lastName} : son prêt finit en juin`, onClick: () => { demanderOnglet('recrutement'); go('effectif'); } });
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
  for (const [ou, x] of parLieu) poser(ou, { id: `d-${ou}`, ton: 'alerte', label: `${x.n > 1 ? `${x.n} décisions` : x.titre} : y aller`, contenu: bulle(x.icone, x.n > 1 ? `${x.n} décisions` : x.titre), onClick: () => versDecisions(ou) });
  if (v.offre) poser('panneaux', { id: 'offre', ton: 'or', label: `Offre de ${v.offre.nom} : négocier`, contenu: bulle('billet', v.offre.nom), onClick: () => { demanderOnglet('partenaires'); go('club'); } });
  for (const a of alertes(p)) {
    const l = a.onglet ? LIEU_ALERTE[a.onglet] : undefined; if (!l || a.onglet === 'partenaires') continue;
    poser(l[0], { id: `a-${a.onglet}`, ...(a.grave ? { ton: 'alerte' as const } : {}), label: `${l[2]} : ${a.texte}`, contenu: bulle(l[1], a.onglet === 'buvette' ? selonClub(p, 'Buvette', 'Bars') : l[2]), onClick: () => { demanderOnglet(a.onglet); go(a.menu); } });
  }
  if (journalNonLu(p) && !e.match) poser('maison', { id: 'journal', contenu: bulle('lettre', 'Le journal'), label: 'Le journal du lundi est arrivé : le feuilleter', onClick: () => allerA({ quoi: 'journal' }) });
  if (chantierDuSamedi(p) && !e.match) poser(chantierDuSamedi(p)!.installation === 'tribune' ? 'tribune' : chantierDuSamedi(p)!.installation === 'buvette' ? 'buvette' : 'vestiaire', { id: 'chantier', ton: 'or', contenu: bulle('chantier', 'Le mur'), label: 'Samedi de chantier : donner un coup de main aux bénévoles', onClick: () => allerA({ quoi: 'chantier' }) });
  for (const pr of projetsEnCours(p)) poser(LIEU_INST[pr.installation], { id: `c-${pr.installation}`, label: `${motsInstallation(p, pr.installation).nom} : voir le chantier`, contenu: bulle('chantier', pr.etape === 'dossier' ? 'Dossier' : `Fini dans ${joursEntre(p.date, pr.fin)} j`), onClick: () => { demanderOnglet('stade'); go('club'); } });
  if (photoAFaire(p)) poser('pelouse', { id: 'photo', ton: 'or', contenu: bulle('photo', 'Photo d’équipe'), label: 'Le photographe est là : placer tout le monde', onClick: onPhoto });
  if (detectionPossible(p) && !e.match) poser('pelouse', { id: 'detection', contenu: bulle('sifflet', 'Détection'), label: 'Organiser une journée de détection : trente inconnus sur le terrain', onClick: () => allerA({ quoi: 'detection' }) });
  const neufs = e.match ? [] : acquisNeufs(p);
  if (neufs.length) { const x = neufs[neufs.length - 1]!, c = x.id === 'cellule'; poser(c ? 'bureau' : 'maison', { id: 'neuf', ton: 'or', contenu: bulle(c ? 'loupe' : 'maison', c ? 'La cellule' : 'Nouveau au club'), label: `${ACQUIS[x.id].nom} : aller voir`, onClick: () => allerA(c ? { quoi: 'cellule' } : { quoi: 'acquis', id: x.id }) }); }
  if (terrainSec(p) && !e.match && reperes.length < 6) poser('pelouse', { id: 'arrosage', contenu: bulle('goutte', 'Il fait sec'), label: 'Le terrain jaunit : sortir le tuyau', onClick: () => allerA({ quoi: 'arrosage' }) });
  if (tonteAFaire(p) && reperes.length < 6) poser('pelouse', { id: 'tonte', contenu: bulle('volant', 'La tonte'), label: 'Match à domicile bientôt : tondre et tracer les lignes', onClick: () => allerA({ quoi: 'tonte' }) });
  const libre = !e.match && reperes.length < 5;
  if (departTournoi(p) && !e.match) poser('parking', { id: 'tournoi', ton: 'or', contenu: bulle('coupe', 'Pâques'), label: 'Le car est là : partir en tournoi avec les petits', onClick: () => allerA({ quoi: 'tournoi' }) });
  if (libre && invitationPaques(p)) poser('parking', { id: 'voyage', contenu: bulle('lettre', 'Pâques'), label: 'Une invitation pour un tournoi de jeunes à Pâques', onClick: () => allerA({ quoi: 'voyage' }) });
  if (libre && lavagePossible(p)) poser('parking', { id: 'lavage', contenu: bulle('volant', 'Lavage'), label: 'Laver des voitures pour payer le voyage des petits', onClick: () => allerA({ quoi: 'lavage' }) });
  if (libre && brocantePossible(p)) poser('parking', { id: 'brocante-plan', contenu: bulle('loupe', 'Brocante'), label: 'Une brocante en juin sur le parking : tracer les emplacements', onClick: () => allerA({ quoi: 'brocante' }) });
  if (libre && jeudiDevoirs(p)) poser('buvette', { id: 'devoirs', contenu: bulle('lettre', 'Les devoirs'), label: 'Jeudi, 16 h : l’école des devoirs', onClick: () => allerA({ quoi: 'devoirs' }) });
  if (libre && (albumPossible(p) || !!p.ecoles?.album?.pochettes)) poser('buvette', { id: 'album', contenu: bulle('photo', 'L’album'), label: albumPossible(p) ? 'Un album d’autocollants du club : le préparer' : 'Une pochette d’autocollants vous attend', onClick: () => allerA({ quoi: 'album' }) });
  if (libre && seanceEveilPossible(p)) poser('jeux', { id: 'eveil', contenu: bulle('coeur', 'L’éveil'), label: 'Samedi, 9 h : les tout-petits de l’éveil', onClick: () => allerA({ quoi: 'eveil' }) });
  if (libre && mercrediFilles(p)) poser('jeunes', { id: 'filles', contenu: bulle('ballon', 'Les filles'), label: 'Le mercredi des filles : un défi vous attend', onClick: () => allerA({ quoi: 'filles' }) });
  if (libre && mercrediGants(p)) poser('jeux', { id: 'gants', contenu: bulle('sifflet', 'Les gardiens'), label: 'L’école des gardiens : aller tirer quelques ballons', onClick: () => allerA({ quoi: 'gants' }) });
  if (rueAVisiter(p) && !e.match && reperes.length < 5) poser('village', { id: 'rue', contenu: bulle('maison', 'Leur rue'), label: 'La rue où ont grandi vos joueurs : passer saluer les familles', onClick: () => allerA({ quoi: 'rue' }) });
  if (seanceMentalePossible(p) && !e.match && reperes.length < 5) poser('bureau', { id: 'mental', contenu: bulle('coeur', 'Au calme'), label: 'Le préparateur mental attend un joueur', onClick: () => allerA({ quoi: 'mental' }) });
  if (e.entrainement) poser('jeunes', { id: 'seance', contenu: bulle('ballon', 'Entraînement'), label: 'Entraînement ce soir : y assister', onClick: onSeance });
  if (e.fete && !e.fete.stand) poser('fete', { id: 'fete', ton: 'or', contenu: bulle('chant', NOMS_FETES[e.fete.id]), label: `${NOMS_FETES[e.fete.id]} : tenir un stand`, onClick: () => { ouvrirDecor = true; demanderOnglet('stade'); go('club'); } });
  if (weekday(p.date) === 5 && !e.match && reperes.length < 4 && equipeU23(p) && !pretesU23(p).length) poser('parking', { id: 'u23', contenu: bulle('volant', 'Les U23'), label: 'Le bus des U23 part : y faire monter vos remplaçants', onClick: () => allerA({ quoi: 'u23' }) });
  if (matineePossible(p) && [2, 3].includes(weekday(p.date)) && !e.match && reperes.length < 4) poser('jeunes', { id: 'centre', contenu: bulle('sifflet', 'Le centre'), label: 'Séance au centre d’entraînement : y passer la matinée', onClick: () => allerA({ quoi: 'centre' }) });
  if (visiteArenePossible(p) && !e.match && reperes.length < 4) poser('tribune', { id: 'arene', contenu: bulle('chantier', 'Le chantier'), label: 'Le nouveau stade sort de terre : enfiler un casque', onClick: () => allerA({ quoi: 'arene' }) });
  // Le budget attend trois mois : il laisse la place à tout le reste.
  if (budgetAFaire(p) && !e.match && reperes.length < 5) poser('bureau', { id: 'budget', contenu: bulle('carnet', 'Dix jetons'), label: 'Répartir le budget de la saison dans les quatre bocaux', onClick: () => allerA({ quoi: 'budget' }) });
  return (
    <Scene<MondeClub>
      famille="club" cle={empreinte(e)} creer={(u) => u.creerClub(e)} regler={reglerClub(p, e)} vue={(m) => m.vues[lieu] ?? m.vues.club!} cleVue={lieu}
      reperes={reperes} label="Votre club vu du ciel" className="relief-tete" repli={repli}
    >
      <div className="relief-hud">
        <button onClick={() => { demanderOnglet('caisse'); go('club'); }}><small>Caisse</small><strong>{p.bacASable ? '∞' : eurosCourts(v.caisse)}</strong></button>
        <button onClick={() => { demanderOnglet('comite'); go('club'); }}><small>Comité</small><strong>{Math.round(v.comite.confiance)} %</strong>{barre(v.comite.confiance)}</button>
        <button onClick={() => { demanderOnglet('supporters'); go('club'); }}><small>Supporters</small><strong>{Math.round(s.humeur)} %</strong>{barre(s.humeur)}</button>
      </div>
      <div className="relief-lieux">
        <button className="or" onClick={onBalade}><Icone n="pied" />À pied</button>
        <button onClick={() => { demanderOnglet('stade'); go('club'); }}><Icone n="chantier" />Bâtir</button>
        <button onClick={() => { demanderOnglet('vestiaire'); go('effectif'); }}><Icone n="maillot" />Vestiaire</button>
        <button onClick={() => { demanderOnglet('carte'); go('club'); }}><Icone n="carte" />Région</button>
        <button onClick={() => allerA({ quoi: 'maison' })}><Icone n="maison" />Maison</button>
      </div>
    </Scene>
  );
}

/* ---------- Bâtir ---------- */
/** Venu de la fête du village : on arrive directement sur le décor. */
let ouvrirDecor = false;
export function BatirRelief({ p, onChange, repli }: { p: Partie; onChange: Changer; repli: ReactNode }) {
  const [sel, setSel] = useState<Installation | null>(null), [fini, setFini] = useState(false), [decor, setDecor] = useState(() => ouvrirDecor);
  useEffect(() => { ouvrirDecor = false; }, []);
  const e = etatClub(p), d = sel ? devis(p, sel) : null, projet = sel ? projetsEnCours(p).find((x) => x.installation === sel) : undefined;
  let vu = e;
  if (fini && sel && (d || projet)) {
    const vise = projet?.niveauVise ?? d!.niveauVise;
    vu = { ...e, inst: { ...e.inst, [sel]: { niveau: vise, etat: 100 } }, chantiers: e.chantiers.filter((x) => x.ou !== sel), ...(sel === 'tribune' ? { assises: Math.max(e.assises, vise === 2 ? 500 : 150) + (e.assises ? 100 : 0) } : {}) };
  }
  const agir = (r: Resultat) => onChange(r.texte);
  const f = sel ? motsInstallation(p, sel) : null, ouvrir = (i: Installation | null) => { setSel(i); setFini(false); };
  const bascule = (
    <div className="relief-bascule" role="group" aria-label="Que voulez-vous changer ?">
      <button aria-pressed={!decor} onClick={() => setDecor(false)}>Installations</button>
      <button aria-pressed={decor} onClick={() => { ouvrir(null); setDecor(true); }}>Décor</button>
    </div>
  );
  if (decor) return <DecorRelief key="decor" p={p} onChange={onChange} repli={repli} bascule={bascule} regler={(x) => reglerClub(p, x)} />;
  return (
    <Scene<MondeClub>
      famille={vu === e ? 'club' : 'apercu'} cle={empreinte(vu)} creer={(u) => u.creerClub(vu)} regler={vu === e ? reglerClub(p, e) : (m) => m.regler(vu)}
      vue={(m) => (sel ? m.vues[sel === 'terrain' ? 'pelouse' : sel]! : m.vues.batir!)} cleVue={sel ?? 'batir'} label="Le stade et ses bâtiments" className="relief-cadre" repli={repli}
      marge={() => (sel && innerWidth < 900 ? [0, 190] : sel ? [260, 0] : [0, 0])}
      reperes={INSTALLATIONS.map((i) => {
        const pr = projetsEnCours(p).find((x) => x.installation === i), etat = p.stade!.installations[i].etat;
        return { id: i, on: sel === i, ...(pr ? { ton: 'or' as const } : etat < 40 ? { ton: 'alerte' as const } : {}), at: (m: MondeClub) => m.at[LIEU_INST[i]], label: `${motsInstallation(p, i).nom} : choisir`, contenu: bulle(pr ? 'chantier' : ICONE_INST[i], pr ? (pr.etape === 'dossier' ? 'Dossier' : `${joursEntre(p.date, pr.fin)} j`) : `${Math.round(etat)} %`), onClick: () => ouvrir(sel === i ? null : i) };
      })}
    >
      {bascule}
      {sel && f && (
        <div className="relief-panneau" role="group" aria-label={f.nom}>
          <div className="tete"><div><h3>{fini ? f.niveaux[projet?.niveauVise ?? d!.niveauVise] : f.niveaux[p.stade!.installations[sel].niveau]}</h3><p>{projet ? (projet.etape === 'dossier' ? `Dossier à l’examen, réponse vers le ${dateCourte(projet.fin)}` : `Travaux jusqu’au ${dateCourte(projet.fin)}`) : f.effet}</p></div><button className="x" aria-label="Fermer" onClick={() => ouvrir(null)}>✕</button></div>
          {d && !projet && ideePour(p, sel) && <p className="mots-note">Comme à {ideePour(p, sel)!.de} : {ideePour(p, sel)!.quoi === 'prix' ? 'fournisseur moins cher de 12 %.' : 'chantier un tiers plus court.'}</p>}
          {d && !projet && <div className="faits"><div>Coût<strong>{euros(d.cout)}</strong></div><div>Aides<strong>{euros(d.subside + d.partCommune)}</strong></div><div>Pour le club<strong>{euros(d.partClub)}</strong></div></div>}
          <div className="boutons">
            {(d || projet) && <button aria-pressed={fini} onClick={() => setFini(!fini)}>{fini ? 'Revenir à aujourd’hui' : 'Voir une fois fini'}</button>}
            {projet?.etape === 'dossier' && <button onClick={() => { setFini(false); agir(abandonnerProjet(p, sel)); }}>Retirer le dossier</button>}
            {sel === 'terrain' && tonteAFaire(p) && <button className="go" onClick={() => allerA({ quoi: 'tonte' })}>Tondre et tracer</button>}
            {projet && chantierDuSamedi(p) === projet && <button className="go" onClick={() => allerA({ quoi: 'chantier' })}>Poser des briques</button>}
            {!projet && !fini && <button onClick={() => agir(remettreEnEtat(p, sel))}>Remettre en état</button>}
            {d && !projet && <button className="go" onClick={() => { setFini(false); agir(lancerProjet(p, sel)); }}>Lancer le dossier</button>}
            {d && !projet && !fini && chantierPossible(p, sel) && <button onClick={() => agir(lancerProjet(p, sel, true))}>Avec les bénévoles · {euros(Math.round(d.partClub * PART_BENEVOLES))}, deux fois plus long</button>}
          </div>
        </div>
      )}
    </Scene>
  );
}

/* ---------- Vestiaire ---------- */
export const COULEUR_MORAL = (m: number) => (m >= 65 ? '#7fd67a' : m >= 45 ? '#ffc72c' : '#ff6a55');
type Assis = JoueurVestiaire & { j: Player };
const pas = (m: number) => (m < 45 ? 0 : m > 75 ? 2 : 1);
export const CLE_VESTIAIRE = (p: Partie, l: Assis[]) => { const i = p.stade?.installations.vestiaires ?? { niveau: 0, etat: 60 }; return JSON.stringify([p.seed, p.clubId, p.pyramid.clubs[p.clubId]!.colors, i.niveau, Math.round(i.etat / 20), l.map((x) => [x.id, pas(x.moral), x.blesse]), decorVestiaire(p), p.cabine?.retires]); };
/** Le même vestiaire partout : à la causerie, dans l'effectif et quand on l'aménage. */
export const vestiaireDe = (p: Partie, l: Assis[]) => (u: typeof import('./usine.ts')): MondeVestiaire => { const i = p.stade?.installations.vestiaires ?? { niveau: 0, etat: 60 }, c = p.pyramid.clubs[p.clubId]!.colors; return u.creerVestiaire(l, [c[0], c[1]], i.niveau, i.etat, { ...decorVestiaire(p), retires: p.cabine?.retires ?? [] }); };
export function joueursAssis(p: Partie): Assis[] {
  const onze = p.mode === 'total' ? assurerTerrain(p).titulaires : (p.matchs.at(-1)?.result.lineups[p.matchs.at(-1)!.homeId === p.clubId ? 'home' : 'away'].starters.map((x) => x.playerId) ?? []);
  const eff = monEffectif(p), rang = new Map(onze.flatMap((id, i) => (id ? [[id, i] as const] : [])));
  const nums = numerosDe(p);
  return eff.sort((a, b) => (rang.get(a.id) ?? 99) - (rang.get(b.id) ?? 99) || playerAbility(b) - playerAbility(a)).slice(0, 18).map((j) => {
    const t = portraitOf(`${p.seed}:${j.id}`, { kind: 'player' });
    return { id: j.id, nom: j.lastName, num: nums[j.id] ?? 99, moral: j.morale, peau: t.skin, cheveux: t.hairColor, blesse: j.injuryDays > 0, j };
  });
}
export function VestiaireRelief({ p, onChange, repli }: { p: Partie; onChange: Changer; repli: ReactNode }) {
  const [sel, setSel] = useState(-1), [fiche, setFiche] = useState<string | null>(null), [tous, setTous] = useState(false);
  const l = joueursAssis(p), v = assurerVestiaire(p), choisi = l[sel];
  const dispute = v.situation && v.situation.joueurs.length > 1 ? v.situation.joueurs.map((id) => l.findIndex((x) => x.id === id)) : [];
  const rang = new Map(l.map((x, i) => [x.id, i] as const)), eux = choisi ? liensDe(p, choisi.id) : null, nom = (id: string) => p.players[id]!.lastName, plusDe = (x: string[]) => x.slice(0, 3).map(nom).join(', ');
  const traits: [number, number, 1 | -1][] = eux ? [...eux.amis.map((x) => [x, 1] as const), ...eux.tensions.map((x) => [x, -1] as const)].flatMap(([x, k]) => (rang.has(x) ? [[sel, rang.get(x)!, k] as [number, number, 1 | -1]] : []))
    : tous ? liensDuGroupe(p, l.map((x) => x.id)).slice(0, 18).map((x) => [rang.get(x.a)!, rang.get(x.b)!, x.v > 0 ? 1 : -1]) : dispute.length > 1 && dispute.every((i) => i >= 0) ? [[dispute[0]!, dispute[1]!, -1]] : [];
  const cle = CLE_VESTIAIRE(p, l);
  return (
    <>
      <Scene<MondeVestiaire>
        famille="vestiaire" cle={cle} creer={vestiaireDe(p, l)}
        regler={(m) => { m.numeroter(l.map((x) => x.num)); m.choisir(sel); m.lier(traits); }}
        vue={(m) => (sel >= 0 ? m.vueDe(sel) : m.vues.equipe!)} cleVue={String(sel)} label="Le vestiaire" className="relief-cadre relief-vestiaire" repli={repli}
        marge={() => (sel >= 0 && innerWidth < 900 ? [0, 210] : sel >= 0 ? [260, 0] : [0, 0])}
        reperes={l.map((x, i) => ({ id: x.id, ton: 'moral' as const, on: sel === i, at: (m: MondeVestiaire) => (sel >= 0 && sel !== i ? null : m.at[i] ?? null), label: `${x.j.firstName} ${x.nom}, moral ${Math.round(x.moral)}`, contenu: <span style={{ '--c': COULEUR_MORAL(x.moral) } as React.CSSProperties}>{v.capitaine === x.id ? '★ ' : ''}{x.blesse ? '✚' : Math.round(x.moral)}</span>, onClick: () => setSel(sel === i ? -1 : i) }))}
      >
        <div className="relief-hud"><div><small>Ambiance du vestiaire</small><strong>{Math.round(v.ambiance)} %</strong>{barre(v.ambiance)}</div>{dispute.length > 1 && <div><small>Dispute</small><strong>À trancher sur l’accueil</strong></div>}{sel < 0 && <button className="sortir" aria-pressed={tous} onClick={() => setTous(!tous)}>{tous ? 'Cacher les liens' : 'Qui s’entend ?'}</button>}{sel < 0 && <button className="sortir" onClick={() => allerA({ quoi: 'cabine' })}>Numéros, brassard, murs</button>}</div>
        {choisi && (
          <div className="relief-panneau" role="group" aria-label={`${choisi.j.firstName} ${choisi.nom}`}>
            <div className="tete"><Visage p={p} id={choisi.id} nom={`${choisi.j.firstName} ${choisi.nom}`} genre="player" moral={choisi.moral} taille={58} /><div><h3>{choisi.j.firstName} {choisi.nom}</h3><p>N° {choisi.num} · {POSTES[choisi.j.position]} · {humeur(p, choisi.id)}{v.capitaine === choisi.id ? ' · capitaine' : ''}</p></div><button className="x" aria-label="Fermer" onClick={() => setSel(-1)}>✕</button></div>
            <div className="faits relief-hud-faits"><div>Moral<strong>{Math.round(choisi.moral)}</strong></div><div>Forme<strong>{choisi.j.form > 0 ? '+' : ''}{Math.round(choisi.j.form)}</strong></div><div>{choisi.blesse ? 'Blessé' : 'Fatigue'}<strong>{choisi.blesse ? `${choisi.j.injuryDays} j` : Math.round(choisi.j.fatigue)}</strong></div></div>
            {eux && (eux.amis.length > 0 || eux.tensions.length > 0) && <p className="vestiaire-liens">{eux.amis.length > 0 && <span className="ami">Proche de {plusDe(eux.amis)}</span>}{eux.tensions.length > 0 && <span className="froid">En froid avec {plusDe(eux.tensions)}</span>}</p>}
            <div className="boutons serre"><button onClick={() => setFiche(choisi.id)}>Fiche</button><button disabled={!!empechementBureau(p, choisi.id)} onClick={() => allerA({ quoi: 'convoquer', id: choisi.id })}>Au bureau</button><button onClick={() => allerA({ quoi: 'travail', id: choisi.id })}>Travail en plus</button>{eux?.tensions[0] && <button onClick={() => onChange(reconcilier(p, choisi.id, eux.tensions[0]!).texte)}>À table avec {nom(eux.tensions[0])}</button>}{v.capitaine !== choisi.id && <button className="go" onClick={() => { choisirCapitaine(p, choisi.id); onChange(`${choisi.nom} porte le brassard.`); }}>Donner le brassard</button>}</div>
          </div>
        )}
      </Scene>
      {fiche && <FicheJoueurSheet p={p} id={fiche} onClose={() => setFiche(null)} onChange={onChange} />}
    </>
  );
}

/* ---------- Région ---------- */
const ACTIONS_REGION: Evenement[] = ['portes', 'ecole', 'tournoi', 'fete'];
export function RegionRelief({ p, onChange, repli }: { p: Partie; onChange: Changer; repli: ReactNode }) {
  const u = useUsine(), s = assurerSupporters(p);
  const region = useMemo(() => u?.regionDe(p) ?? null, [u, p, p.date, p.clubId, s.noyau, s.humeur]);
  const [sel, setSel] = useState<string | null>(null), [monde, setMonde] = useState<MondeRegion | null>(null);
  if (!u || !region) return <>{repli}</>;
  const serie = new Set(p.pyramid.series[p.seriesId]?.clubIds ?? []);
  const nommes = region.clubs.filter((c) => c.moi || c.id === sel || serie.has(c.id) || rivalite(p, c.id) >= 50 || c.grand).slice(0, 16);
  const choisi = region.clubs.find((c) => c.id === sel && !c.moi), bilan = monde?.bilan();
  const niveauDe = (id: string) => Object.values(p.pyramid.series).find((x) => x.clubIds.includes(id))?.level ?? 9;
  const agir = (r: Resultat) => { onChange(r.texte); if (r.ok) monde?.onde(); };
  const v = assurerVie(p), libre = (ev: Evenement) => { const d = v.evenements?.[ev]; return !d || addDays(d, 45) <= p.date; }, mois = Number(p.date.slice(5, 7));
  return (
    <Scene<MondeRegion>
      famille="region" cle={JSON.stringify([p.seed, p.clubId, p.pyramid.year, niveau(p), region.clubs.map((c) => [c.id, c.aspect])])} creer={(x) => { const m = x.creerRegion(region.clubs, region.villages, graineDe(p.clubId)); setTimeout(() => setMonde(m)); return m; }}
      regler={(m) => { m.forces(region.clubs); if (m !== monde) setMonde(m); }} vue={(m) => m.vues.region!} cleVue="region" label="Votre région" className="relief-cadre relief-region" repli={repli}
      marge={() => (innerWidth < 900 ? [0, 150] : [300, 0])}
      reperes={nommes.map((c) => ({ id: c.id, ton: 'nom' as const, on: c.id === sel, at: (m: MondeRegion) => m.at(c.q, c.r), label: `${c.nom} : voir`, contenu: <span style={{ '--c': c.couleur } as React.CSSProperties}>{c.moi ? '★ ' : ''}{c.nom}</span>, ...(c.moi ? {} : { onClick: () => setSel(sel === c.id ? null : c.id) }) }))}
    >
      <div className="relief-panneau" role="group" aria-label={choisi ? choisi.nom : 'Votre influence'}>
        {choisi ? (
          <div className="tete"><div><h3>{choisi.nom}</h3><p>{LEVEL_LABELS[niveauDe(choisi.id)]} · à environ {Math.max(1, Math.round(Math.hypot(choisi.q + choisi.r / 2, choisi.r * .8665) * region.echelle))} km{serie.has(choisi.id) ? ' · dans votre série' : ''}{rivalite(p, choisi.id) >= 50 ? ' · derby' : ''}</p>{aspectVoisin(p, choisi.id).quoi && <p>{motTravaux(aspectVoisin(p, choisi.id).quoi!)}</p>}</div><button className="x" aria-label="Fermer" onClick={() => setSel(null)}>✕</button>{visitePossible(p, choisi.id) && <button className="v2-primary" style={{ flexBasis: '100%' }} onClick={() => allerA({ quoi: 'voisin', id: choisi.id })}>Aller voir leur stade</button>}</div>
        ) : (
          <>
            <div className="tete"><div><h3>{bilan?.villages.length ? `Votre club compte dans ${bilan.villages.length} village${bilan.villages.length > 1 ? 's' : ''}` : 'Votre zone d’influence'}</h3><p>{bilan?.villages.length ? `${bilan.villages.slice(0, 5).join(', ')}${bilan.villages.length > 5 ? '…' : ''}` : 'Plus les supporters sont contents, plus vos couleurs avancent.'}</p></div></div>
            <div className="boutons">
              <button onClick={() => agir(rencontrerSupporters(p))}>Voir les supporters</button>
              {s.clubSupporters && <button onClick={() => agir(organiserCar(p))}>{enPro(p) ? 'Aider les déplacements' : 'Car de supporters'}</button>}
              {ACTIONS_REGION.flatMap((ev) => { const f = ficheEvenement(p, ev); return f && libre(ev) && (!f.mois || f.mois.includes(mois)) ? [<button key={ev} onClick={() => agir(organiserEvenement(p, ev))}>{f.nom}</button>] : []; }).slice(0, 2)}
            </div>
          </>
        )}
      </div>
    </Scene>
  );
}

/* ---------- Réglages : la finesse que ce téléphone tient ---------- */
const FINESSES = ['Très fine', 'Fine', 'Moyenne', 'Simple, sans ombres', 'La plus légère'];
/** Le stade tourne quelques secondes, de la plus belle image à la plus légère ; on garde la première qui reste fluide. */
export function EssaiRelief({ p }: { p: Partie }) {
  const u = useUsine(), e = etatClub(p);
  const [etape, setEtape] = useState<'repos' | 'essai' | 'fini' | 'rate'>('repos'), [palier, setPalier] = useState(0), [images, setImages] = useState(0);
  const parti = useRef(false), su = lireFinesse();
  if (!reliefPossible()) return null;
  const lancer = () => {
    if (parti.current || !u) return;
    parti.current = true;
    setTimeout(() => { void u.essayer(setPalier).then((r) => { if (!r) { setEtape('rate'); return; } setPalier(r.palier); setImages(r.images); setEtape('fini'); }); }, 300);
  };
  return (
    <div className="v2-stack">
      {etape !== 'repos' && etape !== 'rate' && (
        <Scene<MondeClub>
          famille="club" cle={empreinte(e)} creer={(x) => x.creerClub(e)} regler={(m) => { m.regler(e); m.remplir(.8); }} vue={(m) => m.vues.club!} cleVue="essai" vif
          suivre={() => (rig, dt) => { rig.az += dt * .35; lancer(); }} label="Essai de l’image" className="relief-essai" repli={null}
        >
          <div className="relief-hud"><div role="status"><small>{etape === 'essai' ? 'Essai en cours' : `Finesse retenue · ${images} images par seconde`}</small><strong>{FINESSES[palier]}</strong></div></div>
        </Scene>
      )}
      {etape === 'rate' && <p className="v2-muted" role="status">L’essai a été interrompu. Gardez l’écran allumé et recommencez.</p>}
      {etape === 'repos' && su?.teste && <p className="v2-muted">Finesse réglée sur cet appareil : {FINESSES[su.palier]?.toLowerCase()}.</p>}
      <button className="v2-ghost" disabled={etape === 'essai' || !u} onClick={() => { parti.current = false; setPalier(0); setEtape('essai'); }}>{etape === 'essai' ? 'Le stade tourne…' : 'Régler l’image sur mon téléphone'}</button>
    </div>
  );
}
