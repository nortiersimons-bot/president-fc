/**
 * Nouvelle interface de Président FC : cinq menus, une barre fixe avec le bouton Continuer,
 * un accueil centré sur le prochain match.
 */
import './v2.css'; // avant les autres : les styles du relief viennent après
import { Visage } from './Visage.tsx';
import { CourbePlace } from './Courbe.tsx';
import { ConsignesVue, DecisionsAccueil, SoireesAccueil } from './Decisions.tsx';
import { ParoleAccueil } from './Village.tsx';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  auTravail, gardiensDuClub, placesTravail, assurerTerrain, assurerVie, changerMode, compositionAuto, continuer, LEVEL_LABELS, monEffectif, playerAbility, prochainRendezVous, seriesTable, upCount, meteoDu, METEO, nomCompetition, nomTour,
  avancerVite, equipeAuBar, dateDuMatch, effetHoraire, HEURES_MATCH, horairePossible, reglerMiTemps, reglerTirMilieu, arbitreDuMatch, STYLES_ARBITRE, reglerOrdres, reglerPlace, saisonsAuClub, estDerby, type Jusqua, type Resume, type MatchJoue, type MotifEcusson, type MotifMaillot, type Partie, type PyramidSeries,
  allerAuJour, invitationsSemaine, bureauDe, fermerSoiree, libelleEurope, apercuMatch, verifierComposition, bilanEnAttente, soireeEnAttente, masquerGuide, reporterAlerte, agendaSemaine, alertes, nomJour, donnerOrdres, rejouerMatch, assurerVestiaire, choisirCapitaine, humeur,
} from '@president-fc/engine';
import { NewGameV2 } from './NewGameV2.tsx';
import { reglerPays } from './pays.ts';
import { deleteSlot, emplacementLibre, exportPartie, importPartie, infoSecours, lastSlot, listSlots, loadPartie, loadSecours, nomSlot, remplacerSlot, renommerSlot, savePartie, type SlotId, type SlotInfo } from './store.ts';
import { BureauDessin, StadeDessin } from './Stade.tsx';
import { Recrutement } from './Mercato.tsx';
import { EcoleDesJeunes } from './Jeunes.tsx';
import { ReserveVue } from './Reserve.tsx';
import { CoupesVue } from './Coupes.tsx';
import { ComiteAttente } from './Comite.tsx';
import { CarriereVue, OffresAccueil } from './Carriere.tsx';
import { PresidenceVue } from './Presidence.tsx';
import { BlessuresLongues } from './Quotidien.tsx';
import { FicheAdversaireVue } from './Carte.tsx';
import { GazetteVue, ReseauVue } from './Courrier.tsx';
import { DefiSemaine, DefisVue, ScenarioCarte } from './Defis.tsx';
import { DemandesResponsables, IncidentResponsable, RapportLundi } from './Responsables.tsx';
import { GuideAccueil } from './Guide.tsx';
import { AideBouton, PourquoiAffluence } from './Aide.tsx';
import { MiseAJour } from './MiseAJour.tsx';
import { FicheJoueurSheet } from './Fiche.tsx';
import { vibrationPossible, vibrer } from './vibration.ts';
import { appliquerReglages, ecrireReglages, lireReglages, type Reglages } from './reglages.ts';
import { BilanSaisonEcran, PreparationSaison, SaisonsPassees, SoireeEcran } from './Bilan.tsx';
import { allerA, demanderOnglet, demanderSerie, prendreSerie, ecouterLieux, prendreOnglet, suivreOnglet, type Lieu } from './nav.ts';
import { Programme } from './Programme.tsx';
import { Loupe, montrer } from './Loupe.tsx';
import { RetrouvaillesEcran } from './relief/Retour.tsx';
import { TableauPromesses } from './Entourage.tsx';
import { activitesDuJour } from './relief/activites.ts';
import { etatClub } from './relief/etat.ts';
import { LieuEcran, VisiteCarte } from './relief/Soirees.tsx';
import { couleurRepere, Card, Crest, dateCourte, dateLongue, Form, identiteDe, joursEntre, Maillot, MOTIFS_ECUSSON, MOTIFS_MAILLOT, POSTES, POSTES_COURTS, Stars, Pli } from './ui.tsx';
import { arreterMatch, incidentPrevu, lierPartie, reglerIncident, repriseDuJour, type OrdreJeu, type TypeIncident, pannePrevue, reglerPanne, remettreMatch } from '@president-fc/engine';
import { ClubVie, euros, eurosCourts, Jauge } from './ClubVie.tsx';
import { LiveMatch, type Pilote } from './LiveMatch.tsx';
import { BaladeEcran } from './relief/Balade.tsx';
import { SeanceEcran } from './relief/Seance.tsx';
import { EssaiRelief, TeteAccueil, VestiaireRelief } from './relief/Ecrans.tsx';
import { MomentEcran, useMoments } from './relief/Moments.tsx';
import { PhotoEcran } from './relief/PhotoEquipe.tsx';
import { BureauRelief } from './relief/Bureau.tsx';
import { VousVue } from './Personnage.tsx';
import { precharger, reliefPossible } from './relief/Relief.tsx';
import { CauserieApresMatch, CauserieAvant, Composition, Entrainement, TireursVue } from './Terrain.tsx';

type Menu = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';
const MENUS: { id: Menu; label: string; icon: string }[] = [
  { id: 'accueil', label: 'Accueil', icon: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z' },
  { id: 'effectif', label: 'Effectif', icon: 'M8 4h8l4 3-2 4h-2v9H8v-9H6L4 7z' },
  { id: 'competition', label: 'Compétition', icon: 'M7 4h10v4a5 5 0 0 1-10 0zM4 5h3v3a3 3 0 0 1-3-3zm16 0h-3v3a3 3 0 0 0 3-3zM10 14h4v3h3v3H7v-3h3z' },
  { id: 'club', label: 'Club', icon: 'M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z' },
  { id: 'president', label: 'Président', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9c0-4 3.6-7 8-7s8 3 8 7z' },
];

export function AppV2() {
  const [partie, setPartie] = useState<Partie | null>(null);
  const [slot, setSlot] = useState<SlotId>('1');
  const [, setTick] = useState(0);
  reglerPays(partie?.pyramid.pays);
  if (partie) lierPartie(partie);
  const [menu, setMenu] = useState<Menu>('accueil');
  const [ecran, setEcran] = useState<'chargement' | 'accueil-jeu' | 'nouvelle' | 'jeu'>('chargement');
  const [slots, setSlots] = useState<SlotInfo[]>([]);
  const [feuille, setFeuille] = useState<MatchJoue | null>(null);
  const [busy, setBusy] = useState(false);
  const [vestiaire, setVestiaire] = useState(false);
  /** Le président se promène à pied dans son club. */
  const [balade, setBalade] = useState(false);
  /** Il assiste à l'entraînement du soir. */
  const [seance, setSeance] = useState(false), [photo, setPhoto] = useState(false);
  /** Il est chez lui, à table, à une cérémonie, ou fait le tour du club. */
  const [lieu, setLieu] = useState<Lieu | null>(null);
  // Le robot qui joue chaque mini-jeu (e2e/mini-jeux.cjs) ouvre un lieu directement. Absent du jeu publié.
  if (import.meta.env.VITE_ROBOT) (window as unknown as { __jeu: unknown }).__jeu = { p: partie, lieu, vestiaire, aller: allerA, fermer: () => { setLieu(null); setVestiaire(false); }, activites: activitesDuJour, etat: etatClub };
  useEffect(() => { ecouterLieux((x) => (x.quoi === 'mots' ? setVestiaire(true) : setLieu(x))); return () => ecouterLieux(null); }, []);
  const [vite, setVite] = useState(false);
  const [resume, setResume] = useState<Resume | null>(null);
  const [live, setLive] = useState<MatchJoue | null>(null);
  const incident = useRef<{ type: TypeIncident; minute: number; avant: Partie } | null>(null), depart = useRef(0);
  const panne = useRef<{ minute: number; avant: Partie } | null>(null);
  const [pilote, setPilote] = useState<Pilote | null>(null);
  const [direct, setDirectState] = useState(() => { try { return localStorage.getItem('pfc2-direct') !== 'non'; } catch { return true; } });
  const setDirect = (v: boolean) => { setDirectState(v); try { localStorage.setItem('pfc2-direct', v ? 'oui' : 'non'); } catch { /* sans gravité */ } };
  const [msg, setMsg] = useState<string | null>(null);
  /** Partie à ranger (nouvelle, importée ou restaurée) quand tous les emplacements sont pris. */
  const [aPlacer, setAPlacer] = useState<Partie | null>(null);
  const [secours, setSecours] = useState<SlotInfo | null>(null);

  /** La loupe est ouverte ; un saut remonte l'écran pour arriver sur le bon onglet. */
  const [loupe, setLoupe] = useState(false), [saut, setSaut] = useState(0), [fiche, setFiche] = useState<string | null>(null);
  /** On revient après quelques jours sans jouer. */
  const [retour, setRetour] = useState(false);
  const longtemps = (s: SlotInfo | undefined) => !!s && Date.now() - Date.parse(s.savedAt) > 3 * 864e5;

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const [moment, finMoment] = useMoments(ecran === 'jeu' ? partie : null, !!resume);
  const momentVu = !!moment && !live && !feuille && !resume && !vestiaire;

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4000);
    return () => clearTimeout(t);
  }, [msg]);

  useEffect(() => { appliquerReglages(); precharger(); }, []);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [ecran, menu]);

  useEffect(() => {
    (async () => {
      try {
        const l = await listSlots();
        setSlots(l);
        setSecours(await infoSecours());
        const last = lastSlot();
        if (last && l.some((s) => s.slot === last)) {
          const p = await loadPartie(last);
          if (p) {
            setPartie(p);
            setSlot(last);
            setRetour(longtemps(l.find((s) => s.slot === last)));
            setEcran('jeu');
            return;
          }
        }
      } catch { /* base indisponible : on repart de l'écran d'accueil */ }
      setEcran('accueil-jeu');
    })();
  }, []);

  useEffect(() => {
    if (partie) document.documentElement.style.setProperty('--club', couleurRepere(partie.pyramid.clubs[partie.clubId]!.colors));
  }, [partie]);

  async function enregistrer(p: Partie, s = slot) {
    try {
      await savePartie(s, p);
    } catch {
      setMsg('Sauvegarde impossible sur cet appareil.');
    }
  }

  /** Range une partie dans un emplacement libre ; s'il n'y en a pas, demande lequel remplacer. */
  async function placer(p: Partie) {
    const l = await listSlots();
    setSlots(l);
    const libre = emplacementLibre(l);
    if (!libre) { setAPlacer(p); return; }
    await ouvrir(p, libre);
  }

  async function ouvrir(p: Partie, s: SlotId, remplacer = false) {
    try {
      if (remplacer) await remplacerSlot(s, p); else await savePartie(s, p);
    } catch {
      setMsg('Sauvegarde impossible sur cet appareil.');
    }
    setAPlacer(null);
    setPartie(p);
    setSlot(s);
    setMenu('accueil');
    setEcran('jeu');
  }

  /** Le match arrêté dans le noir n'a pas eu lieu : on reprend la partie d'avant le coup d'envoi, et il se rejouera. */
  function remettre() {
    const q = panne.current?.avant; if (!q) return;
    const r = remettreMatch(q); panne.current = null;
    setPartie(q); setLive(null); setPilote(null); setMsg(r.texte); refresh(); void enregistrer(q);
  }
  /** Un joueur sonné sort : le match se rejoue avec ce changement, sans rien toucher à ce qui précède. */
  function sortirSonne(o: OrdreJeu): MatchJoue | null {
    const q = incident.current?.avant; if (!q) return null;
    donnerOrdres(q, [o], null); const r = continuer(q); if (!r.match) return null;
    setPartie(q); refresh(); void enregistrer(q); return r.match;
  }
  /** L'arbitre arrête tout : la fin se jouera un soir de semaine, sans public. */
  function arreter() {
    const q = incident.current?.avant; if (!q) return;
    const r = arreterMatch(q, incident.current!.minute); incident.current = null; if (!r.ok) return;
    setPartie(q); setLive(null); setPilote(null); setMsg(r.texte); refresh(); void enregistrer(q);
  }
  async function onContinuer() {
    if (!partie || busy) return;
    setBusy(true);
    await new Promise((r) => setTimeout(r, 20));
    // Une panne d'éclairage peut arrêter le match : on garde la partie telle qu'elle était, au cas où il faudrait la remettre.
    const jour = prochainRendezVous(partie), reprise = repriseDuJour(partie), noir = jour && jour.date === partie.date && !jour.coupe && !reprise ? pannePrevue(partie, jour) : null;
    panne.current = direct && noir !== null ? { minute: noir, avant: partie.mode === 'total' ? partie : structuredClone(partie) } : null;
    // Ce qui peut arrêter le match n'arrive que sous les yeux du président : on garde aussi la partie d'avant.
    const inc = direct && jour?.date === partie.date && noir === null && !reprise ? incidentPrevu(partie, jour) : null;
    incident.current = inc ? { ...inc, avant: partie.mode === 'total' ? partie : structuredClone(partie) } : null; depart.current = reprise?.minute ?? 0;
    // Gestion totale en direct : on regarde la première mi-temps avant de jouer pour de vrai (consigne de mi-temps).
    if (direct && partie.mode === 'total' && !reprise) {
      const n = prochainRendezVous(partie);
      if (n && n.date === partie.date) {
        const apercu = apercuMatch(partie);
        if (apercu) {
          setPilote({
            rejouer: (jeu, c) => rejouerMatch(partie, jeu, c),
            jouer: (jeu, c) => {
              donnerOrdres(partie, jeu, c);
              const reel = continuer(partie);
              refresh();
              void enregistrer(partie);
              return reel.match ?? null;
            },
          });
          setLive(apercu);
          setBusy(false);
          return;
        }
      }
    }
    setPilote(null);
    const av = continuer(partie);
    if (av.match && noir !== null && !direct) reglerPanne(partie, av.match, { type: 'seul' });
    if (av.match) (direct ? setLive : setFeuille)(av.match);
    if (av.arret === 'nouvelle-saison' || av.arret === 'reunion' || av.arret === 'fin') setMenu('accueil');
    refresh();
    await enregistrer(partie);
    setBusy(false);
  }

  if (ecran === 'chargement') return <div className="v2 v2-loading">Chargement…</div>;

  if (aPlacer)
    return (
      <div className="v2">
        <ChoixEmplacement slots={slots} p={aPlacer} onChoisir={(s) => void ouvrir(aPlacer, s, true)} onAnnuler={() => { setAPlacer(null); setEcran('accueil-jeu'); }} />
      </div>
    );

  if (ecran === 'nouvelle')
    return (
      <div className="v2">
        <NewGameV2
          onCancel={slots.length ? () => setEcran('accueil-jeu') : undefined}
          onStart={(p) => { try { setDirectState(localStorage.getItem('pfc2-direct') !== 'non'); } catch { /* sans gravité */ } void placer(p); }}
        />
      </div>
    );

  if (ecran === 'accueil-jeu' || !partie)
    return (
      <div className="v2">
        <div className="v2-start">
          <h1>Président FC</h1>
          <p className="v2-muted">Reprenez un vrai club de Belgique ou de France, du village à l’élite.</p>
          <button className="v2-primary" onClick={() => setEcran('nouvelle')}>Nouvelle partie</button>
          {slots.map((s) => (
            <button key={s.slot} className="v2-slot" onClick={async () => {
              const p = await loadPartie(s.slot);
              if (p) { setPartie(p); setSlot(s.slot); setEcran('jeu'); setMenu('accueil'); setRetour(longtemps(s)); }
            }}>
              <Crest colors={s.couleurs} name={s.club} size={34} {...(s.motif ? { motif: s.motif } : {})} />
              <span><strong>{nomSlot(s)}</strong><small>{s.nom ? `${s.club} · ` : ''}{s.serie} · {dateCourte(s.date)}</small></span>
            </button>
          ))}
          <ImportButton onImport={(p) => void placer(p)} />
          {secours && (
            <button className="v2-ghost" onClick={async () => { const p = await loadSecours(); if (p) await placer(p); }}>
              Restaurer la copie de secours ({nomSlot(secours)}, {dateCourte(secours.date)})
            </button>
          )}
        </div>
      </div>
    );

  const p = partie;
  const club = p.pyramid.clubs[p.clubId]!;
  const next = prochainRendezVous(p);
  const matchAujourdhui = next?.date === p.date;

  return (
    <div className="v2 v2-game">
      <header className="v2-top">
        <Crest colors={club.colors} name={club.short} size={30} motif={identiteDe(p, p.clubId).motif} />
        <div className="v2-top-id">
          <strong>{club.short}</strong>
          <small><span className="v2-large">{dateLongue(p.date)}</span><span className="v2-etroit">{dateCourte(p.date)}</span></small>
        </div>
        <button className={`v2-go ${matchAujourdhui ? 'jour-match' : ''}`} onClick={() => (matchAujourdhui && (p.mode === 'total' || verifierComposition(p).incomplet) ? setVestiaire(true) : void onContinuer())} disabled={busy || !!live || !!p.comite?.fin}>
          {busy ? '…' : matchAujourdhui ? <>Jouer<span className="v2-large"> le match</span></> : 'Continuer'}
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5l8 7-8 7z" fill="currentColor" /></svg>
        </button>
        <button className="v2-vite" aria-label="Avancer plus vite" title="Avancer plus vite" onClick={() => setVite(true)} disabled={busy || !!live || !!p.comite?.fin}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 5l7 7-7 7zM12 5l7 7-7 7z" fill="currentColor" /></svg>
        </button>
        <button className="v2-loupe" aria-label="Chercher un nom ou un mot" title="Chercher" onClick={() => setLoupe(true)} disabled={busy || !!live}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
        <AideBouton menu={menu} />
      </header>
      {msg && !live && <div className="v2-toast" role="status" onClick={() => setMsg(null)}>{msg}</div>}
      {/* Pendant le direct, rien d'autre n'est affiché : l'accueil, la gazette et le classement connaissent déjà le score. */}
      {live || balade || seance || photo || lieu || retour ? <main className="v2-main" aria-hidden="true" /> : <main className="v2-main" key={saut}>
        {menu !== 'club' && <h1 className="v2-cache">{MENUS.find((m) => m.id === menu)!.label}</h1>}
        {menu === 'accueil' && <Accueil p={p} onFeuille={setFeuille} go={setMenu} onBalade={() => setBalade(true)} onSeance={() => setSeance(true)} onPhoto={() => setPhoto(true)} onChercher={() => setLoupe(true)} onAttendre={(d) => { const ok = allerAuJour(p, d); setMsg(ok ? 'Vous y êtes.' : 'Une affaire du club vous a retenu en route.'); refresh(); window.scrollTo(0, 0); void enregistrer(p); }} onChange={(t) => { if (t) setMsg(t); refresh(); void enregistrer(p); }} />}
        {menu === 'effectif' && <Effectif p={p} onChange={(t) => { if (t) setMsg(t); refresh(); void enregistrer(p); }} />}
        {menu === 'competition' && <Competition p={p} onFeuille={setFeuille} onChange={(t) => { if (t) setMsg(t); refresh(); void enregistrer(p); }} />}
        {menu === 'club' && <ClubScreen p={p} onChange={(t) => { if (t) setMsg(t); refresh(); void enregistrer(p); }} />}
        {menu === 'president' && (
          <President p={p} go={setMenu} slot={slot} direct={direct} setDirect={setDirect} onChange={(t?: string) => { if (t) setMsg(t); refresh(); void enregistrer(p); }}
            onQuit={async () => { setSlots(await listSlots()); setPartie(null); setEcran('accueil-jeu'); }} />
        )}
      </main>}
      {!live && <nav className="v2-nav" aria-label="Menus">
        {MENUS.map((m) => (
          <button key={m.id} className={menu === m.id ? 'on' : ''} aria-current={menu === m.id ? 'page' : undefined} onClick={() => setMenu(m.id)}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={m.icon} fill="currentColor" /></svg>
            <span>{m.label}</span>
          </button>
        ))}
      </nav>}
      {loupe && !live && <Loupe p={p} onFermer={() => setLoupe(false)} onAller={(t) => {
        setLoupe(false);
        if (t.lieu === 'maison' || t.lieu === 'cabine') { allerA({ quoi: t.lieu }); return; }
        if (t.lieu === 'pied') { setBalade(true); return; }
        if (t.match !== undefined) { setFeuille(p.matchs[t.match]!); return; }
        if (t.joueur) { setFiche(t.joueur); return; }
        demanderOnglet(t.onglet); demanderSerie(t.serie); setMenu(t.menu); setSaut((n) => n + 1); montrer(t.cible);
      }} />}
      {fiche && <FicheJoueurSheet p={p} id={fiche} onClose={() => setFiche(null)} onChange={(t) => { if (t) setMsg(t); refresh(); void enregistrer(p); }} />}
      {vite && (
        <div className="v2-modal" role="dialog" aria-modal="true" aria-label="Avancer plus vite" onClick={() => setVite(false)}>
          <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Avancer plus vite</h2>
            <p className="v2-muted">Les matchs se jouent en résultat direct, ce qui est délégué se fait seul. On s’arrête dès que quelque chose d’important demande votre avis.</p>
            <div className="v2-choice">
              {(['important', 'mois'] as Jusqua[]).map((j) => (
                <button key={j} onClick={() => { setVite(false); const r = avancerVite(p, j); setResume(r); refresh(); void enregistrer(p); }}>
                  <strong>{j === 'important' ? 'Jusqu’au prochain événement important' : 'Jusqu’à la fin du mois'}</strong>
                  <small>{j === 'important' ? 'Jusqu’à quatre mois, arrêt à la première décision qui compte.' : 'Trente jours au plus.'}</small>
                </button>
              ))}
            </div>
            <button className="v2-ghost" onClick={() => setVite(false)}>Annuler</button>
          </div>
        </div>
      )}
      {resume && (
        <div className="v2-modal" role="dialog" aria-modal="true" aria-label="Résumé" onClick={() => setResume(null)}>
          <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{resume.jours} jour{resume.jours > 1 ? 's' : ''} plus tard</h2>
            <p><strong>Arrêt :</strong> {resume.raison}</p>
            {resume.matchs.length > 0 && (
              <ul className="v2-news">
                {resume.matchs.map((m, i) => <li key={i}><time>{dateCourte(m.date)}</time>{p.pyramid.clubs[m.homeId]?.short} {m.result.homeGoals}–{m.result.awayGoals} {p.pyramid.clubs[m.awayId]?.short}</li>)}
              </ul>
            )}
            <p className="v2-muted">{resume.matchs.length} match{resume.matchs.length > 1 ? 's' : ''} · {resume.points} point{resume.points > 1 ? 's' : ''}{p.bacASable ? '' : ` · caisse ${resume.caisse >= 0 ? '+' : ''}${resume.caisse.toLocaleString('fr-BE')} €`}</p>
            {resume.completees > 0 && <p>Votre composition était incomplète pour {resume.completees} match{resume.completees > 1 ? 's' : ''} : l’entraîneur a bouché les trous.</p>}
            <button className="v2-primary" onClick={() => setResume(null)}>Fermer</button>
          </div>
        </div>
      )}
      {photo && !live && <PhotoEcran p={p} onChange={() => { refresh(); void enregistrer(p); }} onFin={() => setPhoto(false)} />}
      {seance && !live && <SeanceEcran p={p} onChange={() => { refresh(); void enregistrer(p); }} onFin={() => setSeance(false)} />}
      {balade && !seance && !live && <BaladeEcran p={p} go={setMenu} onSeance={() => setSeance(true)} onChange={(t) => { if (t) setMsg(t); refresh(); void enregistrer(p); }} onFin={() => setBalade(false)} />}
      {lieu && !live && <LieuEcran p={p} lieu={lieu} onChange={(t) => { if (t) setMsg(t); refresh(); void enregistrer(p); }} onFin={() => setLieu(null)} />}
      {vestiaire && <CauserieAvant p={p} onChange={() => { refresh(); void enregistrer(p); }} onClose={() => setVestiaire(false)} onJouer={() => { setVestiaire(false); void onContinuer(); }} onCorriger={() => { setVestiaire(false); demanderOnglet('compo'); setMenu('effectif'); }} />}
      {live && <LiveMatch p={p} m={live} {...(pilote ? { pilote } : {})} {...(panne.current ? { panne: panne.current.minute, onRemis: remettre } : {})} {...(incident.current ? { incident: { type: incident.current.type, minute: incident.current.minute, sortir: sortirSonne, arreter } } : {})} depart={depart.current} onFin={(m, ordres, places, service, milieu, noir, inc) => { const suites = reglerOrdres(p, m, ordres), vu = reglerPlace(p, m, places), bar = service && reglerMiTemps(p, m, service, ordres.includes('comptoir')); if (bar) suites.push(bar); const tir = milieu && reglerTirMilieu(p, m, milieu); if (tir) suites.push(tir); if (noir) suites.push(reglerPanne(p, m, noir)); const ti = inc && reglerIncident(p, m, inc); if (ti) suites.push(ti); if (milieu || p.salut === m.date) void enregistrer(p); if (vu) suites.push(vu); if (suites.length) { setMsg(suites.join(' ')); void enregistrer(p); } setFeuille(m); setLive(null); setPilote(null); }} />}
      {momentVu && !balade && !seance && !photo && !lieu && !retour && <MomentEcran key={JSON.stringify(moment)} p={p} m={moment} onFin={finMoment} />}
      {!live && !feuille && !momentVu && !balade && !seance && !photo && !lieu && !retour && soireeEnAttente(p) && <SoireeEcran p={p} onFin={(t) => { fermerSoiree(p); setMsg(t); refresh(); void enregistrer(p); }} />}
      {!live && !feuille && !momentVu && !balade && !seance && !photo && !lieu && !retour && !soireeEnAttente(p) && bilanEnAttente(p) && <BilanSaisonEcran p={p} b={bilanEnAttente(p)!} onFin={() => { refresh(); void enregistrer(p); }} />}
      {retour && !live && !p.comite?.fin && <RetrouvaillesEcran p={p} onFin={() => setRetour(false)} />}
      {feuille && <FeuilleMatch p={p} m={feuille} onClose={() => setFeuille(null)} onApres={(t) => { setMsg(t); refresh(); void enregistrer(p); }} />}
    </div>
  );
}

/** Tous les emplacements sont pris : choisir lequel remplacer, en deux temps. */
function ChoixEmplacement({ slots, p, onChoisir, onAnnuler }: { slots: SlotInfo[]; p: Partie; onChoisir: (s: SlotId) => void; onAnnuler: () => void }) {
  const [cible, setCible] = useState<SlotInfo | null>(null);
  const club = p.pyramid.clubs[p.clubId]!;
  return (
    <div className="v2-start">
      <h1>Où ranger cette partie ?</h1>
      <p className="v2-muted">Les {slots.length} emplacements sont pris. Choisissez la partie à remplacer par {club.name}. Elle sera gardée comme copie de secours.</p>
      {slots.map((s) => (
        <button key={s.slot} className={`v2-slot ${cible?.slot === s.slot ? 'on' : ''}`} onClick={() => setCible(s)}>
          <Crest colors={s.couleurs} name={s.club} size={34} {...(s.motif ? { motif: s.motif } : {})} />
          <span><strong>{nomSlot(s)}</strong><small>{s.serie} · {dateCourte(s.date)}</small></span>
        </button>
      ))}
      {cible && (
        <div className="v2-confirm" role="alertdialog" aria-label="Confirmer le remplacement">
          <p>Remplacer <strong>{nomSlot(cible)}</strong> ({dateCourte(cible.date)}) ?</p>
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => setCible(null)}>Non</button>
            <button className="v2-danger" onClick={() => onChoisir(cible.slot)}>Oui, remplacer</button>
          </div>
        </div>
      )}
      <button className="v2-ghost" onClick={onAnnuler}>Annuler</button>
    </div>
  );
}

function ImportButton({ onImport }: { onImport: (p: Partie) => void }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <label className="v2-ghost v2-file">
      Importer une sauvegarde
      <input type="file" accept=".gz,.pfc,application/gzip" onChange={async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try { onImport(await importPartie(f)); } catch (x) { setErr((x as Error).message); }
      }} />
      {err && <small className="v2-err">{err}</small>}
    </label>
  );
}

/* ---------- Accueil ---------- */

function Accueil({ p, onFeuille, go, onChange, onBalade, onSeance, onPhoto, onChercher, onAttendre }: { onChercher: () => void; onAttendre: (date: string) => void; onPhoto: () => void; onBalade: () => void; onSeance: () => void; p: Partie; onFeuille: (m: MatchJoue) => void; go: (m: Menu) => void; onChange: (t?: string) => void }) {
  const next = prochainRendezVous(p);
  const meteo = next ? meteoDu(p, next.date) : null, heure = next ? effetHoraire(p, next.date, next.awayId) : null;
  const series = p.pyramid.series[p.seriesId]!;
  const table = seriesTable(p.pyramid, p.seriesId);
  const idx = table.findIndex((r) => r.clubId === p.clubId);
  const last = p.matchs.at(-1);
  const debut = Math.max(0, Math.min(idx - 2, table.length - 5));
  const prochain = next ? (
    <section className="v2-next">
      <div className="v2-next-head">
        <span>{next.label}{estDerby(p, next.homeId === p.clubId ? next.awayId : next.homeId) && <b className="v2-derby"> · Derby</b>}</span>
        <span>{next.date === p.date ? 'Aujourd’hui' : `Dans ${joursEntre(p.date, next.date)} j · ${dateCourte(next.date)}`}</span>
      </div>
      <div className="v2-versus">
        <ClubBadge p={p} id={next.homeId} />
        <span className="v2-vs">contre</span>
        <ClubBadge p={p} id={next.awayId} />
      </div>
      <p className="v2-next-foot">{next.homeId === p.clubId ? 'À domicile' : 'En déplacement'}{meteo && joursEntre(p.date, next.date) <= 5 ? ` · ${METEO[meteo.type].nom}, ${meteo.temperature} °C` : ''}{heure ? ` · ${HEURES_MATCH[heure.quand].toLowerCase()}` : ''}</p>
      {next.homeId === p.clubId && !next.coupe && next.date > p.date && horairePossible(p)?.adversaire === next.awayId && <button className="v2-ghost" onClick={() => allerA({ quoi: 'horaire' })}>Changer l’heure du match</button>}
      {next.homeId === p.clubId && <PourquoiAffluence p={p} awayId={next.awayId} />}
      <FicheAdversaireVue p={p} advId={next.homeId === p.clubId ? next.awayId : next.homeId} />
    </section>
  ) : (
    <section className="v2-next">
      <div className="v2-next-head"><span>Intersaison</span></div>
      <p className="v2-next-foot">Le calendrier de la saison prochaine sera connu à la reprise. Continuez pour avancer.</p>
    </section>
  );
  const relief = reliefPossible();
  const corps = (
    <div className="v2-accueil">
      <div className="v2-col">
        <VisiteCarte p={p} onChange={onChange} />
        <GuideAccueil p={p} go={go} onChange={onChange} />
        <Programme p={p} go={go} onSeance={onSeance} onPhoto={onPhoto} onChercher={onChercher} />
        <section className="v2-zone v2-zone-decider" aria-label="À décider maintenant">
          <h2 className="v2-zone-titre">À décider maintenant</h2>
          <AFaire p={p} go={go} onChange={onChange} />
          <FileDecisions cle={p.date}>
            {p.comite?.fin && (
              <section className="v2-situation" aria-label="Fin de mandat">
                <small>Fin de mandat</small>
                <h2>Votre mandat est terminé</h2>
                <p>{p.comite.fin.texte} {p.carriere?.offres.length ? 'D’autres clubs vous proposent leur présidence.' : 'La partie reste consultable.'}</p>
              </section>
            )}
            <OffresAccueil p={p} onChange={onChange} />
            <ComiteAttente p={p} onChange={onChange} />
            <DecisionsAccueil p={p} onChange={onChange} />
            <IncidentResponsable p={p} onChange={onChange} />
            <DemandesResponsables p={p} onChange={onChange} />
            <PreparationSaison p={p} go={go} />
          </FileDecisions>
        </section>
        <section className="v2-zone" aria-label="Cette semaine">
          <h2 className="v2-zone-titre">Cette semaine</h2>
          <div className="v2-zone-corps">
            {prochain}
            <RapportLundi p={p} go={() => { demanderOnglet('responsables'); go('club'); }} />
            <Semaine p={p} onAttendre={onAttendre} />
            <SoireesAccueil p={p} onChange={onChange} />
            <TableauPromesses p={p} onChange={onChange} />
            {p.scenario && !p.scenario.fin && <ScenarioCarte p={p} />}
            <DefiSemaine p={p} />
          </div>
        </section>
      </div>
      <div className="v2-col">
        <section className="v2-zone" aria-label="État du club">
          <h2 className="v2-zone-titre">État du club</h2>
          <div className="v2-zone-corps">
            <Card title="Le club" action={<button className="v2-link" onClick={() => go('club')}>Gérer</button>}>
              {!relief && <StadeDessin p={p} compact />}
              <Resume p={p} />
            </Card>
            <Card title="Classement" action={<button className="v2-link" onClick={() => go('competition')}>Tout voir</button>}>
              <TableView p={p} s={series} rows={table.slice(debut, debut + 5)} offset={debut} compact />
            </Card>
          </div>
        </section>
        <section className="v2-zone" aria-label="À lire">
          <h2 className="v2-zone-titre">À lire</h2>
          <div className="v2-zone-corps">
            {last && (
              <Card title="Dernier match" action={<button className="v2-link" onClick={() => onFeuille(last)}>Feuille de match</button>}>
                <ScoreLine p={p} m={last} />
              </Card>
            )}
            <ParoleAccueil p={p} />
            <GazetteVue p={p} />
            <Pli title="Nouvelles du club" resume={p.nouvelles.at(-1)?.texte}>
              <ul className="v2-news">
                {p.nouvelles.slice(-6).reverse().map((n, i) => (
                  <li key={i}><time>{dateCourte(n.date)}</time>{n.texte}</li>
                ))}
              </ul>
            </Pli>
          </div>
        </section>
      </div>
    </div>
  );
  if (!relief) return corps;
  return (
    <div className="relief-page">
      <TeteAccueil p={p} go={go} onBalade={onBalade} onSeance={onSeance} onPhoto={onPhoto} repli={<StadeDessin p={p} compact />} />
      <div className="relief-feuille">{corps}</div>
    </div>
  );
}

function Resume({ p }: { p: Partie }) {
  const v = assurerVie(p);
  return (
    <div className="v2-kpis">
      <div><small>Caisse</small><strong className={!p.bacASable && v.caisse < 0 ? 'neg' : ''}>{p.bacASable ? '∞' : eurosCourts(v.caisse)}</strong></div>
      <div><small>Comité</small><strong>{Math.round(v.comite.confiance)} %</strong></div>
      <div><small>Public</small><strong>{v.derniereAffluence || '—'}</strong></div>
    </div>
  );
}

function ClubBadge({ p, id }: { p: Partie; id: string }) {
  const c = p.pyramid.clubs[id]!;
  const row = seriesTable(p.pyramid, p.seriesId).findIndex((r) => r.clubId === id) + 1;
  return (
    <div className={`v2-badge ${id === p.clubId ? 'me' : ''}`}>
      <Crest colors={c.colors} name={c.short} size={52} motif={identiteDe(p, id).motif} />
      <strong>{c.short}</strong>
      {row > 0 && <small>{row === 1 ? '1er' : `${row}e`}</small>}
    </div>
  );
}

function ScoreLine({ p, m }: { p: Partie; m: MatchJoue }) {
  const h = p.pyramid.clubs[m.homeId]!;
  const a = p.pyramid.clubs[m.awayId]!;
  const mine = m.homeId === p.clubId ? m.result.homeGoals - m.result.awayGoals : m.result.awayGoals - m.result.homeGoals;
  return (
    <div className={`v2-score ${mine > 0 ? 'win' : mine < 0 ? 'loss' : 'draw'}`}>
      <span className="t">{h.short}</span>
      <span className="s">{m.result.homeGoals} – {m.result.awayGoals}</span>
      <span className="t">{a.short}</span>
    </div>
  );
}

/* ---------- Effectif ---------- */

const ORDRE = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];

function Effectif({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const total = p.mode === 'total';
  const [vue, setVue] = useState<'compo' | 'entrainement' | 'vestiaire' | 'joueurs' | 'recrutement' | 'jeunes'>(() => prendreOnglet(total ? 'compo' : 'joueurs', ['recrutement', 'jeunes', 'joueurs', 'vestiaire', 'compo', 'entrainement'])); useEffect(() => suivreOnglet(vue), [vue]);
  const v = !total && (vue === 'compo' || vue === 'entrainement') ? 'joueurs' : vue;
  if (total) {
    const t = assurerTerrain(p);
    if (t.titulaires.filter(Boolean).length === 0) compositionAuto(p);
  }
  const onglets = (total ? [['compo', 'Composition'], ['entrainement', 'Entraînement'], ['vestiaire', 'Vestiaire'], ['joueurs', 'Joueurs'], ['recrutement', 'Recrutement'], ['jeunes', 'Jeunes']] : [['joueurs', 'Joueurs'], ['vestiaire', 'Vestiaire'], ['recrutement', 'Recrutement'], ['jeunes', 'Jeunes']]) as [typeof vue, string][];
  return (
    <div className="v2-stack">
      <div className="v2-seg" role="tablist">
        {onglets.map(([id, l]) => (
          <button key={id} role="tab" aria-selected={v === id} className={v === id ? 'on' : ''} onClick={() => setVue(id)}>{l}</button>
        ))}
      </div>
      {v === 'compo' && <><Composition p={p} onChange={onChange} /><TireursVue p={p} onChange={onChange} /></>}
      {v === 'entrainement' && <Entrainement p={p} onChange={onChange} />}
      {v === 'vestiaire' && <VestiaireRelief p={p} onChange={onChange} repli={<Joueurs p={p} onChange={onChange} />} />}
      {v === 'joueurs' && <BlessuresLongues p={p} onChange={onChange} />}
      {v === 'joueurs' && <Joueurs p={p} onChange={onChange} />}
      {v === 'recrutement' && <Recrutement p={p} onChange={onChange} />}
      {v === 'jeunes' && <EcoleDesJeunes p={p} onChange={onChange} />}
    </div>
  );
}

function Joueurs({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const ve = assurerVestiaire(p);
  const [fiche, setFiche] = useState<string | null>(null);
  const joueurs = monEffectif(p).sort((a, b) => ORDRE.indexOf(a.position) - ORDRE.indexOf(b.position) || playerAbility(b) - playerAbility(a));
  const all = joueurs.map((j) => playerAbility(j));
  const moy = all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
  const annee = Number(p.date.slice(0, 4));
  return (
    <Card title={`Effectif · ${joueurs.length} joueurs`}>
      <p className="v2-muted">{p.mode === 'president' ? 'L’entraîneur choisit l’équipe. Vous pouvez reprendre la main dans Président › Réglages (gestion totale).' : 'Moral, forme et disponibilité de chaque joueur.'}</p>
      <Jauge value={ve.ambiance} label="Ambiance du vestiaire" large />
      <div className="v2-actions">
        <label className="v2-ghost v2-capitaine">Capitaine{' '}
          <select value={ve.capitaine ?? ''} aria-label="Capitaine" onChange={(e) => { choisirCapitaine(p, e.target.value); onChange('Nouveau capitaine désigné.'); }}>
            {!ve.capitaine && <option value="">Aucun</option>}
            {joueurs.map((j) => <option key={j.id} value={j.id}>{j.firstName} {j.lastName}</option>)}
          </select>
        </label>
        {p.mode !== 'total' && gardiensDuClub(p).length > 1 && <button className="v2-ghost" onClick={() => allerA({ quoi: 'gardiens' })}>Les gardiens</button>}
        <button className="v2-ghost" onClick={() => allerA({ quoi: 'travail' })}>Travail en plus · {auTravail(p).length} sur {placesTravail(p)}</button>
      </div>
      <ul className="v2-squad">
        {joueurs.map((j) => {
          const age = annee - Number(j.birthDate.slice(0, 4)) - (p.date.slice(5) < j.birthDate.slice(5) ? 1 : 0);
          return (
            <li key={j.id} className="clic"><button className="v2-ligne" aria-label={`Fiche de ${j.firstName} ${j.lastName}`} onClick={() => setFiche(j.id)}>
              <span className="pos" title={POSTES[j.position]}>{POSTES_COURTS[j.position]}</span>
              <Visage p={p} id={j.id} nom={`${j.firstName} ${j.lastName}`} age={age} genre="player" taille={36} />
              <span className="nm"><span>{j.firstName} {j.lastName}{ve.capitaine === j.id && <b className="v2-cap" title="Capitaine">C</b>}</span><small>{age} ans · {humeur(p, j.id)}</small></span>
              <span className="etat"><Stars value={3 + (playerAbility(j) - moy) * 0.9} />
              <span className="st">
                {j.injuryDays > 0 && <i className="bad" title={`Blessé ${j.injuryDays} j`}>✚ {j.injuryDays} j</i>}
                {j.suspensionMatches > 0 && <i className="bad">Suspendu</i>}
                {j.injuryDays <= 0 && j.suspensionMatches <= 0 && <i className={j.form >= 2 ? 'good' : j.form <= -2 ? 'warn' : ''}>{j.form >= 2 ? 'En forme' : j.form <= -2 ? 'Méforme' : 'Normal'}</i>}
              </span></span>
            </button></li>
          );
        })}
      </ul>
      {fiche && <FicheJoueurSheet p={p} id={fiche} onClose={() => setFiche(null)} onChange={onChange} />}
    </Card>
  );
}

/* ---------- Compétition ---------- */

function Competition({ p, onFeuille, onChange }: { p: Partie; onFeuille: (m: MatchJoue) => void; onChange: (t?: string) => void }) {
  const [vue, setVue] = useState(() => prendreOnglet<'serie' | 'calendrier' | 'coupes' | 'reserve' | 'pyramide'>('serie', ['serie', 'calendrier', 'coupes', 'reserve', 'pyramide']));
  const [sid, setSid] = useState(() => { const s = prendreSerie(); return s && p.pyramid.series[s] ? s : p.seriesId; });
  const s = p.pyramid.series[sid]!;
  return (
    <div className="v2-stack">
      <div className="v2-seg" role="tablist">
        {(['serie', 'calendrier', 'coupes', 'reserve', 'pyramide'] as const).map((v) => (
          <button key={v} role="tab" aria-selected={vue === v} className={vue === v ? 'on' : ''} onClick={() => setVue(v)}>
            {v === 'serie' ? 'Classement' : v === 'calendrier' ? 'Calendrier' : v === 'coupes' ? 'Coupes' : v === 'reserve' ? 'Réserve' : 'Pyramide'}
          </button>
        ))}
      </div>
      {vue === 'serie' && (
        <Card title={s.name} action={sid !== p.seriesId ? <button className="v2-link" onClick={() => setSid(p.seriesId)}>Ma série</button> : undefined}>
          <TableView p={p} s={s} rows={seriesTable(p.pyramid, sid)} offset={0} />
          <p className="v2-legend">{s.level > 1 && <><i className="up" /> Montée</>}{s.level < 9 && <><i className="down" /> Zone de descente</>}</p>
        </Card>
      )}
      {vue === 'serie' && sid === p.seriesId && <Card title="La saison en courbe"><CourbePlace p={p} /></Card>}
      {vue === 'serie' && sid === p.seriesId && (p.monde?.faits.length ?? 0) > 0 && (
        <Card title="Autour de nous">
          <ul className="v2-news">
            {p.monde!.faits.slice(-6).reverse().map((f, i) => <li key={i}><time>{dateCourte(f.date)}</time>{f.texte}</li>)}
          </ul>
        </Card>
      )}
      {vue === 'serie' && (p.monde?.palmares[sid]?.length ?? 0) > 0 && (
        <Card title="Palmarès de la série">
          <ul className="v2-news">
            {p.monde!.palmares[sid]!.map((t) => <li key={t.annee}><time>{t.annee}-{String((t.annee + 1) % 100).padStart(2, '0')}</time>{t.champion === p.clubId ? <strong>{t.nom}</strong> : t.nom}</li>)}
          </ul>
        </Card>
      )}
      {vue === 'calendrier' && <Calendrier p={p} onFeuille={onFeuille} />}
      {vue === 'coupes' && <CoupesVue p={p} onChange={onChange} />}
      {vue === 'reserve' && <ReserveVue p={p} onChange={onChange} />}
      {vue === 'pyramide' && <Pyramide p={p} onPick={(id) => { setSid(id); setVue('serie'); }} />}
    </div>
  );
}

function TableView({ p, s, rows, offset, compact }: { p: Partie; s: PyramidSeries; rows: ReturnType<typeof seriesTable>; offset: number; compact?: boolean }) {
  const n = s.clubIds.length;
  const up = upCount(s);
  const down = s.level >= 9 ? 0 : 2;
  return (
    <table className="v2-table">
      <thead>
        <tr><th>#</th><th className="cl">Club</th><th>J</th>{!compact && <><th>G</th><th>N</th><th>P</th></>}<th>Diff</th><th>Pts</th>{!compact && <th className="fm">Forme</th>}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const pos = offset + i + 1;
          const c = p.pyramid.clubs[r.clubId]!;
          const fil = pos === 6 && !!s.phases;
          const zone = pos <= up ? 'up' : pos > n - down ? 'down' : '';
          return (
            <tr key={r.clubId} className={`${zone} ${r.clubId === p.clubId ? 'me' : ''} ${fil ? 'fil' : ''}`}>
              <td className="ps">{pos}</td>
              <td className="cl"><Crest colors={c.colors} name={c.short} size={16} motif={identiteDe(p, r.clubId).motif} /> {c.short}</td>
              <td>{r.played}</td>
              {!compact && <><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td></>}
              <td>{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td>
              <td className="pt">{r.points}</td>
              {!compact && <td className="fm"><Form form={r.form} /></td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Calendrier({ p, onFeuille }: { p: Partie; onFeuille: (m: MatchJoue) => void }) {
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  const joues = new Map(p.matchs.filter((m) => m.seriesId === p.seriesId).map((m) => [m.round, m]));
  return (
    <Card title="Calendrier du club">
      <ul className="v2-cal">
        {rounds.map((r, k) => {
          const m = r.matches.find((x) => x[0] === p.clubId || x[1] === p.clubId);
          if (!r.matches.length) return <li key={k} className="bye"><time>{dateCourte(r.date)}</time><span>Journée {k + 1} : affiche connue après la 22e</span></li>;
          if (!m) return <li key={k} className="bye"><time>{dateCourte(r.date)}</time><span>Journée {k + 1} : exempt</span></li>;
          const home = m[0] === p.clubId;
          const adv = p.pyramid.clubs[home ? m[1] : m[0]]!;
          const mj = joues.get(k + 1);
          const res = m[2] >= 0 ? (home ? m[2] - m[3] : m[3] - m[2]) : null;
          return (
            <li key={k} className={res === null ? '' : res > 0 ? 'win' : res < 0 ? 'loss' : 'draw'}>
              <time>{dateCourte(mj?.date ?? dateDuMatch(p, k, r.date))}</time>
              <span><small>{home ? 'Dom.' : 'Ext.'}</small> {adv.short}</span>
              {m[2] >= 0 ? (
                <button className="v2-link" disabled={!mj} onClick={() => mj && onFeuille(mj)}>{m[2]} – {m[3]}</button>
              ) : <span className="v2-muted">J{k + 1}</span>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Pyramide({ p, onPick }: { p: Partie; onPick: (id: string) => void }) {
  const byLevel = new Map<number, PyramidSeries[]>();
  for (const s of Object.values(p.pyramid.series)) byLevel.set(s.level, [...(byLevel.get(s.level) ?? []), s]);
  const myLevel = p.pyramid.series[p.seriesId]!.level;
  return (
    <Card title="La pyramide belge">
      <ol className="v2-pyr">
        {[...byLevel.keys()].sort((a, b) => a - b).map((l) => (
          <li key={l} className={l === myLevel ? 'me' : ''}>
            <div className="lvh"><span className="lv">{l}</span><strong>{LEVEL_LABELS[l]}</strong></div>
            <div className="v2-chips">
              {byLevel.get(l)!.sort((a, b) => a.name.localeCompare(b.name)).map((s) => (
                <button key={s.id} className={s.id === p.seriesId ? 'on' : ''} onClick={() => onPick(s.id)}>{s.name}</button>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ---------- Club ---------- */

function ClubScreen({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const c = p.pyramid.clubs[p.clubId]!;
  const s = p.pyramid.series[p.seriesId]!;
  return (
    <div className="v2-stack">
      <section className="v2-identity" style={{ background: `linear-gradient(135deg, ${c.colors[0]}, ${c.colors[1]})` }}>
        <Crest colors={c.colors} name={c.short} size={72} motif={identiteDe(p, p.clubId).motif} />
        <Maillot colors={c.colors} motif={identiteDe(p, p.clubId).maillot} size={64} numero={10} />
        <div>
          <h1>{c.name}</h1>
          <p>{LEVEL_LABELS[s.level]} · {s.name}</p>
        </div>
      </section>
      <ClubVie p={p} onChange={onChange} />
    </div>
  );
}

/* ---------- Président ---------- */

function President({ p, slot, direct, setDirect, onChange, onQuit, go }: { go: (m: Menu) => void; p: Partie; slot: SlotId; direct: boolean; setDirect: (v: boolean) => void; onChange: (t?: string) => void; onQuit: () => void }) {
  const [onglet, setOnglet] = useState(() => prendreOnglet<'vous' | 'club' | 'defis' | 'reglages'>('vous', ['vous', 'club', 'defis', 'reglages']));
  const [confirm, setConfirm] = useState(false);
  const [nom, setNom] = useState<string | null>(null);
  useEffect(() => { void listSlots().then((l) => setNom(l.find((x) => x.slot === slot)?.nom ?? '')); }, [slot]);
  return (
    <div className="v2-stack">
      <div className="v2-seg" role="tablist" aria-label="Président">
        {([['vous', 'Vous'], ['club', 'Communication'], ['defis', 'Défis'], ['reglages', 'Réglages']] as const).map(([id, l]) => (
          <button key={id} role="tab" aria-selected={onglet === id} className={onglet === id ? 'on' : ''} onClick={() => setOnglet(id)}>{l}</button>
        ))}
      </div>
      {onglet === 'vous' && (<>
      <Card title={`${p.president.titre} ${p.president.nom}`}>
        <BureauRelief p={p} onChange={onChange} go={go} repli={<BureauDessin p={p} />} />
        <p className="v2-muted"><strong>{bureauDe(p).nom}</strong> · {p.historique.length} saison{p.historique.length > 1 ? 's' : ''} terminée{p.historique.length > 1 ? 's' : ''}{p.bacASable ? ' · mode bac à sable' : ''}{p.realisme ? ' · mode réalisme total' : ''}</p>
        <VousVue p={p} onChange={onChange} />
      </Card>
      <PresidenceVue p={p} onChange={onChange} partie="vous" />
      <ConsignesVue p={p} onChange={onChange} />
      <CarriereVue p={p} onChange={onChange} />
      </>)}
      {onglet === 'club' && (<>
        <PresidenceVue p={p} onChange={onChange} partie="membres" />
        <ReseauVue p={p} onChange={onChange} />
      </>)}
      {onglet === 'defis' && (<>
        <DefisVue p={p} />
        <SaisonsPassees p={p} />
      </>)}
      {onglet === 'reglages' && (<>
      <Card title="Votre rôle">
        <div className="v2-choice">
          <button className={p.mode === 'president' ? 'on' : ''} onClick={() => { if (p.mode !== 'president') { changerMode(p, 'president'); onChange(); } }}>
            <strong>Président seul</strong><small>L’entraîneur gère le terrain.</small>
          </button>
          <button className={p.mode === 'total' ? 'on' : ''} onClick={() => { if (p.mode !== 'total') { changerMode(p, 'total'); onChange(); } }}>
            <strong>Gestion totale</strong><small>Vous gérez aussi le terrain.</small>
          </button>
        </div>
      </Card>
      <Card title="Écusson et maillot">
        <p className="v2-muted">Le maillot peut changer chaque saison ; l’écusson, c’est l’histoire du club.</p>
        <div className="v2-seg" role="radiogroup" aria-label="Motif de l’écusson">
          {(Object.keys(MOTIFS_ECUSSON) as MotifEcusson[]).map((m) => (
            <button key={m} role="radio" aria-checked={identiteDe(p, p.clubId).motif === m} className={identiteDe(p, p.clubId).motif === m ? 'on' : ''} onClick={() => { p.identite = { ...identiteDe(p, p.clubId), motif: m }; onChange(); }}>{MOTIFS_ECUSSON[m]}</button>
          ))}
        </div>
        <div className="v2-seg" role="radiogroup" aria-label="Motif du maillot">
          {(Object.keys(MOTIFS_MAILLOT) as MotifMaillot[]).map((m) => (
            <button key={m} role="radio" aria-checked={identiteDe(p, p.clubId).maillot === m} className={identiteDe(p, p.clubId).maillot === m ? 'on' : ''} onClick={() => { p.identite = { ...identiteDe(p, p.clubId), maillot: m }; onChange(); }}>{MOTIFS_MAILLOT[m]}</button>
          ))}
        </div>
      </Card>
      <Affichage p={p} />
      <MiseAJour />
      <Card title="Premiers pas">
        <p className="v2-muted">Le guide des trois premières semaines montre une découverte à la fois sur l’accueil.</p>
        <button className="v2-ghost" onClick={() => { masquerGuide(p, !(p.guide && !p.guide.masque)); onChange(); }}>{p.guide && !p.guide.masque ? 'Masquer le guide' : 'Afficher le guide'}</button>
      </Card>
      <Card title="Matchs du club">
        <div className="v2-seg" role="radiogroup" aria-label="Affichage des matchs">
          <button role="radio" aria-checked={direct} className={direct ? 'on' : ''} onClick={() => setDirect(true)}>En direct</button>
          <button role="radio" aria-checked={!direct} className={!direct ? 'on' : ''} onClick={() => setDirect(false)}>Résultat direct</button>
        </div>
      </Card>
      <Card title="Sauvegarde">
        <p className="v2-muted">Enregistrée automatiquement à chaque Continuer (emplacement {slot}). Exportez de temps en temps une copie sur l’appareil.</p>
        {nom !== null && (
          <label className="v2-field">
            <span>Nom de la sauvegarde</span>
            <input value={nom} maxLength={40} placeholder={p.pyramid.clubs[p.clubId]!.name} onChange={(e) => setNom(e.target.value)} onBlur={() => void renommerSlot(slot, nom)} />
          </label>
        )}
        <div className="v2-actions">
          <button className="v2-ghost" onClick={async () => {
            const blob = await exportPartie(p);
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `president-fc-${p.clubId}-${p.date}.pfc`;
            a.click();
            URL.revokeObjectURL(a.href);
          }}>Exporter</button>
          <button className="v2-ghost" onClick={onQuit}>Changer de partie</button>
        </div>
        {!confirm ? (
          <button className="v2-danger" onClick={() => setConfirm(true)}>Supprimer cette partie</button>
        ) : (
          <div className="v2-actions">
            <span>Supprimer cette partie ? Elle restera récupérable comme copie de secours jusqu’au prochain remplacement.</span>
            <button className="v2-ghost" onClick={() => setConfirm(false)}>Non</button>
            <button className="v2-danger" onClick={async () => { await deleteSlot(slot); onQuit(); }}>Oui, supprimer</button>
          </div>
        )}
      </Card>
      </>)}
    </div>
  );
}

function Affichage({ p }: { p: Partie }) {
  const [r, setR] = useState<Reglages>(lireReglages);
  const maj = (x: Partial<Reglages>) => { const n = { ...r, ...x }; setR(n); ecrireReglages(n); };
  return (
    <Card title="Affichage">
      <div className="v2-seg" role="radiogroup" aria-label="Taille du texte">
        {([[1, 'Texte normal'], [1.15, 'Grand'], [1.3, 'Très grand']] as [Reglages['texte'], string][]).map(([t, l]) => (
          <button key={t} role="radio" aria-checked={r.texte === t} className={r.texte === t ? 'on' : ''} onClick={() => maj({ texte: t })}>{l}</button>
        ))}
      </div>
      <label className="v2-toggle"><input type="checkbox" checked={r.contraste} onChange={(e) => maj({ contraste: e.target.checked })} /><span><strong>Contraste renforcé</strong><small>Textes secondaires plus foncés, bordures plus nettes.</small></span></label>
      <p className="v2-muted">Monde en relief (stade, vestiaire, pièces du club, région, match)</p>
      <div className="v2-seg" role="radiogroup" aria-label="Monde en relief">
        {([['auto', 'Automatique'], ['leger', 'Allégé'], ['non', 'Dessins']] as [Reglages['relief'], string][]).map(([t, l]) => <button key={t} role="radio" aria-checked={r.relief === t} className={r.relief === t ? 'on' : ''} onClick={() => maj({ relief: t })}>{l}</button>)}
      </div>
      {r.relief === 'auto' && <EssaiRelief p={p} />}
      <label className="v2-toggle"><input type="checkbox" checked={r.moments} onChange={(e) => maj({ moments: e.target.checked })} /><span><strong>Moments forts</strong><small>Présentation des recrues, inaugurations et fêtes en plein écran.</small></span></label>
      {vibrationPossible() && <><p className="v2-muted">Vibrations (but, poteau, signature, téléphone)</p>
      <div className="v2-seg" role="radiogroup" aria-label="Vibrations">
        {([[0, 'Aucune'], [1, 'Douces'], [2, 'Franches']] as [Reglages['vibre'], string][]).map(([t, l]) => <button key={t} role="radio" aria-checked={r.vibre === t} className={r.vibre === t ? 'on' : ''} onClick={() => { maj({ vibre: t }); vibrer('but', t); }}>{l}</button>)}
      </div></>}
      <label className="v2-toggle"><input type="checkbox" checked={r.calme} onChange={(e) => maj({ calme: e.target.checked })} /><span><strong>Réduire les animations</strong><small>Pas de mouvements ni d’effets, y compris pendant le direct.</small></span></label>
    </Card>
  );
}

/* ---------- Feuille de match ---------- */

function FeuilleMatch({ p, m, onClose, onApres }: { p: Partie; m: MatchJoue; onClose: () => void; onApres: (t: string) => void }) {
  const apres = p.mode === 'total' && !!p.terrain?.apresEnAttente && p.matchs.at(-1) === m;
  const h = p.pyramid.clubs[m.homeId]!;
  const a = p.pyramid.clubs[m.awayId]!;
  const nom = (id: string) => { const j = p.players[id]; return j ? `${j.firstName[0]}. ${j.lastName}` : 'un joueur'; };
  const ev = m.result.events.filter((e) => e.type === 'goal' || e.type === 'red' || e.type === 'injury' || e.type === 'yellow' || e.type === 'sub');
  const st = m.result.stats;
  const grosses = (side: 'home' | 'away') => m.result.events.filter((e) => (e.type === 'goal' || e.type === 'shot') && e.side === side && e.xg >= 0.3).length;
  const nosLignes = m.result.players.filter((l) => l.side === (m.homeId === p.clubId ? 'home' : 'away') && l.minutes > 0)
    .sort((x, y) => Number(!!y.started) - Number(!!x.started) || y.minutes - x.minutes);
  const sifflet = arbitreDuMatch(p, m);
  const homme = [...m.result.players].filter((l) => l.minutes >= 30).sort((x, y) => y.rating - x.rating)[0];
  return (
    <div className="v2-modal" role="dialog" aria-modal="true" aria-label="Feuille de match" onClick={onClose}>
      <div className="v2-sheet v2-feuille" ref={(el) => el?.focus({ preventScroll: true })} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="v2-sheet-score">
          <div><Crest colors={h.colors} name={h.short} size={48} motif={identiteDe(p, m.homeId).motif} /><strong>{h.short}</strong></div>
          <span className="s">{m.result.homeGoals} – {m.result.awayGoals}</span>
          <div><Crest colors={a.colors} name={a.short} size={48} motif={identiteDe(p, m.awayId).motif} /><strong>{a.short}</strong></div>
        </div>
        {m.result.penalties && <p className="center"><strong>{m.result.penalties.home} – {m.result.penalties.away} aux tirs au but</strong></p>}
        {m.tapis && <p className="center"><strong>{m.tapis[0]} – {m.tapis[1]} sur tapis vert</strong></p>}
        <p className="v2-muted center">{nomCompetition(p, m)} · {tourOuJournee(p, m)} · {dateCourte(m.date)}</p>
        <p className="v2-muted center">Au sifflet : {sifflet.nom} ({STYLES_ARBITRE[sifflet.style].nom.toLowerCase()})</p>
        <ul className="v2-events">
          {ev.map((e, i) => (
            <li key={i} className={e.side}>
              <span className="mn">{e.minute}'</span>
              <span>
                {e.type === 'goal' && <>⚽ {nom(e.playerId)}{e.assistId ? <small className="v2-muted"> (passe de {nom(e.assistId)})</small> : null}</>}
                {e.type === 'yellow' && <>🟨 {nom(e.playerId)}</>}
                {e.type === 'red' && <>🟥 {nom(e.playerId)}{e.secondYellow ? ' (deuxième jaune)' : ''}</>}
                {e.type === 'injury' && <>✚ {nom(e.playerId)} blessé{e.days > 0 ? ` (${e.days} j)` : ''}</>}
                {e.type === 'sub' && <span className="v2-muted">⇄ {nom(e.onId)} pour {nom(e.offId)}</span>}
              </span>
            </li>
          ))}
          {ev.length === 0 && <li className="v2-muted center">Rien à signaler.</li>}
        </ul>
        <dl className="v2-stats">
          {([
            ['Possession', `${st.home.possession} %`, `${st.away.possession} %`],
            ['Tirs', st.home.shots, st.away.shots],
            ['Cadrés', st.home.shotsOnTarget, st.away.shotsOnTarget],
            ['Grosses occasions', grosses('home'), grosses('away')],
            ['Cartons jaunes', st.home.yellowCards, st.away.yellowCards],
            ['Cartons rouges', st.home.redCards, st.away.redCards],
          ] as const).map(([k, x, y]) => (
            <div key={k}><dd>{x}</dd><dt>{k}</dt><dd>{y}</dd></div>
          ))}
        </dl>
        {homme && <p className="v2-muted center">Homme du match : <strong>{nom(homme.playerId)}</strong> ({p.pyramid.clubs[homme.side === 'home' ? m.homeId : m.awayId]?.short}, {homme.rating.toFixed(1).replace('.', ',')})</p>}
        {nosLignes.length > 0 && (
          <details className="v2-notes">
            <summary>Notes de nos joueurs</summary>
            <ul>
              {nosLignes.map((l) => (
                <li key={l.playerId}>
                  <span>{nom(l.playerId)}<small className="v2-muted"> · {l.minutes}'{l.started ? '' : ' (entré)'}{l.goals ? ` · ${l.goals} but${l.goals > 1 ? 's' : ''}` : ''}{l.assists ? ` · ${l.assists} passe${l.assists > 1 ? 's' : ''}` : ''}</small></span>
                  <b className={l.rating >= 7 ? 'bien' : l.rating < 5.8 ? 'mal' : ''}>{l.rating.toFixed(1).replace('.', ',')}</b>
                </li>
              ))}
            </ul>
          </details>
        )}
        {apres && <CauserieApresMatch p={p} m={m} onDone={(t) => { onApres(t); onClose(); }} />}
        {p.matchs.at(-1) === m && equipeAuBar(p) && <button className="v2-ghost" onClick={() => { onClose(); allerA({ quoi: 'bar' }); }}>Voir qui est au bar</button>}
        <button className="v2-primary" onClick={onClose}>Fermer</button>
      </div>
    </div>
  );
}

function tourOuJournee(p: Partie, m: MatchJoue): string {
  if (m.seriesId.startsWith('europe:')) {
    const e = p.europe?.matchs.find((x) => x.date === m.date);
    return e ? libelleEurope(p, e) : 'coupe d’Europe';
  }
  if (!m.seriesId.startsWith('coupe:')) return `journée ${m.round}`;
  const c = p.coupes?.liste.find((x) => `coupe:${x.id}` === m.seriesId);
  const k = p.matchs.filter((x) => x.seriesId === m.seriesId).indexOf(m);
  return c?.parcours[k]?.tour ?? (c ? nomTour(c, m.round - 1) : `tour ${m.round}`);
}

function AFaire({ p, go, onChange }: { p: Partie; go: (m: Menu) => void; onChange: (t?: string) => void }) {
  const a = alertes(p);
  if (!a.length) return null;
  return (
    <Card title={`À faire · ${a.length}`}>
      <ul className="v2-afaire">
        {a.slice(0, 4).map((x, i) => (
          <li key={i} className={x.grave ? 'grave' : ''}>
            <button className="v2-link" onClick={() => { demanderOnglet(x.onglet); go(x.menu); }}>{x.texte}</button>
            {!x.grave && <button className="v2-mini" aria-label={`Plus tard : ${x.texte}`} onClick={() => { reporterAlerte(p, x.texte); onChange('Noté : on vous le rappelle dans deux semaines si rien n’a changé.'); }}>Plus tard</button>}
          </li>
        ))}
      </ul>
      {a.length > 4 && <p className="v2-muted">{a.length - 4 === 1 ? 'Un autre point suivra' : `${a.length - 4} autres points suivront`} une fois ceux-ci réglés.</p>}
    </Card>
  );
}

/** Les décisions du moment. Sur téléphone, deux à la fois ; les suivantes se montrent à la demande. */
function FileDecisions({ cle, children }: { cle: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  const [tout, setTout] = useState(false);
  useEffect(() => setTout(false), [cle]);
  // Beaucoup de cartes ne s'affichent que si elles ont quelque chose à dire : on compte ce qui est vraiment là.
  useLayoutEffect(() => { const k = ref.current?.childElementCount ?? 0; if (k !== n) setN(k); });
  const reste = n - 2;
  return (
    <>
      <div ref={ref} className={`v2-zone-corps ${tout ? '' : 'v2-limite'}`}>{children}</div>
      {!tout && reste > 0 && <button className="v2-ghost v2-voir-suite" onClick={() => setTout(true)}>{reste === 1 ? 'Voir l’autre sujet' : `Voir les ${reste} autres sujets`}</button>}
    </>
  );
}

function Semaine({ p, onAttendre }: { p: Partie; onAttendre: (date: string) => void }) {
  // Les entraînements tiennent en une ligne ; le reste se lit jour par jour. Ce qui se vit un autre jour que le match se touche.
  const semaine = agendaSemaine(p), invites = invitationsSemaine(p);
  const soirs = semaine.filter((j) => j.evenements.includes('Entraînement')).map((j) => nomJour(j.date).replace('.', ''));
  const jours = semaine.map((j) => ({ ...j, evenements: j.evenements.filter((e) => e !== 'Entraînement'), ici: invites.filter((x) => x.date === j.date) })).filter((j) => j.evenements.length > 0 || j.ici.length > 0);
  if (!jours.length && !soirs.length) return null;
  return (
    <Card title="Cette semaine">
      <ol className="v2-semaine">
        {jours.map((j) => (
          <li key={j.date} className={j.evenements.some((e) => /^Match|^Derby|Coupe|Amical/.test(e)) ? 'match' : ''}>
            <time>{nomJour(j.date)} {j.date.slice(8, 10)}</time>
            <span>{[...j.evenements, ...j.ici.map((x) => x.nom)].join(' · ')}</span>
            <small>{j.meteo}</small>
            {j.ici.length > 0 && <button className="v2-ghost" aria-label={`Aller au ${nomJour(j.date)} ${j.date.slice(8, 10)} : ${j.ici.map((x) => x.nom).join(', ')}`} onClick={() => onAttendre(j.date)}>Y être</button>}
          </li>
        ))}
      </ol>
      {soirs.length > 0 && <p className="v2-muted">Entraînement{soirs.length > 1 ? 's' : ''} : {soirs.join(', ')}.</p>}
    </Card>
  );
}
