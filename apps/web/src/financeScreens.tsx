import { useMemo, useState } from 'react';
import { Avatar, faceOf } from './p5/Avatar.tsx';
import { PersonAmbition, PlayerCareer } from './p5/PersonCareer.tsx';
import { CATEGORY_LABEL, PARTNER_KIND_LABEL, SHARE_METHOD, effectiveAnnual, ageAt, balanceSheet, cents, formatEuros, isWindowOpen, offerOutlookForPlayer, perceivedAbility, playerWageBill, releasePlayerCost, renewalOutlook, searchMarket, transferBudgetLeft, valueOf, wageRoom, windowLabel, type Career, type MarketCriteria, type Position, type TransactionCategory, currencySymbol, step, ticketBounds, roundTo, u, formatCompact } from '@president-fc/engine';
import { POSITION_LABEL, POSITION_SHORT, shortDate, thousands } from './format.ts';
import { NegotiationPanel } from './negotiationScreens.tsx';
import { MoneySplit } from './charts.tsx';
import { ChartRead, InfoTip, Radar, Section, Sparkline, compactEuros, Fine } from './ui.tsx';
import { playerAbility, personaOf, personaTraits } from '@president-fc/engine';

const eur = (c: number) => formatEuros(cents(Math.round(c)));
const POSITIONS: Position[] = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];

/* ---------- Finances ---------- */

type FinView = 'overview' | 'accounts' | 'revenue' | 'ledger';
/** Phase 4 : quatre vues au lieu d'une page de six écrans de haut. */
const FIN_VIEWS: [FinView, string][] = [['overview', 'Vue d’ensemble'], ['accounts', 'Comptes'], ['revenue', 'Recettes'], ['ledger', 'Écritures']];

export function FinancesScreen({ career, onPrices, onBudget }: {
  career: Career;
  onPrices: (matchday: number, seasonTicket: number) => void;
  onBudget: (transfers: number, wagesMonthly: number) => void;
}) {
  const f = career.world.finance[career.clubId]!;
  const club = career.world.clubs[career.clubId]!;
  const bs = balanceSheet(f);
  const ledger = career.world.ledger[career.clubId] ?? [];
  const byCat = useMemo(() => {
    const m = new Map<TransactionCategory, { pnl: number; cash: number }>();
    for (const t of ledger) {
      const v = m.get(t.category) ?? { pnl: 0, cash: 0 };
      v.pnl += t.pnl;
      v.cash += t.cash;
      m.set(t.category, v);
    }
    return [...m.entries()].sort((a, b) => b[1].pnl - a[1].pnl);
  }, [ledger.length, career.world.currentDate]);
  const result = byCat.filter(([k]) => k !== 'capital').reduce((s, [, v]) => s + v.pnl, 0);
  const [match, setMatch] = useState(Math.round(f.prices.matchday / 100));
  const [season, setSeason] = useState(Math.round(f.prices.seasonTicket / 100));
  const [bt, setBt] = useState(Math.round(f.budget.transfers / 100));
  const [bw, setBw] = useState(Math.round(f.budget.wagesMonthly / 100));
  const last = f.history.at(-1);
  const recent = [...ledger].reverse().slice(0, 25);
  const [view, setView] = useState<FinView>('overview');
  return (
    <>
      <div className="segmented" role="tablist" aria-label="Vues des finances" data-testid="finance-views">
        {FIN_VIEWS.map(([id, label]) => <button key={id} role="tab" aria-selected={view === id} className={view === id ? 'on' : ''} onClick={() => setView(id)}>{label}</button>)}
      </div>
      {view === 'overview' && (
        <>
          <section className="card">
            <h2>Trésorerie</h2>
            <div className="kpis">
              <div><strong className={f.cash < 0 ? 'neg' : ''}>{eur(f.cash)}</strong><span>en caisse</span></div>
              <div><strong className={result < 0 ? 'neg' : ''}>{eur(result)}</strong><span>résultat de la saison</span></div>
            </div>
            <Fine>Exercice du 1er juillet au 30 juin. La trésorerie et le résultat diffèrent : un achat de joueur sort de la caisse (en deux fois) mais pèse sur le résultat par l’amortissement, mois après mois, sur la durée du contrat.</Fine>
          </section>
          <FinanceCharts career={career} />
          <section className="card">
            <h2>Budget de la saison</h2>
            <div className="kpis">
              <div><strong>{eur(transferBudgetLeft(career))}</strong><span>transferts restants</span></div>
              <div><strong>{eur(playerWageBill(career.world, club))}</strong><span>salaires joueurs / mois</span></div>
            </div>
            <label className="field"><span>Enveloppe transferts ({currencySymbol()})</span>
              <input type="number" inputMode="numeric" min={0} step={step(50_000)} value={bt} onChange={(e) => setBt(Number(e.target.value))} />
            </label>
            <label className="field"><span>Masse salariale maximale des joueurs, par mois ({currencySymbol()})</span>
              <input type="number" inputMode="numeric" min={0} step={step(10_000)} value={bw} onChange={(e) => setBw(Number(e.target.value))} />
            </label>
            <button className="secondary block" onClick={() => onBudget(bt * 100, bw * 100)}>Modifier le budget</button>
            <Fine>Le budget encadre le staff : au-delà, le directeur sportif doit vous consulter.</Fine>
          </section>
        </>
      )}
      {view === 'accounts' && (
        <>
          <section className="card">
            <h2>Compte de résultat {career.season.year}-{String(career.season.year + 1).slice(2)}</h2>
            <MoneySplit rows={byCat} />
        <ChartRead period={`exercice ${career.season.year}-${String(career.season.year + 1).slice(2)} à ce jour`} unit="euros, au résultat">Résultat provisoire : {eur(result)}, {result >= 0 ? 'les produits couvrent les charges' : 'les charges dépassent les produits'}.</ChartRead>
            <table className="money">
              <thead><tr><th>Poste</th><th>Résultat</th><th>Caisse</th></tr></thead>
              <tbody>
                {byCat.map(([k, v]) => (
                  <tr key={k}><td>{CATEGORY_LABEL[k]}</td><td className={v.pnl < 0 ? 'neg' : ''}>{eur(v.pnl)}</td><td className={v.cash < 0 ? 'neg' : ''}>{eur(v.cash)}</td></tr>
                ))}
              </tbody>
            </table>
            {last && <p className="muted small">Saison {last.year}-{String(last.year + 1).slice(2)} : résultat {eur(last.result)}, trésorerie de clôture {eur(last.closingCash)}.</p>}
          </section>
          <section className="card">
            <h2>Bilan</h2>
            <table className="money">
              <tbody>
                <tr><td>Trésorerie</td><td>{eur(bs.cash)}</td></tr>
                <tr><td>Contrats de joueurs (valeur nette)</td><td>{eur(bs.playerRegistrations)}</td></tr>
                <tr><td>Créances (ventes à encaisser)</td><td>{eur(bs.receivables)}</td></tr>
                <tr><td>Dettes (achats à payer)</td><td className={bs.payables ? 'neg' : ''}>{eur(bs.payables ? -bs.payables : 0)}</td></tr>
                {bs.loans > 0 && <tr><td>{f.calibration ? 'Dettes à plus d’un an' : 'Emprunts bancaires'}</td><td className="neg">{eur(-bs.loans)}</td></tr>}
                {bs.other !== 0 && <tr><td>Autres actifs nets (installations, créances et dettes courantes)</td><td className={bs.other < 0 ? 'neg' : ''}>{eur(bs.other)}</td></tr>}
                <tr><th>Capitaux propres</th><th>{eur(bs.equity)}</th></tr>
              </tbody>
            </table>
            <Fine>Contrôle : actif − dettes − capitaux propres = {eur(bs.check)} (toujours 0).</Fine>
            {(f.loans ?? []).map((l) => (
              <p key={l.id} className="small">
                {l.label} : {eur(l.outstanding)} restant dus, mensualité de {eur(l.monthlyPayment)} le 1er de chaque mois (taux {(l.rate * 100).toLocaleString('fr-BE')} %).
              </p>
            ))}
            {f.payables.length + f.receivables.length > 0 && (
              <ul className="small">
                {f.receivables.map((i) => <li key={`r${i.label}${i.date}`}>À recevoir le {shortDate(i.date)} : {eur(i.amount)} ({i.label})</li>)}
                {f.payables.map((i) => <li key={`p${i.label}${i.date}`}>À payer le {shortDate(i.date)} : {eur(i.amount)} ({i.label})</li>)}
              </ul>
            )}
          </section>
          {club.accounts && <PublishedAccountsCard club={club} />}
        </>
      )}
      {view === 'revenue' && (
        <>
          <PartnersCard career={career} />
          <section className="card">
            <h2>Billetterie</h2>
            <p className="small">{thousands(f.seasonTicketHolders)} abonnés · {club.stadiumName ?? 'stade'} : {thousands(club.stadiumCapacity)} places{club.estimated?.includes('capacity') ? ' (estimation)' : ''}.</p>
            <label className="field"><span>Prix moyen d’une place au match ({currencySymbol()})</span>
              <input type="number" inputMode="numeric" min={ticketBounds().matchday[0] / 100} max={ticketBounds().matchday[1] / 100} value={match} onChange={(e) => setMatch(Number(e.target.value))} />
            </label>
            <label className="field"><span>Prix moyen de l’abonnement ({currencySymbol()}), appliqué à la prochaine campagne (1er juillet)</span>
              <input type="number" inputMode="numeric" min={ticketBounds().seasonTicket[0] / 100} max={ticketBounds().seasonTicket[1] / 100} value={season} onChange={(e) => setSeason(Number(e.target.value))} />
            </label>
            <button className="secondary block" onClick={() => onPrices(match * 100, season * 100)}>Appliquer les prix</button>
            <Fine>Plus cher, le public vient moins nombreux : l’affluence dépend aussi de l’adversaire et de la forme de l’équipe.</Fine>
          </section>
          <section className="card">
            <h2>Apports en capital</h2>
            <p className="small">Le président ne met pas son argent : les apports viennent de l’actionnaire, qui décide. Demandez-les dans Club, puis Actionnaire.</p>
          </section>
        </>
      )}
      {view === 'ledger' && (
        <>
          <section className="card">
            <h2>Dernières écritures</h2>
            <ul className="ledger small">
              {recent.map((t, i) => (
                <li key={i}><span>{shortDate(t.date)} · {t.label}</span><strong className={t.cash < 0 ? 'neg' : ''}>{eur(t.cash)}</strong></li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}

/* ---------- Partenariats ---------- */


function PartnersCard({ career }: { career: Career }) {
  const f = career.world.finance[career.clubId]!;
  const club = career.world.clubs[career.clubId]!;
  const today = career.world.currentDate;
  const list = (f.partners ?? []).slice().sort((a, b) => a.start.localeCompare(b.start));
  const ended = (f.partnersEnded ?? []).slice(-5).reverse();
  return (
    <section className="card" data-testid="partners">
      <h2>Partenaires</h2>
      <p className="small">Sponsoring de la saison : <strong>{eur(f.sponsorAnnual)}</strong>, versé par trimestre (15 juillet, octobre, janvier et avril).</p>
      <ul className="list">
        {list.map((c) => {
          const future = c.start > today;
          const amount = effectiveAnnual(career.world, club, c);
          return (
            <li key={c.id}>
              <div><strong>{PARTNER_KIND_LABEL[c.kind]}</strong>{future ? ' (à partir du ' + dmy(c.start) + ')' : ''}</div>
              <div>{c.partner ?? (c.kind === 'local' ? c.sector : 'Partenaire')}{c.partner && c.kind !== 'local' ? ` · ${c.sector}` : ''}{c.stadiumName ? ` · ${c.stadiumName}` : ''}</div>
              <div className="small">{eur(amount)} par saison{amount < c.annual ? ` · clause de descente : −${c.relegationCutPct} %` : ''} · jusqu’au {dmy(c.end)}{c.endEstimated ? ' (durée estimée)' : ''}</div>
              {c.kind !== 'local' && <div className="muted small">Primes : {eur(c.titleBonus)} pour un titre, {eur(c.europeBonus)} pour une phase de ligue européenne.{c.gamblingLinked ? ' Partenaire lié aux jeux de hasard : contrat arrêté au plus tard le 31/12/2027 (loi).' : ''}</div>}
            </li>
          );
        })}
      </ul>
      {ended.length > 0 && (
        <p className="muted small">Contrats terminés : {ended.map((e) => `${e.partner ?? PARTNER_KIND_LABEL[e.kind]} (${dmy(e.date)}, ${e.reason.toLowerCase()})`).join(' ; ')}.</p>
      )}
      <Fine>Montants non publiés : {SHARE_METHOD}. Le total reste celui des comptes publiés du club. Votre directeur commercial apporte les offres environ quatre mois avant chaque échéance ; ses limites se règlent dans Club, puis Mandats.</Fine>
    </section>
  );
}

/* ---------- Mercato ---------- */

export function MercatoScreen({ career, onOpenTarget }: { career: Career; onOpenTarget: (playerId: string) => void }) {
  const [position, setPosition] = useState<Position | ''>('');
  const [maxAge, setMaxAge] = useState(0);
  const [freeOnly, setFreeOnly] = useState(false);
  const [maxFee, setMaxFee] = useState(0);
  const [shownN, setShownN] = useState(15);
  const criteria: MarketCriteria = {
    ...(position ? { position } : {}),
    ...(maxAge ? { maxAge } : {}),
    ...(freeOnly ? { freeOnly } : {}),
    ...(maxFee ? { maxFee: cents(maxFee * 100) } : {}),
  };
  const list = useMemo(() => searchMarket(career, criteria, 40), [career, career.world.currentDate, position, maxAge, freeOnly, maxFee]);
  const open = isWindowOpen(career.world.currentDate);
  return (
    <>
      <section className="card">
        <h2>Mercato</h2>
        <p className={`pill ${open ? 'ok' : 'warn'}`}>{windowLabel(career.world.currentDate)}</p>
        <div className="kpis">
          <div><strong>{eur(transferBudgetLeft(career))}</strong><span>budget transferts</span></div>
          <div><strong>{eur(wageRoom(career))}</strong><span>marge salariale / mois</span></div>
        </div>
        <Fine>{(career.world.country ?? 'BEL') === 'BEL' ? 'Fenêtres belges : 15 juin – 6 septembre et 7 janvier – 3 février. ' : ''}Hors fenêtre, seuls les joueurs libres peuvent signer. Les niveaux affichés sont des estimations de votre cellule de recrutement.</Fine>
      </section>
      <section className="card">
        <div className="filters">
          <label className="field"><span>Poste</span>
            <select value={position} onChange={(e) => setPosition(e.target.value as Position | '')}>
              <option value="">Tous</option>
              {POSITIONS.map((p) => <option key={p} value={p}>{POSITION_LABEL[p]}</option>)}
            </select>
          </label>
          <label className="field"><span>Âge maximal</span>
            <select value={maxAge} onChange={(e) => setMaxAge(Number(e.target.value))}>
              <option value={0}>Indifférent</option>
              {[21, 23, 25, 28, 31].map((a) => <option key={a} value={a}>{a} ans</option>)}
            </select>
          </label>
          <label className="field"><span>Indemnité maximale</span>
            <select value={maxFee} onChange={(e) => setMaxFee(Number(e.target.value))}>
              <option value={0}>Indifférente</option>
              {[0.25, 0.5, 1, 2, 5, 10].map((m) => <option key={m} value={roundTo(u(m * 1_000_000), 10_000)}>{formatCompact(roundTo(u(m * 1_000_000), 10_000))}</option>)}
            </select>
          </label>
          <label className="toggle"><input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} /><span>Joueurs libres seulement</span></label>
        </div>
        <p className="small muted-c">{list.length} joueur{list.length > 1 ? 's' : ''} repéré{list.length > 1 ? 's' : ''} · note du recrutement sur 100 · indemnité demandée</p>
        <ul className="market" data-testid="market">
          {list.slice(0, shownN).map((x) => (
            <li key={x.player.id}>
              <button onClick={() => onOpenTarget(x.player.id)}>
                <span><strong>{x.player.firstName.charAt(0)}. {x.player.lastName}</strong> · {POSITION_LABEL[x.player.position].toLowerCase()}, {x.age} ans<br /><span className="muted small">{x.clubName}</span></span>
                <span className="right"><strong title="Note estimée par le recrutement, sur 100">{Math.round(x.perceived * 5)}</strong><br /><span className="small">{x.ask > 0 ? eur(x.ask) : 'libre'}</span></span>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="muted">Aucun joueur ne correspond.</li>}
        </ul>
        {list.length > shownN && <button className="secondary block" onClick={() => setShownN(shownN + 15)}>Afficher {Math.min(15, list.length - shownN)} joueurs de plus</button>}
      </section>
    </>
  );
}

export function TargetSheet({ career, playerId, onClose, run }: {
  career: Career;
  playerId: string;
  onClose: () => void;
  run: (fn: (c: Career) => string) => void;
}) {
  const view = searchMarket(career, {}, 100_000).find((x) => x.player.id === playerId);
  const nego = career.negotiation && career.negotiation.playerId === playerId ? career.negotiation : null;
  const p = view?.player ?? career.world.players[playerId];
  if (!p) return null;
  const close = () => { if (nego && (nego.stage === 'signed' || nego.stage === 'broken')) run((c) => { c.negotiation = null; return ''; }); onClose(); };
  return (
    <div className="sheet-backdrop" onClick={close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={close} aria-label="Fermer">✕</button>
        {view && <p className="muted small">{view.clubName}</p>}
        <h2>{p.firstName} {p.lastName}</h2>
        {view && <p className="small">{POSITION_LABEL[p.position]}, {view.age} ans, {p.nationality}. Niveau estimé : <strong>{view.perceived.toFixed(1)}/20</strong>. Valeur estimée : {eur(view.value)}.</p>}
        {view && !nego && <p className="small">Contrat actuel : {p.contract ? `jusqu’au ${shortDate(p.contract.end)}, ${eur(p.contract.wageMonthly)}/mois` : 'aucun (joueur libre)'}.</p>}
        <NegotiationPanel career={career} playerId={playerId} run={run} />
      </div>
    </div>
  );
}

/* ---------- Profil du joueur selon le staff ---------- */

type PlayerT = Career['world']['players'][string];

function staffAxes(career: Career, p: PlayerT) {
  // Le staff voit le joueur avec la même erreur que sa note globale (dépend du recruteur).
  const bias = perceivedAbility(career, p) - playerAbility(p);
  const a = p.attributes;
  const v = (...xs: number[]) => Math.max(1, Math.min(20, xs.reduce((s, x) => s + x, 0) / xs.length + bias));
  if (p.position === 'GK') {
    return [
      { label: 'Arrêts', value: v(a.goalkeeping) },
      { label: 'Placement', value: v(a.positioning) },
      { label: 'Jeu au pied', value: v(a.passing) },
      { label: 'Sang-froid', value: v(a.composure) },
      { label: 'Physique', value: v(a.strength, a.stamina) },
      { label: 'Jeu aérien', value: v(a.heading, a.strength) },
    ];
  }
  return [
    { label: 'Finition', value: v(a.finishing) },
    { label: 'Technique', value: v(a.passing, a.dribbling) },
    { label: 'Vision', value: v(a.vision, a.positioning) },
    { label: 'Défense', value: v(a.tackling, a.marking) },
    { label: 'Physique', value: v(a.pace, a.stamina, a.strength) },
    { label: 'Mental', value: v(a.composure) },
  ];
}

function PlayerProfile({ career, p }: { career: Career; p: PlayerT }) {
  const axes = staffAxes(career, p);
  const note = Math.round(perceivedAbility(career, p) * 5);
  return (
    <div className="player-profile" data-testid="player-radar">
      <Radar axes={axes} />
      <dl className="kv">
        <dt>Note du staff</dt><dd>{note}/100</dd>
        <dt>Forme</dt><dd>{(p.form > 0 ? '+' : '') + p.form.toFixed(1).replace('.', ',')}</dd>
        <dt>Moral</dt><dd>{Math.round(p.morale)}/100</dd>
        <dt>Fatigue</dt><dd>{Math.round(p.fatigue)}/100</dd>
        <dt>Disponibilité</dt><dd>{p.injuryDays > 0 ? `blessé (${p.injuryDays} j)` : p.suspensionMatches > 0 ? `suspendu (${p.suspensionMatches} m.)` : 'disponible'}</dd>
      </dl>
      <p className="muted small">Rapport du staff sur 20 par domaine.
        <InfoTip>Les notes viennent de l’évaluation du staff, pas de la vérité : plus le recruteur est bon, plus elles sont proches du niveau réel. Le niveau de départ de chaque club suit sa force réelle, répartie entre les joueurs selon leur poste. La note sur 100 est la note sur 20 multipliée par 5.</InfoTip>
      </p>
    </div>
  );
}

/* ---------- Fiche d'un joueur du club ---------- */

export function PlayerSheet({ career, playerId, onClose: onCloseRaw, run, onRelease, onList }: {
  career: Career;
  playerId: string;
  onClose: () => void;
  run: (fn: (c: Career) => string) => void;
  onRelease: (playerId: string) => void;
  onList: (playerId: string, listed: boolean) => void;
}) {
  const p = career.world.players[playerId];
  const nego = career.negotiation && career.negotiation.playerId === playerId ? career.negotiation : null;
  const onClose = () => { if (nego && nego.stage !== 'club' && nego.stage !== 'agent') run((c) => { c.negotiation = null; return ''; }); onCloseRaw(); };
  if (!p || (p.clubId !== career.clubId && !nego)) return null;
  const age = ageAt(p.birthDate, career.world.currentDate);
  const level = perceivedAbility(career, p).toFixed(1).replace('.', ',');
  const daysLeft = p.contract ? Math.round((Date.parse(p.contract.end) - Date.parse(career.world.currentDate)) / 86_400_000) : 0;
  const ending = !!p.contract && daysLeft <= 183;
  const status = p.injuryDays > 0 ? { cls: 'danger', t: `Blessé, ${p.injuryDays} j` } : p.suspensionMatches > 0 ? { cls: 'warn', t: `Suspendu, ${p.suspensionMatches} m.` } : { cls: 'ok', t: 'Disponible' };
  const cost = releasePlayerCost(career.world, p.id);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet player-sheet" role="dialog" aria-label={`Fiche de ${p.firstName} ${p.lastName}`} onClick={(e) => e.stopPropagation()} data-testid="player-sheet">
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <header className="ps-head">
          <Avatar kind="player" colors={career.world.clubs[career.clubId]!.colors} size={56} mood={p.morale} label={`${p.firstName} ${p.lastName}`} {...faceOf(career, p.id)} />
          <span className={`pos-chip pos-${p.position}`} aria-hidden="true">{POSITION_SHORT[p.position]}</span>
          <div>
            <h2>{p.firstName} {p.lastName}</h2>
            <p className="small">{POSITION_LABEL[p.position]} · {age} ans · {p.nationality}</p>
          </div>
        </header>
        <div className="ps-tags">
          <span className={`pill ${status.cls}`}>{status.t}</span>
          {ending && <span className="pill warn">Fin de contrat proche</span>}
          {p.transferListed && <span className="pill info">Sur la liste des transferts</span>}
          {p.clubId === career.clubId && personaTraits(personaOf(career, p)).map((t) => <span key={t} className="pill" data-testid="ps-trait">{t}</span>)}
        </div>
        <div className="kpis ps-kpis">
          <div><strong>{level}<small>/20</small></strong><span>niveau estimé</span></div>
          <div><strong>{compactEuros(valueOf(career.world, p) / 100)}</strong><span>valeur estimée</span></div>
          <div><strong>{p.contract ? compactEuros(p.contract.wageMonthly / 100) : '–'}</strong><span>salaire / mois</span></div>
          <div><strong>{p.contract ? `${MONTHS[Number(p.contract.end.slice(5, 7)) - 1]} ${p.contract.end.slice(0, 4)}` : 'aucun'}</strong><span>fin de contrat</span></div>
        </div>
        <h3>Rapport du staff</h3>
        <PlayerProfile career={career} p={p} />
        {p.clubId === career.clubId && <PersonAmbition career={career} personId={p.id} />}
        {p.clubId === career.clubId && <PlayerCareer career={career} p={p} />}
        {p.contract && (
          <>
            <h3>Contrat</h3>
            <p className="small">Jusqu’au {shortDate(p.contract.end)} {p.contract.end.slice(0, 4)} ({daysLeft > 0 ? `${Math.max(1, Math.round(daysLeft / 30))} mois restants` : 'échu'}), {eur(p.contract.wageMonthly)} par mois.</p>
            <NegotiationPanel career={career} playerId={p.id} run={run} mode="renewal" />
          </>
        )}
        <h3>Avenir au club</h3>
        <div className="ps-actions">
          <div className="ps-card">
            <strong>{p.transferListed ? 'Proposé aux autres clubs' : 'Pas sur la liste des transferts'}</strong>
            <span className="small">{p.transferListed ? 'Les acheteurs le savent : leurs offres partent de sa valeur, sans prime.' : 'Le proposer attire davantage d’offres pendant le mercato, à un prix moins élevé.'}</span>
            <button className="secondary block" onClick={() => onList(p.id, !p.transferListed)}>{p.transferListed ? 'Retirer de la liste' : 'Mettre sur la liste'}</button>
          </div>
          <div className="ps-card">
            <strong>Mettre fin au contrat</strong>
            <span className="small">Indemnité à payer : {eur(cost)}. Le joueur quitte le club tout de suite.</span>
            <button className="danger block" onClick={() => { if (confirm(`Mettre fin au contrat de ${p.firstName} ${p.lastName} ? Indemnité : ${eur(cost)}.`)) onRelease(p.id); }}>Résilier ({eur(cost)})</button>
          </div>
        </div>
      </div>
    </div>
  );
}

const dmy = (iso: string) => iso.split('-').reverse().join('/');

/** Derniers comptes annuels déposés par la société du club, tels que publiés. */
function PublishedAccountsCard({ club }: { club: Career['world']['clubs'][string] }) {
  const a = club.accounts!;
  const m = (euros: number) => formatEuros(cents(Math.round(euros) * 100));
  const rows: [string, number | undefined][] = [
    ['Chiffre d’affaires', a.turnover],
    ['Marge brute (le modèle abrégé ne publie pas le chiffre d’affaires)', a.turnover === undefined ? a.grossMargin : undefined],
    ['Autres produits (surtout ventes de joueurs)', a.otherOperatingIncome],
    ['Achats et services', a.goodsAndServices === undefined ? undefined : -a.goodsAndServices],
    ['Rémunérations', -a.personnel],
    ['Amortissements', -a.depreciation],
    ['Résultat de l’exercice', a.netResult],
    ['Capitaux propres', a.equity],
    ['Dettes à plus d’un an', a.longTermDebt],
    ['Dettes à un an au plus', a.shortTermDebt],
  ];
  return (
    <section className="card">
      <h2>Derniers comptes du club</h2>
      <p className="small">Exercice du {dmy(a.periodStart)} au {dmy(a.periodEnd)}. Le jeu démarre sur ce bilan et sur ce niveau de recettes et de charges.</p>
      <table className="money">
        <tbody>
          {rows.filter(([, v]) => v !== undefined).map(([k, v]) => (
            <tr key={k}><td>{k}</td><td className={v! < 0 ? 'neg' : ''}>{m(v!)}</td></tr>
          ))}
        </tbody>
      </table>
      {a.previous && <p className="muted small">Exercice précédent (clos le {dmy(a.previous.periodEnd)}) : résultat {m(a.previous.netResult)}.</p>}
      <Fine>La répartition des recettes entre droits TV, billetterie et partenaires, la part des joueurs dans les rémunérations et l’échéancier des dettes ne sont pas publiés : ce sont des estimations du jeu.</Fine>
    </section>
  );
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** Graphiques de la saison : courbe de trésorerie et barres d'entrées/sorties par mois (grand livre du club). */
function FinanceCharts({ career }: { career: Career }) {
  const f = career.world.finance[career.clubId]!;
  const ledger = career.world.ledger[career.clubId] ?? [];
  const { curve, months } = useMemo(() => {
    const byDay = new Map<string, number>();
    const byMonth = new Map<string, { inc: number; out: number }>();
    for (const t of ledger) {
      byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.cash);
      const k = t.date.slice(0, 7);
      const m = byMonth.get(k) ?? { inc: 0, out: 0 };
      if (t.cash >= 0) m.inc += t.cash; else m.out -= t.cash;
      byMonth.set(k, m);
    }
    const days = [...byDay.keys()].sort();
    let bal: number = f.cash;
    const pts: number[] = [bal / 100];
    for (let i = days.length - 1; i >= 0; i--) { bal -= byDay.get(days[i]!)!; pts.push(bal / 100); }
    return { curve: pts.reverse(), months: [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-8) };
  }, [ledger.length, career.world.currentDate]);
  const max = Math.max(1, ...months.flatMap(([, m]) => [m.inc, m.out]));
  return (
    <Section icon="euro" title="Trésorerie de la saison" right={<strong className={f.cash < 0 ? 'neg' : ''}>{compactEuros(f.cash / 100)}</strong>}>
      <div className="big-spark"><Sparkline values={curve} width={360} height={90} /></div>
      <div className="fin-legend small"><span>début de saison : {compactEuros(curve[0] ?? 0)}</span><span>bas : {compactEuros(Math.min(...curve))}</span><span>haut : {compactEuros(Math.max(...curve))}</span></div>
      {months.length > 0 && (
        <div className="bars" role="img" aria-label="Entrées et sorties de caisse par mois">
          {months.map(([k, m]) => (
            <div key={k} className="bar-col">
              <div className="bar-pair">
                <span className="b-in" style={{ height: `${(m.inc / max) * 100}%` }} title={`Entrées ${compactEuros(m.inc / 100)}`} />
                <span className="b-out" style={{ height: `${(m.out / max) * 100}%` }} title={`Sorties ${compactEuros(m.out / 100)}`} />
              </div>
              <small>{MONTHS[Number(k.slice(5, 7)) - 1]}</small>
            </div>
          ))}
        </div>
      )}
      <p className="hint"><span className="dot-in" /> entrées <span className="dot-out" /> sorties de caisse par mois (transferts compris).</p>
      <ChartRead period={`depuis le début de l’exercice, ${months.length} derniers mois pour les barres`} unit="euros">
        {(() => {
          const d = (curve.at(-1) ?? 0) - (curve[0] ?? 0);
          const worst = months.reduce<[string, number] | null>((w, [k, m]) => (m.inc - m.out < (w?.[1] ?? 0) ? [k, m.inc - m.out] : w), null);
          return `La caisse a ${d >= 0 ? 'gagné' : 'perdu'} ${compactEuros(Math.abs(d))} depuis le début de l’exercice${worst ? ` ; mois le plus lourd : ${MONTHS[Number(worst[0].slice(5, 7)) - 1]} (${compactEuros(worst[1] / 100)})` : ''}.`;
        })()}
      </ChartRead>
    </Section>
  );
}
