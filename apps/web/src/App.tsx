import { useEffect, useRef, useState } from 'react';
import {
  ENGINE_VERSION,
  advance,
  closeSeason,
  decide,
  dismiss,
  makeOffer,
  pendingProposals,
  updateMandate,
  cents,
  injectCapital,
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
} from '@president-fc/engine';
import { MatchReport } from './MatchReport.tsx';
import { NewGame } from './NewGame.tsx';
import { CalendarScreen, ClubScreen, HomeScreen, InboxScreen, SeasonEndScreen, StandingsScreen, type Tab } from './screens.tsx';
import { exportCareer, importCareerFile, loadCareer, requestPersistence, saveCareer } from './storage.ts';
import { longDate } from './format.ts';
import { FinancesScreen, MercatoScreen, PlayerSheet, TargetSheet } from './financeScreens.tsx';
import { AuditScreen, MandatesScreen, MarketSheet, ProposalSheet, StaffScreen, StaffSheet } from './staffScreens.tsx';

type ClubTab = 'squad' | 'mercato' | 'finances' | 'staff' | 'mandates' | 'audit';

type Status = 'loading' | 'new' | 'game';

/** Avance par petits morceaux pour laisser l'écran respirer pendant les longues simulations. */
async function advanceInChunks(career: Career, mode: AdvanceMode, onTick: () => void): Promise<AdvanceReport> {
  const total: AdvanceReport = { days: 0, myResults: [], stoppedBecause: 'done' };
  for (;;) {
    const r = advance(career, mode, mode.kind === 'day' ? 1 : 10);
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
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<SeasonSummary | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const refresh = () => setVersion((v) => v + 1);

  useEffect(() => {
    loadCareer()
      .then((rec) => {
        if (rec) {
          setCareer(rec.career);
          setSavedAt(rec.savedAt);
          setStatus('game');
        } else setStatus('new');
      })
      .catch((e: unknown) => {
        setError(`Impossible de lire la sauvegarde : ${String(e instanceof Error ? e.message : e)}`);
        setStatus('new');
      });
    void requestPersistence();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const persist = async (c: Career) => {
    try {
      await saveCareer(c);
      setSavedAt(new Date().toISOString());
    } catch (e) {
      setError(`La sauvegarde a échoué : ${String(e instanceof Error ? e.message : e)}`);
    }
  };

  const startCareer = async (c: Career) => {
    setCareer(c);
    setTab('home');
    setCreating(false);
    setLastSummary(null);
    setStatus('game');
    await persist(c);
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
      await persist(career);
      if (r.stoppedBecause === 'season-end') setTab('bilan');
      else if (r.myResults.length === 1 && mode.kind === 'next-match') setOpenMatch(r.myResults[0]!.id);
      else if (r.myResults.length > 0) setToast(`${r.myResults.length} match(s) joué(s) en ${r.days} jour(s)`);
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
    await new Promise((r) => setTimeout(r, 20));
    try {
      const summary = closeSeason(career);
      setLastSummary(summary);
      refresh();
      await persist(career);
      setToast('Nouvelle saison prête');
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(null);
    }
  };

  const [clubTab, setClubTab] = useState<ClubTab>('squad');
  const [staffSheet, setStaffSheet] = useState<string | null>(null);
  const [marketRole, setMarketRole] = useState<StaffRole | null>(null);
  const [proposal, setProposal] = useState<string | null>(null);
  const [playerSheet, setPlayerSheet] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);

  /** Exécute une action du président, puis rafraîchit et sauvegarde. */
  const act = (fn: (c: Career) => string) => {
    if (!career) return;
    try {
      setToast(fn(career));
      refresh();
      void persist(career);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    }
  };
  const onDecide = (id: string, input: DecisionInput) => {
    act((c) => decide(c, id, input));
    setProposal(null);
  };
  const onDismiss = (role: StaffRole) => {
    act((c) => dismiss(c, role));
    setStaffSheet(null);
  };
  const onOffer = (staffId: string, wage: number, years: number) => {
    act((c) => makeOffer(c, staffId, cents(wage), years).message);
    setStaffSheet(null);
    setMarketRole(null);
  };
  const onUpdateMandate = (id: string, patch: Partial<Pick<Mandate, 'active' | 'autonomy' | 'expires'>> & { limits?: Partial<Mandate['limits']> }) => {
    act((c) => {
      updateMandate(c, id, patch);
      return 'Mandat mis à jour';
    });
  };

  const onPlayerOffer = (playerId: string, fee: number, wage: number, years: number) => {
    act((c) => offerForPlayer(c, playerId, cents(fee), cents(wage), years).message);
    setTarget(null);
  };
  const onRenewPlayer = (playerId: string, wage: number, years: number) => {
    act((c) => renewPlayer(c, playerId, cents(wage), years).message);
    setPlayerSheet(null);
  };
  const onReleasePlayer = (playerId: string) => {
    act((c) => releaseOwnPlayer(c, playerId));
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
      if (career && !confirm('Remplacer la partie en cours par la sauvegarde importée ?')) return;
      await startCareer(c);
      setToast('Sauvegarde importée');
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const hiddenInput = (
    <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => void onImportFile(e.target.files?.[0])} />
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
          onStart={(c) => void startCareer(c)}
          onImport={() => fileInput.current?.click()}
          {...(career && creating ? { onCancel: () => setCreating(false) } : {})}
        />
        {hiddenInput}
      </>
    );
  }

  const club = career.world.clubs[career.clubId]!;
  const fixture = openMatch ? career.season.fixtures.find((f) => f.id === openMatch) : undefined;
  const unread = career.inbox.filter((m) => !m.read).length;

  return (
    <div className="app">
      <header className="topbar" style={{ borderColor: club.colors[0] }}>
        <div>
          <strong>{club.name}</strong>
          <span className="muted small">{longDate(career.world.currentDate)}</span>
        </div>
        <button className="icon" onClick={() => setMenu(true)} aria-label="Menu">☰</button>
      </header>

      <main className="shell content">
        {errorBox}
        {tab === 'home' && <HomeScreen career={career} onAdvance={(m) => void onAdvance(m)} onOpenMatch={setOpenMatch} onGoto={setTab} onOpenProposal={setProposal} />}
        {tab === 'inbox' && <InboxScreen career={career} onOpenMatch={setOpenMatch} onRead={onRead} onOpenProposal={setProposal} />}
        {tab === 'calendar' && <CalendarScreen career={career} onOpenMatch={setOpenMatch} />}
        {tab === 'standings' && <StandingsScreen career={career} onOpenMatch={setOpenMatch} />}
        {tab === 'club' && (
          <>
            <div className="segmented">
              {([['squad', 'Effectif'], ['mercato', 'Mercato'], ['finances', 'Finances'], ['staff', 'Staff'], ['mandates', 'Mandats'], ['audit', 'Historique']] as const).map(([id, label]) => (
                <button key={id} className={clubTab === id ? 'on' : ''} onClick={() => setClubTab(id)}>{label}</button>
              ))}
            </div>
            {clubTab === 'squad' && <ClubScreen career={career} onOpenPlayer={setPlayerSheet} />}
            {clubTab === 'mercato' && <MercatoScreen career={career} onOpenTarget={setTarget} />}
            {clubTab === 'finances' && (
              <FinancesScreen
                career={career}
                onPrices={(m, s) => act((c) => { setTicketPrices(c, cents(m), cents(s)); return 'Prix des places mis à jour'; })}
                onBudget={(t, w) => act((c) => { setBudget(c, cents(t), cents(w)); return 'Budget modifié'; })}
                onCapital={(a) => act((c) => injectCapital(c, cents(a)))}
              />
            )}
            {clubTab === 'staff' && <StaffScreen career={career} onOpenStaff={setStaffSheet} onMarket={setMarketRole} />}
            {clubTab === 'mandates' && <MandatesScreen career={career} onUpdate={onUpdateMandate} />}
            {clubTab === 'audit' && <AuditScreen career={career} onOpenProposal={setProposal} />}
          </>
        )}
        {tab === 'bilan' && <SeasonEndScreen career={career} lastSummary={lastSummary} onClose={() => void onCloseSeason()} />}
      </main>

      <nav className="tabbar">
        {([
          ['home', '🏠', 'Accueil'],
          ['inbox', '✉️', 'Messages'],
          ['calendar', '📅', 'Calendrier'],
          ['standings', '📊', 'Classements'],
          ['club', '👥', 'Club'],
        ] as const).map(([id, icon, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <span>{icon}{id === 'inbox' && unread > 0 && <i className="dot" />}</span>
            {label}
          </button>
        ))}
      </nav>

      {fixture && <MatchReport career={career} fixture={fixture} onClose={() => setOpenMatch(null)} />}
      {marketRole && <MarketSheet career={career} role={marketRole} onClose={() => setMarketRole(null)} onOpenStaff={setStaffSheet} />}
      {staffSheet && <StaffSheet career={career} staffId={staffSheet} onClose={() => setStaffSheet(null)} onDismiss={onDismiss} onOffer={onOffer} />}
      {playerSheet && <PlayerSheet career={career} playerId={playerSheet} onClose={() => setPlayerSheet(null)} onRenew={onRenewPlayer} onRelease={onReleasePlayer} />}
      {target && <TargetSheet career={career} playerId={target} onClose={() => setTarget(null)} onOffer={onPlayerOffer} />}
      {proposal && <ProposalSheet career={career} proposalId={proposal} onClose={() => setProposal(null)} onDecide={onDecide} />}

      {menu && (
        <div className="sheet-backdrop" onClick={() => setMenu(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <button className="sheet-close" onClick={() => setMenu(false)} aria-label="Fermer">✕</button>
            <h2>Menu</h2>
            <p className="muted small">Président : {career.presidentName}. Partie enregistrée automatiquement sur cet appareil{savedAt ? ` (dernière sauvegarde ${new Date(savedAt).toLocaleTimeString('fr-BE')})` : ''}.</p>
            <button className="secondary block" onClick={() => { setTab('bilan'); setMenu(false); }}>Bilan de saison</button>
            <button className="secondary block" onClick={() => exportCareer(career)}>Exporter la sauvegarde (fichier)</button>
            <button className="secondary block" onClick={() => fileInput.current?.click()}>Importer une sauvegarde</button>
            <button
              className="danger block"
              onClick={() => {
                if (!confirm('Commencer une nouvelle partie ? La partie en cours sera remplacée dès que vous aurez choisi un club. Exportez-la d’abord si vous voulez la garder.')) return;
                setMenu(false);
                setCreating(true);
              }}
            >
              Nouvelle partie
            </button>
            <p className="muted small">Moteur {ENGINE_VERSION} · univers {career.world.seed}</p>
          </div>
        </div>
      )}

      {busy && <div className="busy" role="status"><div className="spinner" /><p>{busy}</p></div>}
      {toast && <div className="toast">{toast}</div>}
      {hiddenInput}
    </div>
  );
}
