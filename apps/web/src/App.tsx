import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, Icon, Ticker, clubAccent, compactEuros } from './ui.tsx';
import { ClubTiles, type ClubTabId } from './clubTiles.tsx';
import {
  advance,
  closeSeason,
  decide,
  dismiss,
  makeOffer,
  pendingProposals,
  liveOffered,
  updateMandate,
  cents,
  requestFunding,
  adviseOffer,
  setAcademyBudget,
  answerInterview,
  giveFreeInterview,
  lunchWith,
  doActivity,
  chooseDilemma,
  reactAfterMatch,
  type PostMatchOption,
  answerRequest,
  meetingRequests,
  answerSurprise,
  dismissMonthly,
  setDepartment,
  signSolar,
  startProject,
  setProjectUpkeep,
  answerApproach,
  setTransferListed,
  setInvolvement,
  launchStadium,
  abandonStadium,
  type FundingPurpose,
  offerForPlayer,
  releaseOwnPlayer,
  renewPlayer,
  setBudget,
  setTicketPrices,
  type DecisionInput,
  type Mandate,
  type StaffRole,
  type AdvanceMode,
  type AdvanceReport,
  type Career,
  type SeasonSummary,
  isOwnerMode,
  capitalIncrease,
  lendToClub,
  requestRepayment,
  guaranteeBankLoan,
  payDividend,
  buyShares,
  acceptInvestorOffer,
  putClubForSale,
  createHolding,
  fundHolding,
  holdingPayOut,
  buyAnotherClub,
  transmitToChild,
  rejectInvestorOffer,
  buyAsset,
  sellAsset,
  borrow,
  repayPersonalLoan,
  bindWorld,
} from '@president-fc/engine';
import { MatchReport } from './MatchReport.tsx';
import { Matchday } from './p5/Matchday.tsx';
import { RecruitDossierSheet } from './p5/RecruitDossier.tsx';
import { SaleDossierSheet } from './p5/SaleDossier.tsx';
import { FinanceDesk } from './p5/FinanceDesk.tsx';
import { StadiumLife } from './p5/StadiumLife.tsx';
import { AssociationPanel } from './p5/AssociationPanel.tsx';
import { CampusPanel, KitsPanel } from './p5/Campus.tsx';
import { GazettePanel } from './p5/Gazette.tsx';
import { OwnerDesk } from './p5/OwnerDesk.tsx';
import { RaceView } from './p5/RaceView.tsx';
import { ClubModelsPanel } from './p5/ClubModels.tsx';
import { AlumniBoard, DivisionHistory, RivalsRoom } from './scene/WorldPlace.tsx';
import { BoardroomSheet } from './p5/Boardroom.tsx';
import { NewGame } from './NewGame.tsx';
import { CalendarScreen, ClubScreen, HomeScreen, InboxScreen, SeasonEndScreen, StandingsScreen, type Tab } from './screens.tsx';
import {
  activeSlotId, canShareFiles, createRestorePoint, deleteSlot, exportCareer, importCareerFile, listRestorePoints, listSlots, loadSlot,
  migrateLegacySave, newSlotId, requestPersistence, restorePoint, saveCareer,
  type RestorePoint, type SlotMeta, type StorageStatus,
} from './storage.ts';
import { SavesMenu } from './SavesMenu.tsx';
import { longDate, monthLabel } from './format.ts';
import { FinancesScreen, MercatoScreen, PlayerSheet, TargetSheet } from './financeScreens.tsx';
import { ImageScreen, StadiumScreen } from './stadiumScreens.tsx';
import { CareerEndedScreen, OwnerScreen } from './ownerScreens.tsx';
import { PropertyScreen, WealthScreen } from './propertyScreens.tsx';
import { AcademyCard } from './academyScreens.tsx';
import { SportSquad } from './p5/SportSquad.tsx';
import { LicenceDesk } from './p5/LicenceDesk.tsx';
import { AcademyBoard, PressRoom, SupportersLocal, TrainingGround } from './scene/Grounds.tsx';
import { PressCard, RelationsCard } from './pressScreens.tsx';
import { AgendaScreen, AgendaStrip } from './agendaScreens.tsx';
import { TodayPanel } from './dilemmaScreens.tsx';
import { MonthlyRecapSheet } from './monthlyScreens.tsx';
import { SurpriseSheet } from './surpriseScreens.tsx';
import { AdminCard } from './adminScreens.tsx';
import { SolarCard } from './solarScreens.tsx';
import { TerritoryScreen } from './territoryScreens.tsx';
import { ClubBook, ReviewCard } from './presidencyScreens.tsx';
import { CommitmentsCard } from './commitmentScreens.tsx';
import { BriefingCard } from './briefingScreens.tsx';
import { uiMode, setUiMode, type UiMode } from './p5/flag.ts';
import { PlaceHeader, PlaceNav, placeById, placeOfSection, type PlaceId, type SectionId } from './p5/places.tsx';
import { CommandCenter } from './p5/CommandCenter.tsx';
import { AgentSheet } from './p5/AgentSheet.tsx';
import type { AgentKind } from '@president-fc/engine';
import { AuditScreen, MandatesScreen, MarketSheet, ProposalSheet, StaffScreen, StaffSheet } from './staffScreens.tsx';

type ClubTab = 'squad' | 'mercato' | 'finances' | 'stadium' | 'campus' | 'image' | 'gazette' | 'owner' | 'wealth' | 'territory' | 'staff' | 'mandates' | 'audit' | 'rivals' | 'alumni' | 'history' | 'press';

type Status = 'loading' | 'new' | 'game';

/** Avance par petits morceaux pour laisser l'écran respirer pendant les longues simulations. */
async function advanceInChunks(career: Career, mode: AdvanceMode, onTick: () => void): Promise<AdvanceReport> {
  const total: AdvanceReport = { days: 0, myResults: [], stoppedBecause: 'done' };
  for (;;) {
    const r = advance(career, { ...mode, stopOnDilemma: true }, mode.kind === 'day' ? 1 : 10);
    total.days += r.days;
    total.myResults.push(...r.myResults);
    total.stoppedBecause = r.stoppedBecause;
    if (r.stoppedBecause !== 'done' || r.days === 0 || mode.kind === 'day') break;
    if (mode.kind === 'date' && career.world.currentDate >= mode.date) break;
    onTick();
    await new Promise((res) => setTimeout(res, 0));
  }
  return total;
}

export function App() {
  const [status, setStatus] = useState<Status>('loading');
  const [career, setCareer] = useState<Career | null>(null);
  const [, setVersion] = useState(0);
  const [tab, setTab] = useState<Tab>('home');
  const [busy, setBusy] = useState<string | null>(null);
  const [openMatch, setOpenMatch] = useState<string | null>(null);
  const [liveMatch, setLiveMatch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<SeasonSummary | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [slots, setSlots] = useState<SlotMeta[]>([]);
  const [points, setPoints] = useState<RestorePoint[]>([]);
  const [storage, setStorage] = useState<StorageStatus | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Les écritures sont faites l'une après l'autre, dans l'ordre des actions. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const lastPointMonth = useRef<string | null>(null);
  const refresh = () => setVersion((v) => v + 1);
  const serial = <T,>(job: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(job, job);
    queue.current = next.catch(() => undefined);
    return next;
  };
  const errText = (e: unknown) => String(e instanceof Error ? e.message : e);

  const reloadLists = useCallback(async (slot: string | null) => {
    try {
      setSlots(await listSlots());
      const pts = slot ? await listRestorePoints(slot) : [];
      setPoints(pts);
      lastPointMonth.current = pts[0]?.gameDate.slice(0, 7) ?? null;
    } catch {
      /* listes indisponibles : sans gravité */
    }
  }, []);

  const openSlot = useCallback(async (id: string) => {
    const rec = await loadSlot(id);
    setCareer(rec.career);
    setSlotId(id);
    setSavedAt(rec.savedAt);
    setLastSummary(null);
    setTab('home');
    setStatus('game');
    if (rec.recoveredFrom) {
      setError(`La dernière sauvegarde était endommagée. La partie a été reprise au point « ${rec.recoveredFrom.label} » (${longDate(rec.recoveredFrom.gameDate)}).`);
    }
    await reloadLists(id);
  }, [reloadLists]);

  useEffect(() => {
    (async () => {
      let id = await activeSlotId();
      if (!id) id = await migrateLegacySave();
      if (id) await openSlot(id);
      else {
        await reloadLists(null);
        setStatus('new');
      }
    })().catch(async (e: unknown) => {
      setError(`Impossible de lire la sauvegarde : ${errText(e)}`);
      await reloadLists(null);
      setStatus('new');
    });
    void requestPersistence().then(setStorage);
  }, [openSlot, reloadLists]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  /** Enregistre la partie ; avec `point`, garde aussi un point de restauration de l'état enregistré. */
  const persist = (c: Career, point?: string, slot: string | null = slotId) =>
    serial(async () => {
      if (!slot) return;
      try {
        const meta = await saveCareer(slot, c);
        setSavedAt(meta.savedAt);
        if (point) {
          await createRestorePoint(slot, point);
          lastPointMonth.current = c.world.currentDate.slice(0, 7);
          setPoints(await listRestorePoints(slot));
        }
      } catch (e) {
        setError(`La sauvegarde a échoué : ${errText(e)}`);
      }
    });

  /** Point de restauration de l'état actuel, avant une opération importante. */
  const checkpoint = (label: string) =>
    serial(async () => {
      if (!slotId) return;
      try {
        await createRestorePoint(slotId, `Avant : ${label}`);
        setPoints(await listRestorePoints(slotId));
      } catch {
        /* le point est un filet de sécurité : son échec ne bloque pas l'action */
      }
    });

  const startCareer = async (c: Career) => {
    const id = newSlotId();
    setCareer(c);
    setSlotId(id);
    setTab('home');
    setCreating(false);
    setLastSummary(null);
    setStatus('game');
    setPoints([]);
    lastPointMonth.current = null;
    await persist(c, 'Début de la partie', id);
    await reloadLists(id);
  };

  const onAdvance = async (mode: AdvanceMode) => {
    if (!career || busy) return;
    setBusy('Simulation en cours…');
    await new Promise((r) => setTimeout(r, 20));
    try {
      const r = await advanceInChunks(career, mode, () => {
        setBusy(`Simulation… ${longDate(career.world.currentDate)}`);
      });
      refresh();
      const month = career.world.currentDate.slice(0, 7);
      const lastMine = r.myResults.at(-1);
      const point = lastMine
        ? `Après ${career.world.clubs[lastMine.homeId]!.shortName} – ${career.world.clubs[lastMine.awayId]!.shortName}`
        : month !== lastPointMonth.current ? `Début de ${monthLabel(`${month}-01`).toLowerCase()}` : undefined;
      await persist(career, point);
      if (r.stoppedBecause === 'season-end') setTab('bilan');
      // Au réglage « stratège », le direct n'est proposé que pour un match à enjeu ; sinon, le rapport directement.
      else if (r.myResults.length === 1 && mode.kind === 'next-match') { setLiveMatch(liveOffered(career, r.myResults[0]!)); setOpenMatch(r.myResults[0]!.id); }
      else if (r.myResults.length > 0) setToast(`${r.myResults.length} match(s) joué(s) en ${r.days} jour(s)`);
      else if (r.stoppedBecause === 'surprise') { /* la fenêtre de l'imprévu s'ouvre d'elle-même */ }
      else if (r.stoppedBecause === 'dossier') { setTab('home'); setToast('Un nouveau dossier est arrivé sur votre bureau.'); window.scrollTo?.({ top: 0, behavior: 'smooth' }); }
      else if (r.stoppedBecause === 'dilemma') { setTab('home'); setToast('Avant le prochain match, une décision vous attend dans le bureau.'); window.scrollTo?.({ top: 0, behavior: 'smooth' }); }
      else if (r.stoppedBecause === 'decision') {
        const first = pendingProposals(career)[0];
        if (first) setProposal(first.id);
        else setToast('Une décision vous attend');
      }
    } catch (e) {
      setError(`Erreur de simulation : ${String(e instanceof Error ? e.message : e)}`);
    } finally {
      setBusy(null);
    }
  };

  const onCloseSeason = async () => {
    if (!career) return;
    setBusy('Intersaison…');
    await checkpoint(`fin de la saison ${career.season.year}-${String((career.season.year + 1) % 100).padStart(2, '0')}`);
    await new Promise((r) => setTimeout(r, 20));
    try {
      const summary = closeSeason(career);
      setLastSummary(summary);
      refresh();
      await persist(career, 'Nouvelle saison');
      setToast('Nouvelle saison prête');
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(null);
    }
  };

  const [clubTab, setClubTab] = useState<ClubTab>('squad');
  const [squadView, setSquadView] = useState<'cards' | 'table'>('cards');
  const [calView, setCalView] = useState<'matches' | 'agenda'>('matches');
  const [staffSheet, setStaffSheet] = useState<string | null>(null);
  const [marketRole, setMarketRole] = useState<StaffRole | null>(null);
  const [proposal, setProposal] = useState<string | null>(null);
  const [boardroom, setBoardroom] = useState(false);
  const [playerSheet, setPlayerSheet] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [ui, setUi] = useState<UiMode>(uiMode);
  const [agent, setAgent] = useState<AgentKind | null>(null);
  const p5 = ui !== 'classic';
  /** Phase 5 : un écran existant (section) est rangé dans un lieu ; ouvrir une section règle les onglets existants. */
  const goSection = (sct: SectionId) => {
    if (sct === 'home' || sct === 'inbox' || sct === 'standings') setTab(sct);
    else if (sct === 'agenda' || sct === 'calendar') { setTab('calendar'); setCalView(sct === 'agenda' ? 'agenda' : 'matches'); }
    else { setClubTab(sct); setTab('club'); }
    window.scrollTo(0, 0);
  };
  const lastSection = useRef<Partial<Record<PlaceId, SectionId>>>({});
  const goPlace = (pl: PlaceId, sct?: SectionId) => goSection(sct ?? lastSection.current[pl] ?? placeById(pl).sections[0]!.id);
  const section: SectionId = tab === 'club' ? clubTab : tab === 'calendar' ? (calView === 'agenda' ? 'agenda' : 'calendar') : tab === 'bilan' ? 'home' : tab;
  const place = placeOfSection(section);
  lastSection.current[place.id] = section;

  /**
   * Exécute une action du président, puis rafraîchit et sauvegarde.
   * Avec `major`, un point de restauration est pris juste avant.
   */
  const act = async (fn: (c: Career) => string, major?: string) => {
    if (!career) return;
    if (major) await checkpoint(major);
    try {
      setToast(fn(career));
      refresh();
      void persist(career);
    } catch (e) {
      setError(errText(e));
    }
  };
  const onReact = (fixtureId: string, optionId: PostMatchOption['id']) => { let out: string | undefined; void act((c) => (out = reactAfterMatch(c, fixtureId, optionId))); return out; };
  const onDecide = (id: string, input: DecisionInput) => {
    void act((c) => decide(c, id, input));
    setProposal(null);
  };
  const onDismiss = (role: StaffRole) => {
    void act((c) => dismiss(c, role), 'licenciement');
    setStaffSheet(null);
  };
  const onOffer = (staffId: string, wage: number, years: number) => {
    void act((c) => makeOffer(c, staffId, cents(wage), years).message, 'offre à un membre du staff');
    setStaffSheet(null);
    setMarketRole(null);
  };
  const onUpdateMandate = (id: string, patch: Partial<Pick<Mandate, 'active' | 'autonomy' | 'expires'>> & { limits?: Partial<Mandate['limits']> }) => {
    void act((c) => {
      updateMandate(c, id, patch);
      return 'Mandat mis à jour';
    });
  };

  const onPlayerOffer = (playerId: string, fee: number, wage: number, years: number) => {
    const pl = career?.world.players[playerId];
    const name = pl ? `${pl.firstName} ${pl.lastName}` : undefined;
    void act((c) => offerForPlayer(c, playerId, cents(fee), cents(wage), years).message, `offre pour ${name ?? 'un joueur'}`);
    setTarget(null);
  };
  const onRenewPlayer = (playerId: string, wage: number, years: number) => {
    void act((c) => renewPlayer(c, playerId, cents(wage), years).message);
    setPlayerSheet(null);
  };
  const onReleasePlayer = (playerId: string) => {
    const pl = career?.world.players[playerId];
    const name = pl ? `${pl.firstName} ${pl.lastName}` : undefined;
    void act((c) => releaseOwnPlayer(c, playerId), `fin de contrat de ${name ?? 'un joueur'}`);
    setPlayerSheet(null);
  };

  const onRead = (id: string | 'all') => {
    if (!career) return;
    for (const m of career.inbox) if (id === 'all' || m.id === id) m.read = true;
    refresh();
    void persist(career);
  };

  const onImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const c = await importCareerFile(file);
      setMenu(false);
      await startCareer(c);
      setToast('Sauvegarde importée : elle s’ajoute à vos parties');
    } catch (e) {
      setError(errText(e));
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const onResume = async (id: string) => {
    if (id === slotId) return;
    setMenu(false);
    setCreating(false);
    setBusy('Chargement de la partie…');
    try {
      await queue.current;
      await openSlot(id);
    } catch (e) {
      setError(`Impossible d’ouvrir cette partie : ${errText(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const onDeleteSlot = async (slot: SlotMeta) => {
    if (!confirm(`Supprimer définitivement la partie ${slot.clubName} (${longDate(slot.gameDate)}) ? Cette action est irréversible.`)) return;
    try {
      await serial(() => deleteSlot(slot.slotId));
      await reloadLists(slotId);
      setToast('Partie supprimée');
    } catch (e) {
      setError(errText(e));
    }
  };

  const onRestore = async (pt: RestorePoint) => {
    if (!slotId) return;
    if (!confirm(`Revenir au point « ${pt.label} » (${longDate(pt.gameDate)}) ? Tout ce qui s’est passé depuis sera perdu.`)) return;
    setMenu(false);
    setBusy('Restauration…');
    try {
      const c = await serial(() => restorePoint(slotId, pt.key));
      setCareer(c);
      setLastSummary(null);
      setTab('home');
      setSavedAt(new Date().toISOString());
      await reloadLists(slotId);
      setToast('Partie restaurée');
    } catch (e) {
      setError(`Restauration impossible : ${errText(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const onExport = async (mode: 'download' | 'share') => {
    if (!career) return;
    try {
      await exportCareer(career, mode);
    } catch (e) {
      setError(`Export impossible : ${errText(e)}`);
    }
  };

  const openMenu = () => {
    setMenu(true);
    void reloadLists(slotId);
    void requestPersistence().then(setStorage);
  };

  const hiddenInput = (
    <input ref={fileInput} type="file" accept=".gz,.json,application/gzip,application/json" hidden onChange={(e) => void onImportFile(e.target.files?.[0])} />
  );
  const errorBox = error && (
    <div className="error" role="alert">
      <p>{error}</p>
      <button className="link" onClick={() => setError(null)}>Fermer</button>
    </div>
  );

  if (status === 'loading') return <main className="shell"><p className="muted">Chargement…</p></main>;

  if (status === 'new' || !career || creating) {
    return (
      <>
        {errorBox}
        <NewGame
          slots={slots}
          onResume={(id) => void onResume(id)}
          onStart={(c) => void startCareer(c)}
          onImport={() => fileInput.current?.click()}
          {...(career && creating ? { onCancel: () => setCreating(false) } : {})}
        />
        {hiddenInput}
        {busy && <div className="busy" role="status"><div className="spinner" /><p>{busy}</p></div>}
      </>
    );
  }

  // Contexte de la partie affichée (pays, échelle, calendrier réel) : l'écran de nouvelle partie peut l'avoir changé.
  bindWorld(career.world);
  const club = career.world.clubs[career.clubId]!;
  const fixture = openMatch ? career.season.fixtures.find((f) => f.id === openMatch) : undefined;
  const unread = career.inbox.filter((m) => !m.read).length;
  const pendingReq = career.phase === 'season' ? meetingRequests(career).filter((r) => r.status === 'pending').length : 0;

  return (
    <div className="app" data-ui={ui} style={{ ['--club' as string]: clubAccent(club.colors), ['--club-a' as string]: club.colors[0], ['--club-b' as string]: club.colors[1] }}>
      <header className="topbar">
        <Badge club={club} size={34} />
        <div className="tb-id">
          <strong>{club.name}</strong>
          <span className="muted small">{longDate(career.world.currentDate)}</span>
        </div>
        <div className="tb-cash"><span>Trésorerie</span><strong className={career.world.finance[career.clubId]!.cash < 0 ? 'neg' : ''}>{compactEuros(career.world.finance[career.clubId]!.cash / 100)}</strong></div>
        <button className="icon" onClick={openMenu} aria-label="Menu"><Icon name="menu" size={22} /></button>
      </header>
      <Ticker career={career} />

      <main className="shell content">
        {errorBox}
        {p5 && !(tab === 'home') && tab !== 'bilan' && <PlaceHeader place={place} section={section} onSection={goSection} hide={isOwnerMode(career) ? [] : ['wealth']} />}
        {tab === 'home' && career.phase === 'ended' && <CareerEndedScreen career={career} onNewGame={() => setCreating(true)} onOpenSaves={openMenu} onBuyClub={(id, via) => void act((c) => buyAnotherClub(c, id, via), 'rachat d’un autre club')} />}
        {tab === 'home' && p5 && career.phase !== 'ended' && (
          <CommandCenter
            career={career}
            mode={ui as Exclude<UiMode, 'classic'>}
            onAdvance={(m) => void onAdvance(m)}
            onGo={goPlace}
            onOpenProposal={setProposal}
            onOpenMatch={setOpenMatch}
            onOpenStaff={setStaffSheet}
            onOpenPlayer={setPlayerSheet}
            onOpenAgent={setAgent}
            onOpenBoardroom={() => setBoardroom(true)}
            onReact={onReact}
            onAct={(fn) => void act(fn)}
            decisions={<TodayPanel noReaction career={career} onOpenProposal={setProposal} onReact={onReact} onChoose={(id, o) => { let out: string | undefined; void act((c) => (out = chooseDilemma(c, id, o))); return out; }} />}
          />
        )}
        {tab === 'home' && !p5 && (
          <HomeScreen
            career={career}
            onAdvance={(m) => void onAdvance(m)}
            onOpenMatch={setOpenMatch}
            onGoto={setTab}
            onOpenProposal={setProposal}
            decisions={career.phase !== 'ended' && <TodayPanel career={career} onOpenProposal={setProposal} onReact={onReact} onChoose={(id, o) => { let out: string | undefined; void act((c) => (out = chooseDilemma(c, id, o))); return out; }} />}
            alerts={career.phase !== 'ended' && <BriefingCard career={career} onGo={(t) => { if (t.startsWith('club:')) { setClubTab(t.slice(5) as ClubTab); setTab('club'); } else setTab(t as Tab); window.scrollTo(0, 0); }} />}
            agenda={career.phase === 'season' && <AgendaStrip career={career} onOpen={() => { setCalView('agenda'); setTab('calendar'); window.scrollTo(0, 0); }} />}
          />
        )}
        {tab === 'inbox' && <InboxScreen career={career} onOpenMatch={setOpenMatch} onRead={onRead} onOpenProposal={setProposal} />}
        {tab === 'calendar' && (
          <>
            {!p5 && <div className="segmented" role="tablist" aria-label="Vues du calendrier" data-testid="calendar-views">
              <button role="tab" aria-selected={calView === 'matches'} className={calView === 'matches' ? 'on' : ''} onClick={() => setCalView('matches')}>Matchs</button>
              <button role="tab" aria-selected={calView === 'agenda'} className={calView === 'agenda' ? 'on' : ''} onClick={() => setCalView('agenda')}>Mon agenda{pendingReq ? ` (${pendingReq})` : ''}</button>
            </div>}
            {calView === 'matches' ? <CalendarScreen career={career} onOpenMatch={setOpenMatch} /> : (
              <AgendaScreen career={career} onActivity={(id, at) => void act((c) => doActivity(c, id, at))} onAnswer={(id, how, at) => void act((c) => answerRequest(c, id, how, at))} />
            )}
          </>
        )}
        {tab === 'standings' && p5 && <RaceView career={career} />}
        {tab === 'standings' && <StandingsScreen career={career} onOpenMatch={setOpenMatch} />}
        {tab === 'standings' && p5 && <ClubModelsPanel career={career} />}
        {tab === 'club' && (
          <>
            {!p5 && <ClubTiles career={career} current={clubTab as ClubTabId} onPick={(id) => { setClubTab(id); window.scrollTo(0, 0); }} />}
            {clubTab === 'squad' && (
              <>
                {p5 && <TrainingGround career={career} onOpenPlayer={setPlayerSheet} onAct={(fn) => void act(fn)} />}
                {p5 && (
                  <div className="segmented sq-view" role="radiogroup" aria-label="Affichage de l’effectif">
                    <button role="radio" aria-checked={squadView === 'cards'} className={squadView === 'cards' ? 'on' : ''} onClick={() => setSquadView('cards')}>Cartes</button>
                    <button role="radio" aria-checked={squadView === 'table'} className={squadView === 'table' ? 'on' : ''} onClick={() => setSquadView('table')}>Tableau</button>
                  </div>
                )}
                {p5 && squadView === 'cards' ? <SportSquad career={career} onOpenPlayer={setPlayerSheet} /> : <ClubScreen career={career} onOpenPlayer={setPlayerSheet} />}
                {p5 && <AcademyBoard career={career} onOpenPlayer={setPlayerSheet} onAnswer={(id, keep) => void act((c) => answerApproach(c, id, keep), 'réponse à une approche')} />}
                <AcademyCard hideApproach={p5} career={career} onBudget={(e) => void act((c) => setAcademyBudget(c, e))} onAnswer={(id, keep) => void act((c) => answerApproach(c, id, keep), 'réponse à une approche')} />
              </>
            )}
            {clubTab === 'rivals' && <RivalsRoom career={career} />}
            {clubTab === 'alumni' && <AlumniBoard career={career} />}
            {clubTab === 'history' && <DivisionHistory career={career} />}
            {clubTab === 'mercato' && <MercatoScreen career={career} onOpenTarget={setTarget} />}
            {clubTab === 'finances' && p5 && <FinanceDesk career={career} run={(fn) => void act(fn)} />}
            {clubTab === 'finances' && p5 && <LicenceDesk career={career} run={(fn) => void act(fn, 'plan de licence')} />}
            {clubTab === 'finances' && (
              <FinancesScreen
                career={career}
                onPrices={(m, s) => void act((c) => { setTicketPrices(c, cents(m), cents(s)); return 'Prix des places mis à jour'; })}
                onBudget={(t, w) => void act((c) => { setBudget(c, cents(t), cents(w)); return 'Budget modifié'; })}
              />
            )}
            {clubTab === 'stadium' && p5 && <StadiumLife career={career} run={(fn) => void act(fn)} />}
            {clubTab === 'stadium' && (
              <StadiumScreen
                career={career}
                onLaunch={(req) => void act((c) => launchStadium(c, req), 'projet de stade')}
                onAbandon={(id) => void act((c) => abandonStadium(c, id))}
              />
            )}
            {clubTab === 'stadium' && (career.world.country ?? 'BEL') === 'BEL' && <SolarCard career={career} onSign={(sup) => void act((c) => signSolar(c, sup), 'panneaux solaires')} />}
            {clubTab === 'campus' && (
              <>
                <CampusPanel career={career} run={(fn) => void act(fn)} />
                <KitsPanel career={career} run={(fn) => void act(fn)} />
              </>
            )}
            {clubTab === 'gazette' && <GazettePanel career={career} />}
            {clubTab === 'image' && (
              <>
                {p5 && <SupportersLocal career={career} />}
                <AssociationPanel career={career} run={(fn) => void act(fn)} />
                <ImageScreen career={career} />
                {!p5 && <PressCard career={career} onAnswer={(id, a) => void act((c) => answerInterview(c, id, a))} onFree={(t) => void act((c) => giveFreeInterview(c, t))} />}
                {!p5 && <RelationsCard career={career} onLunch={(id) => void act((c) => lunchWith(c, id))} />}
                {!p5 && <CommitmentsCard career={career} />}
              </>
            )}
            {/* Lot H : la presse et les relations ont leur propre espace dans l'interface par lieux. */}
            {clubTab === 'press' && (
              <>
                <PressRoom career={career} onAnswer={(id, a) => void act((c) => answerInterview(c, id, a))} onFree={(t) => void act((c) => giveFreeInterview(c, t))} />
                <RelationsCard career={career} onLunch={(id) => void act((c) => lunchWith(c, id))} />
                <CommitmentsCard career={career} />
              </>
            )}
            {clubTab === 'owner' && isOwnerMode(career) && p5 && <OwnerDesk career={career} />}
            {clubTab === 'owner' && isOwnerMode(career) && (
              <PropertyScreen
                career={career}
                actions={{
                  onCapital: (e) => void act((c) => capitalIncrease(c, e), 'augmentation de capital'),
                  onLend: (e, y) => void act((c) => lendToClub(c, e, y), 'prêt au club'),
                  onRepayment: (e) => void act((c) => requestRepayment(c, e)),
                  onGuarantee: (e) => void act((c) => guaranteeBankLoan(c, e), 'garantie personnelle'),
                  onDividend: (e) => void act((c) => payDividend(c, e), 'dividende'),
                  onBuyShares: (id, n) => void act((c) => buyShares(c, id, n), 'rachat d’actions'),
                  onOffer: (id, yes) => void act((c) => (yes ? acceptInvestorOffer(c, id) : rejectInvestorOffer(c, id)), yes ? 'offre d’investisseur acceptée' : undefined),
                  onForSale: (on) => void act((c) => putClubForSale(c, on), on ? 'club mis en vente' : undefined),
                }}
              />
            )}
            {clubTab === 'wealth' && isOwnerMode(career) && (
              <WealthScreen
                career={career}
                actions={{
                  onBuy: (k, e) => void act((c) => buyAsset(c, k, e)),
                  onSell: (id, urgent) => void act((c) => sellAsset(c, id, { urgent }), urgent ? 'vente rapide d’un bien' : undefined),
                  onBorrow: (k, e) => void act((c) => borrow(c, k, e), 'emprunt personnel'),
                  onRepay: (id) => void act((c) => repayPersonalLoan(c, id)),
                  onCreateHolding: () => void act((c) => createHolding(c), 'création de la holding'),
                  onFundHolding: (e) => void act((c) => fundHolding(c, e)),
                  onHoldingPayOut: (e, kind) => void act((c) => holdingPayOut(c, e, kind)),
                  onTransmit: (id, share) => void act((c) => transmitToChild(c, id, share), 'passage de relais'),
                }}
              />
            )}
            {clubTab === 'owner' && !isOwnerMode(career) && (
              <OwnerScreen
                career={career}
                onRequest={(purpose: FundingPurpose, euros: number) => void act((c) => requestFunding(c, purpose, euros).answer, 'demande d’apport')}
                onAutoFunding={(on) => void act((c) => { c.autoFunding = on; return on ? 'Le directeur financier demandera les apports nécessaires' : 'Vous demanderez vous-même les apports'; })}
                onAdvise={(id, advice) => void act((c) => adviseOffer(c, id, advice))}
              />
            )}
            {clubTab === 'territory' && <TerritoryScreen career={career} onStart={(id) => void act((c) => startProject(c, id), 'projet local')} onUpkeep={(id, on) => void act((c) => setProjectUpkeep(c, id, on))} />}
            {clubTab === 'staff' && (
              <>
                <StaffScreen career={career} onOpenStaff={setStaffSheet} onMarket={setMarketRole} />
                <AdminCard career={career} onSet={(d, n) => void act((c) => setDepartment(c, d, n))} />
              </>
            )}
            {clubTab === 'mandates' && <MandatesScreen career={career} onUpdate={onUpdateMandate} onInvolvement={(l) => void act((c) => setInvolvement(c, l), 'changement d’implication')} />}
            {clubTab === 'audit' && (
              <>
                <ClubBook career={career} />
                <AuditScreen career={career} onOpenProposal={setProposal} />
              </>
            )}
          </>
        )}
        {tab === 'bilan' && career.presidency?.reviews[0] && <ReviewCard review={career.presidency.reviews[0]} />}
        {tab === 'bilan' && <SeasonEndScreen career={career} lastSummary={lastSummary} onClose={() => void onCloseSeason()} />}
      </main>

      {p5 ? <PlaceNav current={place.id} onGo={(pl) => goPlace(pl)} badges={{ bureau: pendingReq + pendingProposals(career).length + (career.dilemmas?.pending.length ?? 0) }} /> : <nav className="tabbar" aria-label="Navigation principale">
        <span className="rail-brand">Président FC</span>
        {([
          ['home', 'desk', 'Accueil'],
          ['inbox', 'mail', 'Messages'],
          ['calendar', 'calendar', 'Calendrier'],
          ['standings', 'table', 'Classements'],
          ['club', 'shield', 'Club'],
        ] as const).map(([id, icon, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => { setTab(id); window.scrollTo(0, 0); }}>
            <span><Icon name={icon} size={22} />{id === 'inbox' && unread > 0 && <i className="nav-count" aria-label={`${unread} non lus`}>{unread > 99 ? '99+' : unread}</i>}</span>
            <em>{label}</em>
          </button>
        ))}
      </nav>}

      {fixture && (p5
        ? <Matchday career={career} fixture={fixture} live={liveMatch} onReact={onReact} onAct={(fn) => void act(fn)} onClose={() => { setOpenMatch(null); setLiveMatch(false); }} />
        : <MatchReport career={career} fixture={fixture} live={liveMatch} onReact={onReact} onClose={() => { setOpenMatch(null); setLiveMatch(false); }} />)}
      {!fixture && career.surprises?.pending && <SurpriseSheet career={career} surprise={career.surprises.pending} onAnswer={(o) => void act((c) => answerSurprise(c, o))} />}
      {!fixture && !career.surprises?.pending && career.monthly?.pending && <MonthlyRecapSheet career={career} recap={career.monthly.pending} onClose={() => void act((c) => dismissMonthly(c))} />}
      {agent && <AgentSheet career={career} id={agent} onClose={() => setAgent(null)} onOpenStaff={setStaffSheet} onOpenPlayer={setPlayerSheet} />}
      {marketRole && <MarketSheet career={career} role={marketRole} onClose={() => setMarketRole(null)} onOpenStaff={setStaffSheet} />}
      {staffSheet && <StaffSheet career={career} staffId={staffSheet} onClose={() => setStaffSheet(null)} onDismiss={onDismiss} onOffer={onOffer} />}
      {playerSheet && <PlayerSheet career={career} playerId={playerSheet} onClose={() => setPlayerSheet(null)} run={(fn) => void act(fn)} onRelease={onReleasePlayer} onList={(id, on) => void act((c) => setTransferListed(c, id, on))} />}
      {target && <TargetSheet career={career} playerId={target} onClose={() => setTarget(null)} run={(fn) => void act(fn)} />}
      {boardroom && <BoardroomSheet career={career} onClose={() => setBoardroom(false)} run={(fn) => void act(fn)} />}
      {proposal && (p5 && career.proposals.find((x) => x.id === proposal)?.kind === 'player-shortlist'
        ? <RecruitDossierSheet career={career} proposalId={proposal} onClose={() => setProposal(null)} run={(fn) => void act(fn)} />
        : p5 && career.proposals.find((x) => x.id === proposal)?.kind === 'player-offer'
        ? <SaleDossierSheet career={career} proposalId={proposal} onClose={() => setProposal(null)} run={(fn) => void act(fn)} />
        : <ProposalSheet career={career} proposalId={proposal} onClose={() => setProposal(null)} onDecide={onDecide} run={(fn) => void act(fn)} />)}

      {menu && slotId && (
        <SavesMenu
          career={career}
          savedAt={savedAt}
          slotId={slotId}
          slots={slots}
          points={points}
          storage={storage}
          canShare={canShareFiles()}
          onClose={() => setMenu(false)}
          onSeasonReview={() => { setTab('bilan'); setMenu(false); }}
          ui={ui}
          onUi={(m) => { setUiMode(m); setUi(m); setTab('home'); }}
          onExport={(m) => void onExport(m)}
          onImport={() => fileInput.current?.click()}
          onNewGame={() => { setMenu(false); setCreating(true); }}
          onResume={(id) => void onResume(id)}
          onDelete={(sl) => void onDeleteSlot(sl)}
          onRestore={(pt) => void onRestore(pt)}
        />
      )}

      {busy && <div className="busy" role="status"><div className="spinner" /><p>{busy}</p></div>}
      {toast && <div className="toast">{toast}</div>}
      {hiddenInput}
    </div>
  );
}
