/** Les lieux où le président se rend : chez lui, à table avec un confrère, à la maison communale, et la visite du premier jour. */
import { HuisClosEcran, RadioEcran } from './Antenne.tsx';
import { EnchereEcran, RecruesEcran, SoirEcran } from './Affaires.tsx';
import { CoteEcran, EmploiEcran, ParkingEcran, PatronEcran } from './Metiers.tsx';
import { CandidatsEcran, DisputeEcran, LundiEcran, MurEcran, SecoursEcran, StageEcran } from './Encadrement.tsx';
import { AcquisEcran, CelluleEcran } from './Acquis.tsx';
import { AlbumEcran, EveilEcran, FillesEcran, GantsEcran } from './Ecoles.tsx';
import { BrocanteEcran, CartonsEcran, MarcheEcran, TablesEcran } from './Agapes.tsx';
import { JoggingEcran, LocationEcran, VeilleeEcran } from './Veillees.tsx';
import { ArrosageEcran, ControleEcran, PadelEcran, TerminalEcran } from './Installes.tsx';
import { CarEcran, PariEcran, PiquetEcran, PoliceEcran } from './AvantMatch.tsx';
import { GroupeEcran, MamanEcran, ParieurEcran, RetourMamanEcran } from './Confidences.tsx';
import { BoiteEcran, SangliersEcran, TentesEcran } from './Dehors.tsx';
import { ConcertEcran, SerieEcran, TapisEcran } from './Plateau.tsx';
import { FactureEcran, PretEcran, TeleEcran } from './Tresor.tsx';
import { AnciensEcran, ButAnneeEcran, CharEcran } from './Honneurs.tsx';
import { BebeEcran, JeuneEcran, PapaEcran, TractationEcran } from './Vies.tsx';
import { DopageEcran, RepriseEcran } from './Pendant.tsx';
import { ChienEcran, DeblaiEcran, KickerEcran, PompeEcran, RondeEcran } from './Mains.tsx';
import { ExterieurEcran, RetroEcran, VenteRetroEcran, WebEcran } from './Garderobe.tsx';
import { AnniversaireEcran, MenageEcran, MuseeEcran } from './Souvenirs.tsx';
import { DivisionsEcran, OrphelinsEcran, SiffletEcran } from './Voisinage.tsx';
import { CurieuxEcran, TropheeEcran, ValiseEcran, VisiteVoisinEcran } from './Horizon.tsx';
import { AreneEcran } from './Arene.tsx';
import { CentreEcran } from './Centre.tsx';
import { EscaleEcran, NavetteEcran, TablesVipEcran } from './Sorties.tsx';
import { PassageEcran, ReleveEcran, SiegeEcran } from './Siege.tsx';
import { BudgetEcran, CapEcran, FicellesEcran, FilmEcran } from './Cap.tsx';
import { AncienEcran, CoachEcran, JournalEcran } from './Lundi.tsx';
import { CrueEcran, ReposEcran, SangEcran } from './Entraide.tsx';
import { KopEcran, TribuneEcran } from './Kop.tsx';
import { CarteMembreEcran, CercleEcran, JourneeEcran, TourneeEcran } from './Commerces.tsx';
import { AssurancesEcran, ToitEcran, VeilleEcran } from './Protege.tsx';
import { ChantierEcran, SalleEcran, TonteEcran } from './Amenagement.tsx';
import { VoyageEcran, LavageEcran, TournoiEcran, DevoirsEcran, ParentsEcran, EtudesEcran } from './Jeunesse.tsx';
import { GaminEcran, NicolasEcran, RamassageEcran, SamediEcran } from './Gamins.tsx';
import { AccueilLoinEcran, MentalEcran, MercrediEcran, RueEcran } from './Racines.tsx';
import { AdieuEcran, GardiensEcran, HopitalEcran, RetourEcran, VisiteMedicaleEcran } from './Clinique.tsx';
import { CabineEcran, ConseilEcran, RepasEcran } from './Cabine.tsx';
import { ConvocationEcran, TravailEcran } from './Joueur.tsx';
import { DetectionEcran, ExtraitEcran, TuyauEcran } from './Recrues.tsx';
import { DevantEcran } from './Devant.tsx';
import { FanzoneEcran, GobeletsEcran, StadeCoupeEcran } from './Public.tsx';
import { EntreeEcran } from './Entree.tsx';
import { EquipeEcran, HoraireEcran, PresidentEcran } from './Visiteurs.tsx';
import { ArbitreEcran } from './Arbitre.tsx';
import { AccueilEcran } from './Foule.tsx';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ARRETS, arretVisite, assurerEntourage, assurerMemoire, choixAvecEnjeux, decisionsOuvertes, finirVisite, habitant, humeurMaison, invitables, maisonDe, motMaison, niveau, presidentDe, recevoir, repondreVisite, soireeMaison, soireesLibres, titreHabitant, trancherDecision, visagePresident, visiteAFaire,
  type ArretVisite, type Effet, type Partie, type ResultatDecision,
} from '@president-fc/engine';
import { Effets, Signe } from '../Decisions.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA, type Lieu } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable, dateCourte } from '../ui.tsx';
import { Visage } from '../Visage.tsx';
import type { MondeClub } from './club.ts';
import { empreinte, etatClub, graineDe } from './etat.ts';
import { reliefPossible, Scene, useUsine, type Repere } from './Relief.tsx';
import type { MondeSalle } from './salles.ts';
import type { MondeSoiree } from './soirees.ts';

type Props = { p: Partie; onChange: (t?: string) => void; onFin: () => void };
/** Le point d'interrogation ne passe pas seul à la ligne. */
const deux = (c: readonly string[]) => [...c] as [string, string];

function Cadre({ nom, onEchap, children }: { nom: string; onEchap: () => void; children: ReactNode }) {
  const boite = useRef<HTMLDivElement>(null);
  useEffect(() => { boite.current?.focus({ preventScroll: true }); }, []);
  return <div className="relief-balade" ref={boite} tabIndex={-1} role="dialog" aria-modal="true" aria-label={nom} onKeyDown={(k) => { if (k.key === 'Escape') onEchap(); }}>{children}</div>;
}
const margeBas = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [320, 0]);

export function LieuEcran({ lieu, ...x }: Props & { lieu: Lieu }) {
  if (lieu.quoi === 'maison') return <MaisonEcran {...x} />;
  if (lieu.quoi === 'visite') return <VisiteEcran {...x} />;
  if (lieu.quoi === 'mots') return null;
  if (lieu.quoi === 'accueil') return <AccueilEcran {...x} />;
  if (lieu.quoi === 'entree') return <EntreeEcran {...x} />;
  if (lieu.quoi === 'president') return <PresidentEcran {...x} />;
  if (lieu.quoi === 'bar') return <EquipeEcran {...x} />;
  if (lieu.quoi === 'horaire') return <HoraireEcran {...x} />;
  if (lieu.quoi === 'radio') return <RadioEcran {...x} />;
  if (lieu.quoi === 'huisclos') return <HuisClosEcran {...x} />;
  if (lieu.quoi === 'fanzone') return <FanzoneEcran {...x} />;
  if (lieu.quoi === 'stadecoupe') return <StadeCoupeEcran {...x} />;
  if (lieu.quoi === 'gobelets') return <GobeletsEcran {...x} />;
  if (lieu.quoi === 'devant') return <DevantEcran {...x} />;
  if (lieu.quoi === 'travail') return <TravailEcran {...x} {...(lieu.id ? { id: lieu.id } : {})} />;
  if (lieu.quoi === 'convoquer') return <ConvocationEcran key={lieu.id} {...x} id={lieu.id} />;
  if (lieu.quoi === 'extrait') return <ExtraitEcran key={lieu.id} {...x} id={lieu.id} />;
  if (lieu.quoi === 'tuyau') return <TuyauEcran {...x} />;
  if (lieu.quoi === 'detection') return <DetectionEcran {...x} />;
  if (lieu.quoi === 'enchere') return <EnchereEcran key={lieu.id} {...x} id={lieu.id} />;
  if (lieu.quoi === 'soir') return <SoirEcran {...x} />;
  if (lieu.quoi === 'recrues') return <RecruesEcran {...x} />;
  if (lieu.quoi === 'cabine') return <CabineEcran {...x} {...(lieu.onglet ? { onglet: lieu.onglet } : {})} />;
  if (lieu.quoi === 'conseil') return <ConseilEcran {...x} />;
  if (lieu.quoi === 'repas') return <RepasEcran {...x} />;
  if (lieu.quoi === 'medical') return <VisiteMedicaleEcran key={lieu.id} {...x} id={lieu.id} />;
  if (lieu.quoi === 'hopital') return <HopitalEcran {...x} />;
  if (lieu.quoi === 'retour') return <RetourEcran {...x} />;
  if (lieu.quoi === 'gardiens') return <GardiensEcran {...x} />;
  if (lieu.quoi === 'adieu') return <AdieuEcran {...x} />;
  if (lieu.quoi === 'patron') return <PatronEcran {...x} />;
  if (lieu.quoi === 'emploi') return <EmploiEcran key={lieu.id} {...x} id={lieu.id} />;
  if (lieu.quoi === 'parking') return <ParkingEcran {...x} />;
  if (lieu.quoi === 'mercredi') return <MercrediEcran {...x} {...(lieu.id ? { id: lieu.id } : {})} />;
  if (lieu.quoi === 'accueilloin') return <AccueilLoinEcran {...x} />;
  if (lieu.quoi === 'candidats') return <CandidatsEcran {...x} />;
  if (lieu.quoi === 'mur') return <MurEcran {...x} />;
  if (lieu.quoi === 'lundi') return <LundiEcran {...x} />;
  if (lieu.quoi === 'dispute') return <DisputeEcran {...x} />;
  if (lieu.quoi === 'stage') return <StageEcran {...x} />;
  if (lieu.quoi === 'secours') return <SecoursEcran {...x} />;
  if (lieu.quoi === 'gamin') return <GaminEcran key={lieu.id} {...x} id={lieu.id} />;
  if (lieu.quoi === 'samedi') return <SamediEcran {...x} />;
  if (lieu.quoi === 'ramassage') return <RamassageEcran {...x} />;
  if (lieu.quoi === 'nicolas') return <NicolasEcran {...x} />;
  if (lieu.quoi === 'album') return <AlbumEcran {...x} />;
  if (lieu.quoi === 'eveil') return <EveilEcran {...x} />;
  if (lieu.quoi === 'filles') return <FillesEcran {...x} />;
  if (lieu.quoi === 'gants') return <GantsEcran {...x} />;
  if (lieu.quoi === 'voyage') return <VoyageEcran {...x} />;
  if (lieu.quoi === 'lavage') return <LavageEcran {...x} />;
  if (lieu.quoi === 'tournoi') return <TournoiEcran {...x} />;
  if (lieu.quoi === 'devoirs') return <DevoirsEcran {...x} />;
  if (lieu.quoi === 'parents') return <ParentsEcran {...x} />;
  if (lieu.quoi === 'etudes') return <EtudesEcran {...x} />;
  if (lieu.quoi === 'tables') return <TablesEcran {...x} />;
  if (lieu.quoi === 'cartons') return <CartonsEcran {...x} />;
  if (lieu.quoi === 'brocante') return <BrocanteEcran {...x} />;
  if (lieu.quoi === 'veillee') return <VeilleeEcran {...x} />;
  if (lieu.quoi === 'location') return <LocationEcran {...x} />;
  if (lieu.quoi === 'jogging') return <JoggingEcran {...x} />;
  if (lieu.quoi === 'exterieur') return <ExterieurEcran {...x} />;
  if (lieu.quoi === 'retro') return <RetroEcran {...x} />;
  if (lieu.quoi === 'venteretro') return <VenteRetroEcran {...x} />;
  if (lieu.quoi === 'web') return <WebEcran {...x} />;
  if (lieu.quoi === 'musee') return <MuseeEcran {...x} />;
  if (lieu.quoi === 'anniversaire') return <AnniversaireEcran {...x} />;
  if (lieu.quoi === 'menage') return <MenageEcran {...x} />;
  if (lieu.quoi === 'voisin') return <VisiteVoisinEcran {...x} id={lieu.id} />;
  if (lieu.quoi === 'curieux') return <CurieuxEcran {...x} />;
  if (lieu.quoi === 'valise') return <ValiseEcran {...x} />;
  if (lieu.quoi === 'trophee') return <TropheeEcran {...x} />;
  if (lieu.quoi === 'arene') return <AreneEcran {...x} />;
  if (lieu.quoi === 'centre') return <CentreEcran {...x} />;
  if (lieu.quoi === 'u23') return <NavetteEcran {...x} />;
  if (lieu.quoi === 'salonvip') return <TablesVipEcran {...x} />;
  if (lieu.quoi === 'escale') return <EscaleEcran {...x} />;
  if (lieu.quoi === 'siege') return <SiegeEcran {...x} />;
  if (lieu.quoi === 'releve') return <ReleveEcran {...x} />;
  if (lieu.quoi === 'adieux') return <PassageEcran {...x} />;
  if (lieu.quoi === 'orphelins') return <OrphelinsEcran {...x} />;
  if (lieu.quoi === 'sifflet') return <SiffletEcran {...x} />;
  if (lieu.quoi === 'divisions') return <DivisionsEcran {...x} />;
  if (lieu.quoi === 'cap') return <CapEcran {...x} />;
  if (lieu.quoi === 'budget') return <BudgetEcran {...x} />;
  if (lieu.quoi === 'ficelles') return <FicellesEcran {...x} />;
  if (lieu.quoi === 'film') return <FilmEcran {...x} />;
  if (lieu.quoi === 'journal') return <JournalEcran {...x} />;
  if (lieu.quoi === 'ancien') return <AncienEcran {...x} />;
  if (lieu.quoi === 'coachrival') return <CoachEcran {...x} />;
  if (lieu.quoi === 'repos') return <ReposEcran {...x} />;
  if (lieu.quoi === 'sang') return <SangEcran {...x} />;
  if (lieu.quoi === 'crue') return <CrueEcran {...x} />;
  if (lieu.quoi === 'kop') return <KopEcran {...x} />;
  if (lieu.quoi === 'nomtribune') return <TribuneEcran {...x} />;
  if (lieu.quoi === 'tournee') return <TourneeEcran {...x} />;
  if (lieu.quoi === 'cartemembre') return <CarteMembreEcran {...x} />;
  if (lieu.quoi === 'cercle') return <CercleEcran {...x} />;
  if (lieu.quoi === 'journeesponsors') return <JourneeEcran {...x} />;
  if (lieu.quoi === 'assurances') return <AssurancesEcran {...x} />;
  if (lieu.quoi === 'toit') return <ToitEcran {...x} />;
  if (lieu.quoi === 'veille') return <VeilleEcran {...x} />;
  if (lieu.quoi === 'car') return <CarEcran {...x} />;
  if (lieu.quoi === 'pari') return <PariEcran {...x} />;
  if (lieu.quoi === 'police') return <PoliceEcran {...x} />;
  if (lieu.quoi === 'piquet') return <PiquetEcran {...x} />;
  if (lieu.quoi === 'facture') return <FactureEcran {...x} />;
  if (lieu.quoi === 'pret') return <PretEcran {...x} />;
  if (lieu.quoi === 'tele') return <TeleEcran {...x} />;
  if (lieu.quoi === 'serie') return <SerieEcran {...x} />;
  if (lieu.quoi === 'concert') return <ConcertEcran {...x} />;
  if (lieu.quoi === 'tapis') return <TapisEcran {...x} />;
  if (lieu.quoi === 'sangliers') return <SangliersEcran {...x} />;
  if (lieu.quoi === 'tentes') return <TentesEcran {...x} />;
  if (lieu.quoi === 'boite') return <BoiteEcran {...x} />;
  if (lieu.quoi === 'char') return <CharEcran {...x} />;
  if (lieu.quoi === 'butannee') return <ButAnneeEcran {...x} />;
  if (lieu.quoi === 'anciens') return <AnciensEcran {...x} />;
  if (lieu.quoi === 'maman') return <MamanEcran {...x} />;
  if (lieu.quoi === 'retourmaman') return <RetourMamanEcran {...x} />;
  if (lieu.quoi === 'parieur') return <ParieurEcran {...x} />;
  if (lieu.quoi === 'groupe') return <GroupeEcran {...x} />;
  if (lieu.quoi === 'papa') return <PapaEcran {...x} />;
  if (lieu.quoi === 'bebe') return <BebeEcran {...x} />;
  if (lieu.quoi === 'jeune') return <JeuneEcran {...x} />;
  if (lieu.quoi === 'tractation') return <TractationEcran {...x} />;
  if (lieu.quoi === 'reprise') return <RepriseEcran {...x} />;
  if (lieu.quoi === 'dopage') return <DopageEcran {...x} />;
  if (lieu.quoi === 'pompe') return <PompeEcran {...x} />;
  if (lieu.quoi === 'ronde') return <RondeEcran {...x} />;
  if (lieu.quoi === 'deblai') return <DeblaiEcran {...x} />;
  if (lieu.quoi === 'kicker') return <KickerEcran {...x} />;
  if (lieu.quoi === 'chien') return <ChienEcran {...x} />;
  if (lieu.quoi === 'padel') return <PadelEcran {...x} />;
  if (lieu.quoi === 'terminal') return <TerminalEcran {...x} />;
  if (lieu.quoi === 'controleur') return <ControleEcran {...x} />;
  if (lieu.quoi === 'arrosage') return <ArrosageEcran {...x} />;
  if (lieu.quoi === 'gourmande') return <MarcheEcran {...x} />;
  if (lieu.quoi === 'cellule') return <CelluleEcran {...x} />;
  if (lieu.quoi === 'acquis') return <AcquisEcran {...x} {...(lieu.id ? { id: lieu.id } : {})} />;
  if (lieu.quoi === 'salle') return <SalleEcran {...x} />;
  if (lieu.quoi === 'tonte') return <TonteEcran {...x} />;
  if (lieu.quoi === 'chantier') return <ChantierEcran {...x} />;
  if (lieu.quoi === 'rue') return <RueEcran {...x} />;
  if (lieu.quoi === 'mental') return <MentalEcran {...x} />;
  if (lieu.quoi === 'cote') return <CoteEcran {...x} />;
  if (lieu.quoi === 'arbitre') return <ArbitreEcran {...x} />;
  return <RencontreEcran key={lieu.cle} {...x} cle={lieu.cle} />;
}

/* ---------- Chez vous ---------- */
function MaisonEcran({ p, onChange, onFin }: Props) {
  const [liste, setListe] = useState(false), [soir, setSoir] = useState<{ texte: string; effets: Effet[]; invite?: string } | null>(null);
  const m = maisonDe(p), h = humeurMaison(p), { libres, total } = soireesLibres(p), gens = invitables(p), mois = Number(p.date.slice(5, 7)), invite = gens.find((g) => g.id === soir?.invite);
  const etat = {
    graine: graineDe(p.seed), rang: m.rang, couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), moi: moiDe(p), humeur: h, nuit: mois >= 10 || mois <= 3, trophees: Math.min(3, assurerMemoire(p).trophees.length),
    proche: autrui(p, 'maison-proche', '', 'partner', { type: 'pull' }), enfant: { traits: { ...autrui(p, 'maison-petit', '', 'player').traits, barbe: 'aucune' as const, lunettes: false }, habit: { type: 'pull' as const, haut: '#e0a93b', bas: '#4a5a6b' } },
    invite: invite ? autrui(p, invite.visage, invite.nom, invite.genre) : null,
  };
  const corps = (
    <>
      <div className="relief-hud"><div><small>{m.nom}</small><strong>{total ? `${libres} soirée${libres > 1 ? 's' : ''} libre${libres > 1 ? 's' : ''}` : 'Repos'}</strong></div><button className="sortir" onClick={onFin}>Retour au club</button></div>
      <div className="relief-panneau relief-parole" role="group" aria-label="À la maison">
        <p className="dit" role="status">{insecable(soir?.texte ?? motMaison(p))}</p>
        {soir && <Effets effets={soir.effets} />}
        {liste && !soir ? (
          <>
            <div className="invites">{gens.map((g) => <button key={g.id} disabled={!!g.venu} onClick={() => { const r = recevoir(p, g.id); setListe(false); setSoir({ texte: r.texte, effets: [], ...(r.ok ? { invite: g.id } : {}) }); onChange(); }}><Visage p={p} id={g.visage} nom={g.nom} genre={g.genre} taille={44} /><span><strong>{g.nom}</strong><small>{g.venu ? `À votre table le ${dateCourte(g.venu)}` : g.role}</small></span></button>)}</div>
            <div className="choix"><button onClick={() => setListe(false)}>Personne, finalement</button></div>
          </>
        ) : (
          <div className="choix">
            {!soir && libres > 0 && <button className="go" onClick={() => { const r = soireeMaison(p); setSoir({ texte: r.texte, effets: r.effets }); onChange(); }}>Rester à table ce soir</button>}
            {!soir && libres > 0 && gens.length > 0 && <button disabled={h === 'froide'} onClick={() => setListe(true)}>{h === 'froide' ? 'Recevoir : ce n’est pas le moment' : 'Recevoir quelqu’un'}</button>}
            {!soir && libres <= 0 && <p>Vos soirées de la semaine sont prises. Vous repassez en coup de vent.</p>}
            {soir && <button className="go" onClick={() => setSoir(null)}>{invite ? 'Raccompagner' : 'Débarrasser la table'}</button>}
          </div>
        )}
      </div>
    </>
  );
  return (
    <Cadre nom="Chez vous" onEchap={() => (liste ? setListe(false) : onFin())}>
      <Scene<MondeSalle>
        famille="maison" cle={JSON.stringify(etat)} creer={(u) => u.creerMaison(etat)} vue={(w) => w.vues[soir ? 'table' : 'salle']!} cleVue={soir ? 'table' : 'salle'} label={m.nom} className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={margeBas(liste ? 330 : 210)}
        reperes={invite ? [{ id: 'invite', ton: 'nom', at: (w) => w.at.invite ?? null, contenu: <span>{invite.nom.split(' ')[0]}</span> }] : []}
      >{corps}</Scene>
    </Cadre>
  );
}

/* ---------- À table, ou à la remise des prix ---------- */
function preparer(p: Partie, cle: string) {
  const d = decisionsOuvertes(p).find((x) => x.cle === cle); if (!d) return null;
  const a = assurerEntourage(p).affaires.find((x) => `entourage:${x.id}` === cle), club = a?.club ? p.pyramid.clubs[a.club] : undefined, nous = p.pyramid.clubs[p.clubId]!, graine = graineDe(cle + p.seed), moi = moiDe(p);
  const candidat = assurerEntourage(p).merite?.candidat ?? 'club', j = a?.joueur ? p.players[a.joueur] : undefined;
  return {
    d, choix: choixAvecEnjeux(p, cle),
    repas: d.scene === 'repas' && club ? { graine, couleurs: deux(nous.colors), autres: deux(club.colors), chic: niveau(p) <= 4, moi, lui: autrui(p, visagePresident(club.id), presidentDe(p, club.id), 'partner'), nous: nous.short, eux: club.short } : null,
    fete: d.scene === 'ceremonie' ? {
      graine, couleurs: deux(nous.colors), club: nous.short, gagne: !!a?.gagne, echevin: autrui(p, 'village-echevin', habitant(p, 'echevin').nom, 'staff', { type: 'costume', haut: '#28303d', bas: '#28303d' }),
      // Quand c'est le président qu'on récompense, il est seul sous la lumière.
      laureat: candidat === 'president' ? moi : j && candidat === 'joueur' ? autrui(p, j.id, `${j.firstName} ${j.lastName}`, 'player') : autrui(p, `${p.clubId}-capitaine`, '', 'player', { type: 'training', haut: nous.colors[0], bas: '#26303a' }),
      moi: candidat === 'president' && a?.gagne ? null : moi,
    } : null,
  };
}
function RencontreEcran({ p, cle, onChange, onFin }: Props & { cle: string }) {
  const [x] = useState(() => preparer(p, cle)), [r, setR] = useState<{ i: number; r: ResultatDecision } | null>(null), choisi = useRef<number | null>(null);
  useEffect(() => { if (!x) onFin(); }, [x]);
  if (!x) return null;
  const { d, choix, repas, fete } = x;
  const repondre = (i: number) => { const v = trancherDecision(p, cle, i, false); if (v) { choisi.current = i; setR({ i, r: v }); onChange(); } };
  const corps = (
    <>
      <div className="relief-hud"><div><small>{d.categorie}</small><strong>{d.titre}</strong></div>{!r && <button className="sortir" onClick={onFin}>Plus tard</button>}</div>
      <div className="relief-panneau relief-parole" role="group" aria-label={d.titre}>
        <div className="tete"><Visage p={p} id={d.qui.id} nom={d.qui.nom} genre={d.qui.genre} taille={54} /><div><h3>{d.qui.nom}</h3><p>{r ? r.r.choix : repas ? `Préside ${repas.eux}` : 'Échevinat des sports'}</p></div></div>
        <p className="dit" role="status">{insecable(r?.r.texte ?? d.texte)}</p>
        {r && <Effets effets={r.r.effets} />}
        <div className="choix">
          {r ? <button className="go" onClick={onFin}>{repas ? 'Quitter la table' : 'Rentrer'}</button>
            : choix.map((c, i) => repas && i === choix.length - 1 ? null : <button key={c.label} onClick={() => repondre(i)}><strong>{c.label}</strong>{c.enjeux.length > 0 && <span className="v2-signes">{c.enjeux.map((e) => <Signe key={e.quoi} e={e} />)}</span>}</button>)}
        </div>
      </div>
    </>
  );
  return (
    <Cadre nom={d.titre} onEchap={onFin}>
      <Scene<MondeSoiree>
        famille="soiree" cle={cle} creer={(u) => (repas ? u.creerRepas(repas) : u.creerCeremonie(fete!))} regler={(m) => m.jouer(choisi.current)} vue={(m) => m.vues[r ? 'reponse' : 'salle']!} cleVue={r ? 'reponse' : 'salle'}
        label={d.titre} className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={margeBas(320)}
      >{corps}</Scene>
    </Cadre>
  );
}

/* ---------- La visite du premier jour ---------- */
const NOMS_ARRETS: Record<ArretVisite, string> = { pelouse: 'La pelouse', vestiaire: 'Le vestiaire', buvette: 'La buvette', bureau: 'Votre bureau' };
/** Sur l'accueil : quelqu'un attend le président pour faire le tour. */
export function VisiteCarte({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const [mot, setMot] = useState<string | null>(null), a = arretVisite(p);
  if (!visiteAFaire(p) && !mot) return null;
  const h = habitant(p, 'ancien'), relief = reliefPossible();
  return (
    <section className="v2-guide visite-carte" aria-label="La visite du club">
      <div className="qui"><Visage p={p} id="village-ancien" nom={h.nom} taille={56} /><div><strong>{h.nom} vous attend</strong><p>{titreHabitant(h, p)}, les clés en main.</p></div></div>
      {relief ? <button className="v2-primary" onClick={() => allerA({ quoi: 'visite' })}>{p.visite!.etape ? 'Reprendre la visite' : 'Faire le tour du club'}</button> : (
        <>
          <p role="status">{mot ?? a?.dit}</p>
          {mot ? <button className="v2-ghost" onClick={() => setMot(null)}>{visiteAFaire(p) ? 'Continuer la visite' : 'Se mettre au travail'}</button> : a?.reponses.map((t, i) => <button key={t} className="v2-ghost" onClick={() => { setMot(repondreVisite(p, i)); onChange(); }}>{t}</button>)}
        </>
      )}
      {!mot && <button className="v2-link" onClick={() => { finirVisite(p); onChange(); }}>Je connais déjà les lieux</button>}
    </section>
  );
}

const ANCIEN = 'village-ancien', HEURE = 10.2;
function VisiteEcran({ p, onChange, onFin }: Props) {
  const u = useUsine(), e = etatClub(p), h = habitant(p, 'ancien'), club = p.pyramid.clubs[p.clubId]!, [cadre] = useState(() => empreinte(e)), prenom = h.nom.split(' ')[0]!;
  const monde = useRef<MondeClub | null>(null), route = useRef(false), [parle, setParle] = useState(false), [reponse, setReponse] = useState<string | null>(null), [enRoute, setEnRoute] = useState(false);
  const a = arretVisite(p), etape = Math.min(p.visite?.etape ?? 0, ARRETS.length - 1), lieu = ARRETS[etape]!, ici = reponse !== null && !visiteAFaire(p) ? etape : reponse !== null ? etape - 1 : etape; // tant qu'on parle, on est encore au même endroit
  useEffect(() => () => { monde.current?.balade.sortir(); }, []);
  const regler = (m: MondeClub) => {
    m.regler(e); if (!m.match.actif) m.remplir(0); m.heure = HEURE; monde.current = m;
    m.balade.surRencontre = (id) => { m.balade.parler(id); setReponse(null); setParle(true); };
    if (m.balade.actif) return;
    const t = autrui(p, ANCIEN, h.nom, 'staff');
    m.balade.entrer([{ id: ANCIEN, lieu, de: 0, a: 24, haut: '#7b5b3d', bas: '#3b3f45', peau: t.traits.peau, cheveux: t.traits.cheveux }], { ...moiDe(p), couleurs: deux(club.colors) }, HEURE);
  };
  const suivre = (m: MondeClub): NonNullable<ReturnType<NonNullable<Parameters<typeof Scene<MondeClub>>[0]['suivre']>>> => (rig, dt) => {
    m.heure = HEURE; m.balade.camera(rig, animationsReduites() ? 1 : dt, u?.depuisGeste() ?? 9);
    if (route.current && m.balade.arrive(ANCIEN)) { route.current = false; setEnRoute(false); m.balade.vers(ANCIEN); }
  };
  const suite = () => {
    const m = monde.current; if (!m || !visiteAFaire(p)) { onFin(); return; }
    m.balade.parler(null); setParle(false); setReponse(null); route.current = true; setEnRoute(true); m.balade.mener(ANCIEN, ARRETS[p.visite!.etape]!);
  };
  const fini = !visiteAFaire(p);
  const reperes: Repere<MondeClub>[] = parle ? [] : [
    { id: ANCIEN, ton: 'or', at: (m) => m.balade.tete(ANCIEN), label: `${h.nom} : le rejoindre`, contenu: prenom, onClick: () => { if (!route.current) monde.current?.balade.vers(ANCIEN); } },
  ];
  return (
    <Cadre nom="La visite du club" onEchap={onFin}>
      <Scene<MondeClub>
        famille="club" cle={cadre} creer={(x) => x.creerClub(e)} regler={regler} vue={(m) => m.vues.pied!} cleVue="pied" vif suivre={suivre} toucher={(m, x, z) => { if (!parle && !route.current) m.balade.aller(x, z); }}
        reperes={reperes} label="Votre club, à hauteur d’homme" className="relief-plein" repli={null} marge={() => (parle ? (innerWidth < 900 ? [0, 320] : [320, 0]) : [0, -90])}
      >
        <div className="relief-hud"><div><small>La visite, {ici + 1} sur {ARRETS.length}</small><strong>{NOMS_ARRETS[ARRETS[ici]!]}</strong></div><button className="sortir" onClick={onFin}>Plus tard</button></div>
        {!parle && <div className="relief-gens">{enRoute ? <p>{prenom} passe devant : {NOMS_ARRETS[lieu].toLowerCase()}.</p> : <button className="or" onClick={() => monde.current?.balade.vers(ANCIEN)}><Visage p={p} id={ANCIEN} nom={h.nom} taille={40} /><span><strong>Rejoindre {prenom}</strong><small>Ou touchez le sol pour marcher</small></span></button>}</div>}
        {parle && (
          <div className="relief-panneau relief-parole" role="group" aria-label={`Conversation avec ${h.nom}`}>
            <div className="tete"><Visage p={p} id={ANCIEN} nom={h.nom} taille={58} /><div><h3>{h.nom}</h3><p>{titreHabitant(h, p)}</p></div></div>
            <p className="dit" role="status">{insecable(reponse ?? a?.dit)}</p>
            <div className="choix">
              {reponse === null ? a?.reponses.map((t, i) => <button key={t} onClick={() => { setReponse(repondreVisite(p, i)); onChange(); }}>{t}</button>)
                : <button className="go" onClick={suite}>{fini ? 'Se mettre au travail' : `Suivre ${prenom} : ${NOMS_ARRETS[lieu].toLowerCase()}`}</button>}
            </div>
          </div>
        )}
      </Scene>
    </Cadre>
  );
}
