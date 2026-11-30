/** Mode propriétaire : « Mon patrimoine » (fortune privée) et « Propriété » (actions du club, opérations avec le club). */
import { useState } from 'react';
import { ASSET_CLASSES, CONTROL_TEXT, OWNER_RULES, holdingSetupCost, investorLabel, shareholderPayer, taxOf, taxPct, wealthTaxBase, wealthTaxDue, borrowCapacity, cents, clubEquityValue, controlLevel, distributable, formatEuros, fxOf, perEur, fundingNeed, guaranteeCapacity, me, ownerLoansToClub, ownerState, pendingOffer, sharePrice, stakePct, totalShares, wealth, type AssetKind, type Career, currencySymbol, step } from '@president-fc/engine';
import { shortDate } from './format.ts';
import { compactEuros } from './ui.tsx';
import { LicenceCard } from './ownerScreens.tsx';

const eur = (minor: number) => formatEuros(cents(Math.round(minor)));
const k = (minor: number) => compactEuros(minor / 100);
const pct = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')} %`;

function Amount({ label, value, onChange, max }: { label: string; value: number; onChange: (v: number) => void; max?: number }) {
  return (
    <label className="field">
      <span>{label}{max !== undefined ? ` (au plus ${k(max)})` : ''}</span>
      <input type="number" inputMode="numeric" min={0} step={step(50_000)} value={value || ''} placeholder="0" onChange={(e) => onChange(Math.max(0, Number(e.target.value)))} />
    </label>
  );
}

/* ---------- Mon patrimoine ---------- */

export interface WealthActions {
  onBuy: (kind: AssetKind, euros: number) => void;
  onSell: (id: string, urgent: boolean) => void;
  onBorrow: (kind: 'lombard' | 'hypotheque', euros: number) => void;
  onRepay: (loanId: string) => void;
  onCreateHolding: () => void;
  onFundHolding: (euros: number) => void;
  onHoldingPayOut: (euros: number, kind: 'compte-courant' | 'dividende') => void;
}

export function WealthScreen({ career, actions }: { career: Career; actions: WealthActions }) {
  const o = ownerState(career);
  const w = wealth(career);
  const ended = career.phase === 'ended';
  const [kind, setKind] = useState<AssetKind>('monetaire');
  const [amount, setAmount] = useState(0);
  const [loanKind, setLoanKind] = useState<'lombard' | 'hypotheque'>('lombard');
  const [loanAmount, setLoanAmount] = useState(0);
  const cap = borrowCapacity(career, loanKind);
  return (
    <>
      <section className="card" data-testid="wealth">
        <span className="side-tag private">Argent personnel</span>
        <h2>Mon patrimoine</h2>
        <div className="kpis">
          <div><span>valeur nette</span><strong>{k(w.net)}</strong></div>
          <div><span>liquidités</span><strong style={{ color: w.cash < 0 ? 'var(--danger-text)' : undefined }}>{k(w.cash)}</strong></div>
          <div><span>dettes</span><strong>{k(w.debts)}</strong></div>
        </div>
        <ul className="wealth-bars" aria-label="Composition du patrimoine">
          {([
            ['Placements vendables en 3 jours', w.liquid],
            ['Biens peu liquides (immobilier, entreprise)', w.illiquid],
            ['Vos actions du club (valeur estimée)', w.clubStake],
            ['Prêts au club', w.clubLoans],
            ...(o.holding ? [['Trésorerie de la holding', w.holding] as const] : []),
          ] as const).map(([label, v]) => (
            <li key={label}><span>{label}</span><b>{k(v)}</b><span className="meter" aria-hidden="true"><span className="meter-track"><span className="meter-fill" style={{ width: `${Math.max(2, Math.min(100, (v / Math.max(1, w.liquid + w.illiquid + w.clubStake + w.clubLoans)) * 100))}%` }} /></span></span></li>
          ))}
        </ul>
        <p className="small">
          {Number.isFinite(w.runwayMonths) ? <>Vos liquidités et placements couvrent <strong>{Math.round(w.runwayMonths)} mois</strong> de train de vie et d’échéances.</> : 'Vos revenus couvrent votre train de vie.'}
          {' '}Train de vie {k(o.livingMonthly)} par mois{o.salaryMonthly > 0 ? `, rémunération ${k(o.salaryMonthly)} brute` : ''}.
          {w.guarantees > 0 && <> Garanties données au club : <strong>{k(w.guarantees)}</strong> (non comptées dans les dettes).</>}
        </p>
        {taxOf(o).wealth && <p className="small">{taxOf(o).wealth!.label} : {wealthTaxDue(career) > 0 ? <>environ <strong>{k(wealthTaxDue(career))}</strong> par an sur une base de {k(wealthTaxBase(career))}, payés en janvier.</> : <>rien à payer, votre base ({k(wealthTaxBase(career))}) reste sous le seuil.</>}</p>}
        {o.distressSince && <p className="small warn-text">Découvert personnel depuis le {shortDate(o.distressSince)} : vendez ou empruntez avant la vente d’office de vos biens.</p>}
        <p className="muted small">Seules les liquidités paient une décision. Être riche sur le papier ne suffit pas : un bien doit d’abord être vendu, ou servir de garantie à un emprunt.</p>
      </section>

      <section className="card" data-testid="assets">
        <span className="side-tag private">Argent personnel</span>
        <h2>Actifs</h2>
        <ul className="ledger small">
          {o.assets.map((a) => {
            const cl = ASSET_CLASSES[a.kind];
            const gain = a.value - a.costBasis;
            return (
              <li key={a.id} className="asset-row">
                <span><strong>{a.label}</strong><br /><span className="muted-c">{a.saleOn ? `en vente, acte le ${shortDate(a.saleOn)}` : cl.saleDays <= 3 ? 'vendable tout de suite' : `vente en ${Math.round(cl.saleDays / 30)} mois environ`}{gain !== 0 ? ` · ${gain > 0 ? '+' : ''}${k(gain)}` : ''}</span></span>
                <strong>{k(a.value)}</strong>
                {!a.saleOn && (
                  <span className="asset-actions">
                    <button className="secondary" disabled={ended} onClick={() => actions.onSell(a.id, false)}>{cl.saleDays <= 3 ? 'Vendre' : 'Mettre en vente'}</button>
                    {cl.saleDays > 3 && <button className="secondary" disabled={ended} onClick={() => actions.onSell(a.id, true)}>Vendre vite (−{Math.round(cl.haircut * 100)} %)</button>}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <h3>Investir</h3>
        <label className="field"><span>Placement</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as AssetKind)}>
            {(['monetaire', 'obligations', 'actions', 'immobilier'] as AssetKind[]).map((x) => <option key={x} value={x}>{ASSET_CLASSES[x].label}</option>)}
          </select>
        </label>
        <p className="muted small">Rendement attendu {pct(ASSET_CLASSES[kind].growth + ASSET_CLASSES[kind].income)} par an, {ASSET_CLASSES[kind].vol ? `variation typique ±${Math.round(ASSET_CLASSES[kind].vol * 100)} %` : 'sans variation'}.</p>
        <Amount label={`Montant (${currencySymbol()})`} value={amount} onChange={setAmount} max={Math.max(0, o.cash)} />
        <button className="secondary block" disabled={ended || amount <= 0} onClick={() => actions.onBuy(kind, amount)}>Investir</button>
      </section>

      <section className="card" data-testid="personal-loans">
        <span className="side-tag private">Argent personnel</span>
        <h2>Crédits personnels</h2>
        {o.loans.length ? (
          <ul className="ledger small">
            {o.loans.map((l) => (
              <li key={l.id}><span>{l.label} · {pct(l.rate)} · {k(l.monthlyPayment)} par mois</span><strong>{k(l.outstanding)}</strong>
                <button className="link small" disabled={ended || o.cash < l.outstanding} onClick={() => actions.onRepay(l.id)}>Rembourser</button></li>
            ))}
          </ul>
        ) : <p className="small">Aucun crédit en cours.</p>}
        <div className="segmented wrap">
          {(['lombard', 'hypotheque'] as const).map((x) => <button key={x} className={loanKind === x ? 'on' : ''} onClick={() => setLoanKind(x)}>{x === 'lombard' ? 'Sur le portefeuille' : 'Sur l’immobilier'}</button>)}
        </div>
        <Amount label={`Emprunter (${currencySymbol()})`} value={loanAmount} onChange={setLoanAmount} max={cap} />
        <button className="secondary block" disabled={ended || loanAmount <= 0 || loanAmount * 100 > cap} onClick={() => actions.onBorrow(loanKind, loanAmount)}>Emprunter à {pct(loanKind === 'lombard' ? OWNER_RULES.lombardRate : OWNER_RULES.mortgageRate)}</button>
      </section>

      <HoldingCard career={career} actions={actions} />

      <FxCard career={career} />

      <section className="card" data-testid="wealth-journal">
        <span className="side-tag private">Argent personnel</span>
        <h2>Journal personnel</h2>
        <ul className="ledger small">
          {o.tx.slice(0, 20).map((t, i) => <li key={i}><span>{shortDate(t.date)} · {t.holding ? <em>Holding · </em> : null}{t.label}</span><strong style={{ color: t.amount > 0 ? 'var(--ok-text)' : t.amount < 0 ? 'var(--danger-text)' : undefined }}>{t.amount ? `${t.amount > 0 ? '+' : ''}${k(t.amount)}` : '–'}</strong></li>)}
        </ul>
      </section>
    </>
  );
}

/** Holding personnelle : création, compte courant, distributions. */
function HoldingCard({ career, actions }: { career: Career; actions: WealthActions }) {
  const o = ownerState(career);
  const h = o.holding;
  const t = taxOf(o);
  const ended = career.phase === 'ended' && !o.sold;
  const [amount, setAmount] = useState(0);
  const [mode, setMode] = useState<'apport' | 'compte-courant' | 'dividende'>('apport');
  if (!h) {
    return (
      <section className="card" data-testid="holding">
        <span className="side-tag private">Argent personnel</span>
        <h2>Holding</h2>
        <p className="small">Une société à vous qui détiendrait les actions du club. Elle reçoit les dividendes du club avec le régime des sociétés ({t.holding.regime.toLowerCase()}) et ne vous verse que ce que vous décidez. Une plus-value de vente du club y serait imposée à {taxPct(t.holding.gains)}.</p>
        <p className="muted small">Création : environ {k(holdingSetupCost())} (acte, apport de vos actions, conseils), puis des frais de tenue chaque mois.</p>
        <button className="secondary block" disabled={ended || o.sold !== undefined || o.cash < holdingSetupCost()} onClick={actions.onCreateHolding}>Créer ma holding</button>
      </section>
    );
  }
  const max = mode === 'apport' ? Math.max(0, o.cash) : mode === 'compte-courant' ? Math.min(h.currentAccount, Math.max(0, h.cash)) : Math.max(0, h.cash);
  return (
    <section className="card" data-testid="holding">
      <span className="side-tag private">Votre holding</span>
      <h2>{h.name}</h2>
      <div className="kpis">
        <div><span>trésorerie</span><strong>{k(h.cash)}</strong></div>
        <div><span>vous doit</span><strong>{k(h.currentAccount)}</strong></div>
        <div><span>détient</span><strong>{h.holdsClub && !o.sold ? 'le club' : '–'}</strong></div>
      </div>
      <div className="segmented wrap">
        {([['apport', 'Lui apporter'], ['compte-courant', 'Me rembourser'], ['dividende', 'Me verser un dividende']] as const).map(([x, l]) => <button key={x} className={mode === x ? 'on' : ''} onClick={() => setMode(x)}>{l}</button>)}
      </div>
      <p className="small">{mode === 'apport' ? 'Vous prêtez à la holding (compte courant) : elle pourra financer le club, et vous rembourser plus tard sans impôt.' : mode === 'compte-courant' ? 'La holding vous rend l’argent que vous lui avez apporté : pas d’impôt.' : `Dividende de la holding : ${t.dividendLabel.toLowerCase()}.`}</p>
      <Amount label={`Montant (${currencySymbol()})`} value={amount} onChange={setAmount} max={max} />
      <button className="secondary block" disabled={ended || amount <= 0 || amount * 100 > max} onClick={() => (mode === 'apport' ? actions.onFundHolding(amount) : actions.onHoldingPayOut(amount, mode))}>Valider</button>
    </section>
  );
}

/** Les devises des grands championnats : un club ou un joueur à l'étranger se paie dans sa monnaie. */
function FxCard({ career }: { career: Career }) {
  const o = ownerState(career);
  const fx = fxOf(career.world);
  const start = fx.history[0]!;
  const rows = ['USD', 'GBP', 'JPY', 'MXN', 'ARS', 'MAD', 'NZD'].map((c) => {
    const now = perEur(career.world, c)!;
    const then = perEur(career.world, c, start.date)!;
    return { c, now, change: then / now - 1 };
  });
  return (
    <section className="card" data-testid="fx">
      <span className="side-tag private">Argent personnel</span>
      <h2>Devises</h2>
      <p className="small">Votre patrimoine est tenu en {o.currency}. Pour 1 € aujourd’hui :</p>
      <ul className="ledger small">
        {rows.map((r) => (
          <li key={r.c}>
            <span>{r.c}</span>
            <strong>{r.now.toLocaleString('fr-FR', { maximumFractionDigits: r.now >= 100 ? 0 : 3 })}</strong>
            <span style={{ color: Math.abs(r.change) < 0.005 ? undefined : r.change > 0 ? 'var(--ok-text)' : 'var(--danger-text)', minWidth: 64, textAlign: 'right' }}>
              {Math.abs(r.change) < 0.0005 ? '=' : `${r.change > 0 ? '+' : ''}${(r.change * 100).toFixed(1).replace('.', ',')} %`}
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small">Variation de chaque devise face à l’euro depuis le {shortDate(start.date)}. Les taux bougent chaque mois.</p>
    </section>
  );
}

/* ---------- Propriété du club ---------- */

export interface PropertyActions {
  onCapital: (euros: number) => void;
  onLend: (euros: number, years: number) => void;
  onRepayment: (euros: number) => void;
  onGuarantee: (euros: number) => void;
  onDividend: (euros: number) => void;
  onBuyShares: (holderId: string, shares: number) => void;
  onOffer: (offerId: string, accept: boolean) => void;
  onForSale: (on: boolean) => void;
}

type Op = 'capital' | 'pret' | 'garantie' | 'dividende' | 'remboursement';
const OPS_BASE: Record<Op, { label: string; text: string }> = {
  capital: { label: 'Capital', text: 'Augmentation de capital : l’argent devient des fonds propres du club, en échange de nouvelles actions. Il ne vous sera pas remboursé.' },
  pret: { label: 'Prêt', text: 'Prêt d’actionnaire : le club vous doit l’argent et vous rembourse chaque mois avec intérêts (4 %). Ses fonds propres ne bougent pas.' },
  garantie: { label: 'Garantie', text: 'Garantie personnelle : la banque prête au club (5 %) parce que vous répondez sur vos biens. Rien ne sort de votre poche… tant que le club paie.' },
  dividende: { label: 'Dividende', text: 'Dividende voté par l’assemblée : chaque actionnaire touche sa part. Possible seulement avec des réserves distribuables et une trésorerie suffisante.' },
  remboursement: { label: 'Remboursement', text: 'Le club vous rembourse par anticipation vos prêts d’actionnaire, si sa trésorerie le permet.' },
};

function opsFor(career: Career): Record<Op, { label: string; text: string }> {
  const o = ownerState(career);
  const t = taxOf(o);
  const viaH = shareholderPayer(o) === 'holding';
  return {
    ...OPS_BASE,
    capital: { ...OPS_BASE.capital, text: OPS_BASE.capital.text + (viaH ? ` C’est ${o.holding!.name} qui souscrit, sur sa trésorerie.` : '') },
    pret: { ...OPS_BASE.pret, text: viaH ? `Prêt de ${o.holding!.name} : le club lui doit l’argent et la rembourse chaque mois avec intérêts (4 %), imposés dans la holding à ${taxPct(t.holding.corporateRate)}.` : `${OPS_BASE.pret.text} Impôt sur les intérêts : ${taxPct(t.interest)}.` },
    dividende: { ...OPS_BASE.dividende, text: `${OPS_BASE.dividende.text} ${viaH ? `Votre part va à ${o.holding!.name} (${t.holding.regime.toLowerCase()}).` : `Votre part : ${t.dividendLabel.toLowerCase()}.`}` },
  };
}

export function PropertyScreen({ career, actions }: { career: Career; actions: PropertyActions }) {
  const o = ownerState(career);
  const OPS = opsFor(career);
  const payerCash = shareholderPayer(o) === 'holding' ? o.holding!.cash : o.cash;
  const ended = career.phase === 'ended';
  const total = totalShares(o);
  const price = sharePrice(career);
  const level = controlLevel(o);
  const need = fundingNeed(career);
  const dist = distributable(career);
  const gCap = guaranteeCapacity(career);
  const lent = ownerLoansToClub(career);
  const offer = pendingOffer(career);
  const [op, setOp] = useState<Op>(need.debts + need.equity > 0 ? 'capital' : 'pret');
  const [amount, setAmount] = useState(Math.max(need.debts, need.equity, 0));
  const [years, setYears] = useState(5);
  const max = op === 'capital' || op === 'pret' ? Math.max(0, payerCash) : op === 'garantie' ? gCap : op === 'dividende' ? dist.amount : lent;
  const run = () => {
    if (op === 'capital') actions.onCapital(amount);
    else if (op === 'pret') actions.onLend(amount, years);
    else if (op === 'garantie') actions.onGuarantee(amount);
    else if (op === 'dividende') actions.onDividend(amount);
    else actions.onRepayment(amount);
  };
  return (
    <>
      <section className="card" data-testid="property">
        <span className="side-tag club">Club · vos actions</span>
        <h2>Propriété du club</h2>
        <div className="kpis">
          <div><span>votre part</span><strong>{pct(stakePct(o))}</strong></div>
          <div><span>valeur du club</span><strong>{k(clubEquityValue(career))}</strong></div>
          <div><span>vos actions</span><strong>{k(clubEquityValue(career) * stakePct(o))}</strong></div>
        </div>
        <ul className="captable" aria-label="Actionnaires">
          {o.holders.map((h) => (
            <li key={h.id}>
              <span className="ct-bar" style={{ width: `${(h.shares / total) * 100}%`, background: h.kind === 'proprietaire' ? 'var(--brand-text)' : h.kind === 'associe' ? 'var(--info)' : 'var(--neutral)' }} />
              <span className="ct-label">{h.kind === 'proprietaire' ? (shareholderPayer(o) === 'holding' ? `Vous, via ${o.holding!.name}` : 'Vous') : h.label}</span>
              <b>{pct(h.shares / total)}</b>
              {h.kind !== 'proprietaire' && !ended && (
                <button className="link small" disabled={payerCash < h.shares * price * (1 + OWNER_RULES.controlPremium)} onClick={() => actions.onBuyShares(h.id, h.shares)}>
                  Racheter ({k(h.shares * price * (1 + OWNER_RULES.controlPremium))})
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="small"><strong>{level === 'statuts' ? 'Contrôle total' : level === 'majorite' ? 'Majorité' : 'Minorité'}</strong> : {CONTROL_TEXT[level]}</p>
        <p className="muted small">Une action, une voix. {me(o).costBasis > 0 ? `Vos actions vous ont coûté ${k(me(o).costBasis)}.` : 'Vous avez hérité de vos actions.'} Le prix d’un rachat va au vendeur, jamais au club.</p>
      </section>

      <section className="card" data-testid="owner-ops">
        <span className="side-tag private">Personnel</span> <span className="side-tag club">→ Club</span>
        <h2>Financer le club, ou en tirer un revenu</h2>
        {need.debts + need.equity > 0
          ? <p className="small warn-text">Le directeur financier chiffre les besoins : {need.debts > 0 ? `${k(need.debts * 100)} de dettes échues ou prévues` : ''}{need.debts > 0 && need.equity > 0 ? ' et ' : ''}{need.equity > 0 ? `${k(need.equity * 100)} de fonds propres pour la licence` : ''}.</p>
          : <p className="small">Le directeur financier ne voit pas de besoin urgent.</p>}
        <div className="segmented wrap ops-tabs">
          {(Object.keys(OPS) as Op[]).map((x) => <button key={x} className={op === x ? 'on' : ''} onClick={() => setOp(x)}>{OPS[x].label}</button>)}
        </div>
        <p className="small">{OPS[op].text}</p>
        {op === 'dividende' && dist.amount <= 0 && <p className="small warn-text">{dist.reason}</p>}
        <Amount label={`Montant (${currencySymbol()})`} value={amount} onChange={setAmount} max={max} />
        {op === 'pret' && (
          <label className="field"><span>Durée</span>
            <select value={years} onChange={(e) => setYears(Number(e.target.value))}>{[2, 3, 5, 7, 10].map((y) => <option key={y} value={y}>{y} ans</option>)}</select>
          </label>
        )}
        <button className="primary block" disabled={ended || amount <= 0 || amount * 100 > max} onClick={run}>
          {op === 'capital' ? 'Apporter au capital' : op === 'pret' ? 'Prêter au club' : op === 'garantie' ? 'Garantir le prêt bancaire' : op === 'dividende' ? 'Voter le dividende' : 'Demander le remboursement'}
        </button>
        {lent > 0 && <p className="muted small">Le club vous doit {k(lent)} (prêts d’actionnaire).</p>}
      </section>

      <section className="card" data-testid="owner-offers">
        <span className="side-tag club">Club · capital</span>
        <h2>Investisseurs</h2>
        {offer ? (
          <div className="offer">
            <h3>{offer.kind === 'rachat' ? 'Offre de rachat' : 'Entrée au capital'} : {investorLabel(career.world.country, offer.profile)}</h3>
            <p className="small">
              {offer.kind === 'rachat'
                ? <>Rachat de 100 % pour <strong>{eur(offer.euros * 100)}</strong>. Votre part : <strong>{eur(offer.euros * 100 * stakePct(o))}</strong>, avant impôt sur la plus-value. Vous gardez votre fortune et pourrez racheter un autre club du pays.</>
                : <>Apport de <strong>{eur(offer.euros * 100)}</strong> au club contre <strong>{String(offer.stake).replace('.', ',')} %</strong> du capital : votre part passerait à {pct(stakePct(o) * (1 - offer.stake / 100))}.</>}
            </p>
            <p className="muted small">Répondez avant le {shortDate(offer.decisionDate)}.</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="primary" disabled={ended} onClick={() => actions.onOffer(offer.id, true)}>Accepter</button>
              <button className="secondary" disabled={ended} onClick={() => actions.onOffer(offer.id, false)}>Refuser</button>
            </div>
          </div>
        ) : <p className="small">{o.forSale ? `Club en vente depuis le ${shortDate(o.forSale)} : une banque d’affaires cherche un acheteur, une offre arrive en général en quelques mois.` : 'Aucune offre en cours. Les investisseurs se manifestent quelques fois par décennie, plus souvent quand le club va mal.'}</p>}
        {stakePct(o) > 0.5 && !ended && <button className="secondary block" data-testid="for-sale" onClick={() => actions.onForSale(!o.forSale)}>{o.forSale ? 'Retirer le club de la vente' : 'Mettre le club en vente'}</button>}
      </section>
      {(career.world.country ?? 'BEL') === 'BEL' && <LicenceCard career={career} />}
    </>
  );
}
