import { useEffect, useRef, useState } from 'react';
import {
  ENGINE_VERSION,
  advance,
  closeSeason,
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
      else if (r.stoppedBecause === 'decision') setToast('Une décision vous attend dans la boîte de réception');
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
        {tab === 'home' && <HomeScreen career={career} onAdvance={(m) => void onAdvance(m)} onOpenMatch={setOpenMatch} onGoto={setTab} />}
        {tab === 'inbox' && <InboxScreen career={career} onOpenMatch={setOpenMatch} onRead={onRead} />}
        {tab === 'calendar' && <CalendarScreen career={career} onOpenMatch={setOpenMatch} />}
        {tab === 'standings' && <StandingsScreen career={career} onOpenMatch={setOpenMatch} />}
        {tab === 'club' && <ClubScreen career={career} />}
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
