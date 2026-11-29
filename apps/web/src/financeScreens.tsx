import { useMemo, useState } from 'react';
import {
  CATEGORY_LABEL,
  PARTNER_KIND_LABEL,
  SHARE_METHOD,
  accountsSource,
  effectiveAnnual,
  ageAt,
  balanceSheet,
  cents,
  formatEuros,
  isWindowOpen,
  offerOutlookForPlayer,
  perceivedAbility,
  playerWageBill,
  releasePlayerCost,
  renewalOutlook,
  searchMarket,
  transferBudgetLeft,
  valueOf,
  wageRoom,
  windowLabel,
  type Career,
  type MarketCriteria,
  type Position,
  type TransactionCategory,
} from '@president-fc/engine';
import { POSITION_LABEL, shortDate, thousands } from './format.ts';
import { InfoTip, Radar, Section, Sparkline, compactEuros } from './ui.tsx';
import { playerAbility } from '@president-fc/engine';

const eur = (c: number) => formatEuros(cents(Math.round(c)));
const POSITIONS: Position[] = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];

/* ---------- Finances ---------- */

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
  return (
    <>
      <FinanceCharts career={career} />
      <section className="card">
        <h2>Trésorerie</h2>
        <div className="kpis">
          <div><strong className={f.cash < 0 ? 'neg' : ''}>{eur(f.cash)}</strong><span>en caisse</span></div>
          <div><strong className={result < 0 ? 'neg' : ''}>{eur(result)}</strong><span>résultat de la saison</span></div>
        </div>
        <p className="muted small">Exercice du 1er juillet au 30 juin. La trésorerie et le résultat diffèrent : un achat de joueur sort de la caisse (en deux fois) mais pèse sur le résultat par l’amortissement, mois après mois, sur la durée du contrat.</p>
      </section>

      <section className="card">
        <h2>Compte de résultat {career.season.year}-{String(career.season.year + 1).slice(2)}</h2>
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
        <p className="muted small">Contrôle : actif − dettes − capitaux propres = {eur(bs.check)} (toujours 0).</p>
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

      <section className="card">
        <h2>Budget de la saison</h2>
        <div className="kpis">
          <div><strong>{eur(transferBudgetLeft(career))}</strong><span>transferts restants</span></div>
          <div><strong>{eur(playerWageBill(career.world, club))}</strong><span>salaires joueurs / mois</span></div>
        </div>
        <label className="field"><span>Enveloppe transferts (€)</span>
          <input type="number" inputMode="numeric" min={0} step={50_000} value={bt} onChange={(e) => setBt(Number(e.target.value))} />
        </label>
        <label className="field"><span>Masse salariale maximale des joueurs, par mois (€)</span>
          <input type="number" inputMode="numeric" min={0} step={10_000} value={bw} onChange={(e) => setBw(Number(e.target.value))} />
        </label>
        <button className="secondary block" onClick={() => onBudget(bt * 100, bw * 100)}>Modifier le budget</button>
        <p className="muted small">Le budget encadre le staff : au-delà, le directeur sportif doit vous consulter.</p>
      </section>

      <PartnersCard career={career} />

      <section className="card">
        <h2>Billetterie</h2>
        <p className="small">{thousands(f.seasonTicketHolders)} abonnés · {club.stadiumName ?? 'stade'} : {thousands(club.stadiumCapacity)} places{club.estimated?.includes('capacity') ? ' (estimation)' : ''}.</p>
        <label className="field"><span>Prix moyen d’une place au match (€)</span>
          <input type="number" inputMode="numeric" min={5} max={150} value={match} onChange={(e) => setMatch(Number(e.target.value))} />
        </label>
        <label className="field"><span>Prix moyen de l’abonnement (€), appliqué à la prochaine campagne (1er juillet)</span>
          <input type="number" inputMode="numeric" min={50} max={2000} value={season} onChange={(e) => setSeason(Number(e.target.value))} />
        </label>
        <button className="secondary block" onClick={() => onPrices(match * 100, season * 100)}>Appliquer les prix</button>
        <p className="muted small">Plus cher, le public vient moins nombreux : l’affluence dépend aussi de l’adversaire et de la forme de l’équipe.</p>
      </section>

      <section className="card">
        <h2>Apports en capital</h2>
        <p className="small">Le président ne met pas son argent : les apports viennent de l’actionnaire, qui décide. Demandez-les dans Club, puis Actionnaire.</p>
      </section>

      <section className="card">
        <h2>Dernières écritures</h2>
        <ul className="ledger small">
          {recent.map((t, i) => (
            <li key={i}><span>{shortDate(t.date)} · {t.label}</span><strong className={t.cash < 0 ? 'neg' : ''}>{eur(t.cash)}</strong></li>
          ))}
        </ul>
      </section>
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
              <div>{c.partner ?? (c.kind === 'local' ? c.sector : 'Partenaire non identifié par les sources')}{c.partner && c.kind !== 'local' ? ` · ${c.sector}` : ''}{c.stadiumName ? ` · ${c.stadiumName}` : ''}</div>
              <div className="small">{eur(amount)} par saison{c.estimated ? ' (estimation)' : ' (montant publié)'}{amount < c.annual ? ` · clause de descente : −${c.relegationCutPct} %` : ''} · jusqu’au {dmy(c.end)}{c.endEstimated ? ' (durée estimée)' : ''}</div>
              {c.kind !== 'local' && <div className="muted small">Primes : {eur(c.titleBonus)} pour un titre, {eur(c.europeBonus)} pour une phase de ligue européenne.{c.gamblingLinked ? ' Partenaire lié aux jeux de hasard : contrat arrêté au plus tard le 31/12/2027 (loi).' : ''}</div>}
              {c.source && <div className="muted small">Source : {c.source}</div>}
            </li>
          );
        })}
      </ul>
      {ended.length > 0 && (
        <p className="muted small">Contrats terminés : {ended.map((e) => `${e.partner ?? PARTNER_KIND_LABEL[e.kind]} (${dmy(e.date)}, ${e.reason.toLowerCase()})`).join(' ; ')}.</p>
      )}
      <p className="muted small">Montants non publiés : {SHARE_METHOD}. Le total reste celui des comptes publiés du club. Votre directeur commercial apporte les offres environ quatre mois avant chaque échéance ; ses limites se règlent dans Club, puis Mandats.</p>
    </section>
  );
}

/* ---------- Mercato ---------- */

export function MercatoScreen({ career, onOpenTarget }: { career: Career; onOpenTarget: (playerId: string) => void }) {
  const [position, setPosition] = useState<Position | ''>('');
  const [maxAge, setMaxAge] = useState(0);
  const [freeOnly, setFreeOnly] = useState(false);
  const [maxFee, setMaxFee] = useState(0);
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
        <p className="muted small">Fenêtres belges : 15 juin – 6 septembre et 7 janvier – 3 février. Hors fenêtre, seuls les joueurs libres peuvent signer. Les niveaux affichés sont des estimations de votre cellule de recrutement.</p>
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
              {[0.25, 0.5, 1, 2, 5, 10].map((m) => <option key={m} value={m * 1_000_000}>{m < 1 ? `${m * 1000} k€` : `${m} M€`}</option>)}
            </select>
          </label>
          <label className="toggle"><input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} /><span>Joueurs libres seulement</span></label>
        </div>
        <ul className="market">
          {list.map((x) => (
            <li key={x.player.id}>
              <button onClick={() => onOpenTarget(x.player.id)}>
                <span><strong>{x.player.firstName.charAt(0)}. {x.player.lastName}</strong> · {POSITION_LABEL[x.player.position].toLowerCase()}, {x.age} ans<br /><span className="muted small">{x.clubName}</span></span>
                <span className="right"><strong>{x.perceived.toFixed(1)}</strong><br /><span className="small">{x.ask > 0 ? eur(x.ask) : 'libre'}</span></span>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="muted">Aucun joueur ne correspond.</li>}
        </ul>
      </section>
    </>
  );
}

export function TargetSheet({ career, playerId, onClose, onOffer }: {
  career: Career;
  playerId: string;
  onClose: () => void;
  onOffer: (playerId: string, fee: number, wage: number, years: number) => void;
}) {
  const view = searchMarket(career, {}, 100_000).find((x) => x.player.id === playerId);
  const [fee, setFee] = useState(view ? Math.round(view.ask / 100) : 0);
  const [wage, setWage] = useState(view ? Math.round(view.wage / 100) : 0);
  const [years, setYears] = useState(3);
  if (!view) return null;
  const p = view.player;
  const outlook = offerOutlookForPlayer(career, p.id, cents(fee * 100), cents(wage * 100), years);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <p className="muted small">{view.clubName}</p>
        <h2>{p.firstName} {p.lastName}</h2>
        <p className="small">{POSITION_LABEL[p.position]}, {view.age} ans, {p.nationality}. Niveau estimé : <strong>{view.perceived.toFixed(1)}/20</strong>. Valeur estimée : {eur(view.value)}.</p>
        <p className="small">Contrat actuel : {p.contract ? `jusqu’au ${shortDate(p.contract.end)}, ${eur(p.contract.wageMonthly)}/mois` : 'aucun (joueur libre)'}. Prix demandé : {view.ask > 0 ? eur(view.ask) : 'aucune indemnité'}. Salaire demandé : {eur(view.wage)}/mois.</p>
        <div className="offer">
          <label className="field"><span>Indemnité de transfert (€)</span>
            <input type="number" inputMode="numeric" min={0} step={25_000} value={fee} onChange={(e) => setFee(Number(e.target.value))} />
          </label>
          <label className="field"><span>Salaire mensuel brut (€)</span>
            <input type="number" inputMode="numeric" min={0} step={1_000} value={wage} onChange={(e) => setWage(Number(e.target.value))} />
          </label>
          <label className="field"><span>Durée</span>
            <select value={years} onChange={(e) => setYears(Number(e.target.value))}>
              {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>{y} saison{y > 1 ? 's' : ''}</option>)}
            </select>
          </label>
          <p className="small"><strong>{outlook.label}</strong> ({Math.round(outlook.probability * 100)} %). Paiement : moitié à la signature, moitié dans un an, plus la commission d’agent.</p>
          <button className="primary block" onClick={() => onOffer(p.id, fee * 100, wage * 100, years)}>Faire l’offre</button>
        </div>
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
        <InfoTip>Les notes viennent de l’évaluation du staff, pas de la vérité : plus le recruteur est bon, plus elles sont proches du niveau réel. Il n’existe pas de base publique de notes de joueurs belges ; le niveau de départ de chaque club suit la note de force publiée par footballtransfers.com (relevée le 29/11/2026), répartie entre les joueurs selon leur poste. La note sur 100 est la note sur 20 multipliée par 5.</InfoTip>
      </p>
    </div>
  );
}

/* ---------- Fiche d'un joueur du club ---------- */

export function PlayerSheet({ career, playerId, onClose, onRenew, onRelease, onList }: {
  career: Career;
  playerId: string;
  onClose: () => void;
  onRenew: (playerId: string, wage: number, years: number) => void;
  onRelease: (playerId: string) => void;
  onList: (playerId: string, listed: boolean) => void;
}) {
  const p = career.world.players[playerId];
  const initial = p && p.clubId === career.clubId ? renewalOutlook(career, p.id, p.contract?.wageMonthly ?? cents(0), 2).demand : cents(0);
  const [wage, setWage] = useState(Math.round(initial / 100));
  const [years, setYears] = useState(2);
  if (!p || p.clubId !== career.clubId) return null;
  const outlook = renewalOutlook(career, p.id, cents(wage * 100), years);
  const age = ageAt(p.birthDate, career.world.currentDate);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <h2>{p.firstName} {p.lastName}</h2>
        <p className="small">{POSITION_LABEL[p.position]}, {age} ans, {p.nationality}. Niveau estimé par le staff : <strong>{perceivedAbility(career, p).toFixed(1).replace('.', ',')}/20</strong>.</p>
        <PlayerProfile career={career} p={p} />
        <p className="small">Contrat : {p.contract ? `jusqu’au ${shortDate(p.contract.end)}, ${eur(p.contract.wageMonthly)}/mois` : 'aucun'}. Valeur marchande estimée : {eur(valueOf(career.world, p))}.</p>
        <div className="offer">
          <h3>Prolonger</h3>
          <label className="field"><span>Salaire mensuel brut (€)</span>
            <input type="number" inputMode="numeric" min={0} step={1_000} value={wage} onChange={(e) => setWage(Number(e.target.value))} />
          </label>
          <label className="field"><span>Saisons ajoutées</span>
            <select value={years} onChange={(e) => setYears(Number(e.target.value))}>
              {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <p className="small">Demande estimée : {eur(outlook.demand)}/mois. Chances d’accord : {Math.round(outlook.probability * 100)} %.</p>
          <button className="primary block" onClick={() => onRenew(p.id, wage * 100, years)}>Proposer la prolongation</button>
        </div>
        <div className="offer">
          <h3>Liste des transferts</h3>
          <p className="small">{p.transferListed ? 'Ce joueur est proposé aux autres clubs. Les acheteurs le savent : leurs offres partent de sa valeur, sans prime.' : 'Proposer ce joueur aux autres clubs attire davantage d’offres pendant le mercato, à un prix moins élevé.'}</p>
          <button className="secondary block" onClick={() => onList(p.id, !p.transferListed)}>{p.transferListed ? 'Retirer de la liste des transferts' : 'Mettre sur la liste des transferts'}</button>
        </div>
        <button className="danger block" onClick={() => { if (confirm(`Mettre fin au contrat de ${p.firstName} ${p.lastName} ? Indemnité : ${eur(releasePlayerCost(career.world, p.id))}.`)) onRelease(p.id); }}>
          Mettre fin au contrat ({eur(releasePlayerCost(career.world, p.id))})
        </button>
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
      <h2>Comptes publiés</h2>
      <p className="small">Exercice du {dmy(a.periodStart)} au {dmy(a.periodEnd)}. Le jeu démarre sur ce bilan et sur ce niveau de recettes et de charges.</p>
      <table className="money">
        <tbody>
          {rows.filter(([, v]) => v !== undefined).map(([k, v]) => (
            <tr key={k}><td>{k}</td><td className={v! < 0 ? 'neg' : ''}>{m(v!)}</td></tr>
          ))}
        </tbody>
      </table>
      {a.previous && <p className="muted small">Exercice précédent (clos le {dmy(a.previous.periodEnd)}) : résultat {m(a.previous.netResult)}.</p>}
      <p className="muted small">Source : {accountsSource(a)}. La répartition des recettes entre droits TV, billetterie et partenaires, la part des joueurs dans les rémunérations et l’échéancier des dettes ne sont pas publiés : ce sont des estimations du jeu.</p>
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
    </Section>
  );
}
