import { useState } from 'react';
import { purchasableClubs, clubPurchase, type Payer, BOARD_RULES, LICENCE_CALENDAR, boardOf, cents, formatEuros, fundingLeft, fundingNeed, leagueSituation, licenceStatus, investorLabel, SHAREHOLDING_RULES, acceptanceChance, clubValuation, pendingOffer, shareholdingOf, type Career, type FundingPurpose, solarOf, currencySymbol, formatCompact, step } from '@president-fc/engine';
import { shortDate } from './format.ts';
import { InfoTip, Fine } from './ui.tsx';

const eur = (euros: number) => formatEuros(cents(Math.round(euros * 100)));
const eurCents = (c: number) => formatEuros(cents(Math.round(c)));

const KIND_LABEL: Record<string, string> = {
  personne: 'Personne privée',
  société: 'Société',
  fonds: 'Fonds d’investissement',
  'groupe multiclubs': 'Groupe multiclubs',
  association: 'Association sans but lucratif',
  consortium: 'Consortium',
};

const PURPOSE_LABEL: Record<FundingPurpose, string> = {
  dettes: 'Régler des dettes échues',
  'fonds-propres': 'Renforcer les fonds propres (licence)',
  recrutement: 'Financer le recrutement',
  saison: 'Couvrir le déficit prévu de la saison',
};

export function OwnerScreen({ career, onRequest, onAutoFunding, onAdvise }: {
  career: Career;
  onRequest: (purpose: FundingPurpose, euros: number) => void;
  onAutoFunding: (on: boolean) => void;
  onAdvise: (offerId: string, advice: 'for' | 'against') => void;
}) {
  const b = boardOf(career);
  const o = b.owner;
  const need = fundingNeed(career);
  const left = fundingLeft(career);
  const sit = leagueSituation(career.world, career.season).get(career.clubId);
  const club = career.world.clubs[career.clubId]!;
  const [purpose, setPurpose] = useState<FundingPurpose>(need.debts > 0 ? 'dettes' : need.equity > 0 ? 'fonds-propres' : 'recrutement');
  const [amount, setAmount] = useState(Math.max(need.debts, need.equity, 0));
  const ended = career.phase === 'ended';

  return (
    <>
      <section className="card">
        <h2>Actionnaire</h2>
        {o ? (
          <>
            <p><strong>Actionnaire principal</strong> · {(KIND_LABEL[o.kind] ?? o.kind).toLowerCase()}</p>
            <p className="small">Il fixe l’objectif de la saison, finance le club dans la limite de son enveloppe et juge votre mandat.</p>
          </>
        ) : (
          <p className="small">Le conseil d’administration représente les actionnaires.</p>
        )}
      </section>

      <section className="card">
        <h2>Confiance et objectif</h2>
        <p className="small">Confiance : <strong>{b.confidence}/100</strong></p>
        <span className="bar" aria-hidden="true"><span style={{ width: `${b.confidence}%`, background: b.confidence < BOARD_RULES.warning ? 'var(--danger, #e5484d)' : undefined }} /></span>
        <p className="small">Objectif de la saison : <strong>{b.objective.label}</strong> ({b.objective.position}e place au plus).{sit && sit.played > 0 ? ` Aujourd’hui : ${sit.position}e.` : ''}</p>
        <Fine>
          Sous {BOARD_RULES.warning}, l’actionnaire vous avertit ; sous {BOARD_RULES.dismissal}, il met fin à votre mandat. La confiance bouge chaque mois selon le classement,
          les dettes échues et les points retirés par la Commission des licences, puis à la fin de la saison. L’objectif suit la valeur de l’effectif.
        </Fine>
      </section>

      <section className="card">
        <h2>Apports de l’actionnaire</h2>
        <p className="small">Enveloppe de la saison : <strong>{eur(b.envelopeEuros)}</strong>, dont {eur(b.grantedThisSeason)} déjà apportés. Reste : <strong>{eur(left)}</strong>.</p>
        <Fine>{b.envelopeBasis}</Fine>
        <p className="small">
          Besoins chiffrés par le directeur financier : dettes à couvrir {eur(need.debts)}, fonds propres à compléter {eur(need.equity)}.
        </p>
        <label className="field"><span>Objet de la demande</span>
          <select value={purpose} onChange={(e) => setPurpose(e.target.value as FundingPurpose)}>
            {(Object.keys(PURPOSE_LABEL) as FundingPurpose[]).map((k) => <option key={k} value={k}>{PURPOSE_LABEL[k]}</option>)}
          </select>
        </label>
        <label className="field"><span>Montant demandé ({currencySymbol()})</span>
          <input type="number" inputMode="numeric" min={0} step={step(50_000)} value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        </label>
        <button className="secondary block" disabled={ended || amount <= 0} onClick={() => onRequest(purpose, amount)}>Demander l’apport</button>
        <Fine>
          L’actionnaire couvre les dettes et les fonds propres exigés tant que sa confiance dépasse {BOARD_RULES.rescue}. Il ne finance des recrues qu’au-dessus de {BOARD_RULES.investment}.
          Chaque apport entame sa patience.
        </Fine>
        <label className="toggle">
          <input type="checkbox" checked={career.autoFunding !== false} disabled={ended} onChange={(e) => onAutoFunding(e.target.checked)} />
          <span>Le directeur financier demande lui-même les apports nécessaires (le 25 du mois pour les dettes, mi-juin pour les fonds propres)</span>
        </label>
        {!club.staffIds.DAF && <p className="muted small">Aucun directeur financier en poste : les demandes automatiques sont suspendues.</p>}
        {b.requests.length > 0 && (
          <ul className="ledger small">
            {[...b.requests].reverse().slice(0, 8).map((r, i) => (
              <li key={i}><span>{shortDate(r.date)} · {PURPOSE_LABEL[r.purpose]} : {r.answer}</span><strong>{r.granted > 0 ? eur(r.granted) : 'refusé'}</strong></li>
            ))}
          </ul>
        )}
      </section>

      <ValuationCard career={career} />
      <OffersCard career={career} onAdvise={onAdvise} />
      <AgCard career={career} />
      <section className="card" data-testid="supporter-coop">
        <h2>Parts des supporters</h2>
        <p className="small">{solarOf(career).supporterShares ? 'La coopérative des panneaux solaires du stade est ouverte aux supporters.' : 'Aucune coopérative ouverte aux supporters pour l’instant.'} Les parts commencent à 250 €, pour un rendement qui peut atteindre 6 % brut par an. Les supporters investissent dans la coopérative, pas dans les actions du club : ils n’ont pas de voix à l’assemblée générale.</p>
        <p className="muted small">À ouvrir depuis Club &gt; Stade, carte Panneaux solaires.</p>
      </section>
      {(career.world.country ?? 'BEL') === 'BEL' && <LicenceCard career={career} />}
    </>
  );
}

const mEur = (euros: number) => formatCompact(euros);

/** Valeur estimée des actions, par les transactions belges réelles. */
function ValuationCard({ career }: { career: Career }) {
  const v = clubValuation(career);
  return (
    <section className="card" data-testid="valuation">
      <h2>Valeur du club</h2>
      <div className="kpis">
        <div><span className="muted small">basse</span><strong>{mEur(v.equity.low)}</strong></div>
        <div><span className="muted small">centrale</span><strong>{mEur(v.equity.mid)}</strong></div>
        <div><span className="muted small">haute</span><strong>{mEur(v.equity.high)}</strong></div>
      </div>
      <p className="small">
        Produits de référence : {mEur(v.revenueEuros)}. Dette nette : {mEur(v.netDebtEuros)}.
        <InfoTip>
          Valeur des actions = produits d’exploitation × multiple − dette nette. Le multiple est calibré sur de vraies opérations de rachat de clubs. C’est une estimation : une saison exceptionnelle (ventes de joueurs, Ligue des champions) gonfle la valeur.
        </InfoTip>
      </p>
    </section>
  );
}

function OffersCard({ career, onAdvise }: { career: Career; onAdvise: (offerId: string, advice: 'for' | 'against') => void }) {
  const s = shareholdingOf(career);
  const o = pendingOffer(career);
  const past = s.offers.filter((x) => x.status !== 'pending').slice(0, 5);
  return (
    <section className="card" data-testid="offers">
      <h2>Investisseurs</h2>
      {o ? (
        <div className="offer">
          <h3>{o.kind === 'rachat' ? 'Offre de rachat' : 'Entrée au capital'} : {investorLabel(career.world.country, o.profile)}</h3>
          <p className="small">
            {o.kind === 'rachat'
              ? <>Rachat de 100 % des actions pour <strong>{o.euros > 0 ? mEur(o.euros) : `${formatEuros(cents(0))}, avec reprise des dettes`}</strong>.</>
              : <>Apport de <strong>{mEur(o.euros)}</strong> d’argent frais contre <strong>{String(o.stake).replace('.', ',')} %</strong> du capital (valeur supposée : {mEur(o.impliedEquity)}).</>}
          </p>
          <p className="small">L’actionnaire tranche le {shortDate(o.decisionDate)}. Chances d’accord avec votre avis actuel : <strong>{Math.round(acceptanceChance(career, o) * 100)} %</strong>.</p>
          {o.kind === 'rachat' && <p className="muted small">Un nouveau propriétaire examine votre bilan (confiance, classement, trésorerie) et vous remplace sous {SHAREHOLDING_RULES.keepPresident}. S’opposer à une vente qui se fait vous coûte sa confiance.</p>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className={o.advice === 'for' ? 'primary' : 'secondary'} disabled={career.phase === 'ended'} onClick={() => onAdvise(o.id, 'for')}>Recommander</button>
            <button className={o.advice === 'against' ? 'primary' : 'secondary'} disabled={career.phase === 'ended'} onClick={() => onAdvise(o.id, 'against')}>Déconseiller</button>
          </div>
        </div>
      ) : (
        <p className="small">Aucune offre en cours.</p>
      )}
      {past.length > 0 && (
        <ul className="ledger small">
          {past.map((x) => <li key={x.id}><span>{shortDate(x.date)} · {investorLabel(career.world.country, x.profile)}</span><strong>{x.status === 'accepted' ? 'acceptée' : 'refusée'}</strong></li>)}
        </ul>
      )}
      <Fine>
        Profils sans nom, inspirés d’opérations réelles (fonds américains, groupes multiclubs, entrepreneurs, investisseurs du Golfe).
        Fréquence : environ 6 % par club et par saison, davantage si les fonds propres sont négatifs.
      </Fine>
    </section>
  );
}

function AgCard({ career }: { career: Career }) {
  const ags = shareholdingOf(career).ags;
  return (
    <section className="card" data-testid="ag">
      <h2>Assemblée générale</h2>
      <p className="small">Chaque année le {dm(SHAREHOLDING_RULES.agDate)} : approbation des comptes clos le 30/06 et vote de la décharge du président et des administrateurs (refusée si la confiance de l’actionnaire passe sous {SHAREHOLDING_RULES.discharge}).</p>
      {ags.length > 0 ? (
        <ul className="ledger small">
          {ags.map((a) => <li key={a.date}><span>{shortDate(a.date)} · exercice {a.fiscalYear} : résultat {mEur(a.resultEuros)}, fonds propres {mEur(a.equityEuros)}</span><strong>{a.discharge ? 'décharge' : 'refus'}</strong></li>)}
        </ul>
      ) : <p className="muted small">Pas encore d’assemblée tenue sous votre présidence.</p>}
      <Fine>Délais légaux : AG dans les 6 mois de la clôture, dépôt des comptes à la BNB dans les 7 mois. La date du 15 octobre est une règle du jeu.</Fine>
    </section>
  );
}

const dm = (md: string) => md.split('-').reverse().join('/');

export function LicenceCard({ career }: { career: Career }) {
  const st = licenceStatus(career.world, career.season, career.clubId);
  const penalties = (career.season.penalties ?? []).filter((p) => p.clubId === career.clubId);
  const d = st.decision;
  const steps: [string, string][] = [
    [LICENCE_CALENDAR.dossier, 'Dépôt du dossier'],
    [LICENCE_CALENDAR.interimCheck, `Contrôle des dettes échues (−3 points si impayées)`],
    [LICENCE_CALENDAR.decision, 'Décision de la Commission des licences'],
    [LICENCE_CALENDAR.final, 'Décision finale, recours devant la C-SAR compris'],
    [LICENCE_CALENDAR.equityTopUp, 'Clôture des comptes : fonds propres contrôlés l’an prochain'],
  ];
  return (
    <section className="card">
      <h2>Licence {career.season.year + 1}-{String(career.season.year + 2).slice(2)}</h2>
      {d ? (
        <p className="small">
          <strong>{d.outcome === 'refused' ? (d.appealUntil ? 'Refusée en première instance' : 'Refusée') : d.outcome === 'D1' ? 'Accordée pour la D1 et la D2' : 'Accordée pour la D2 seulement'}</strong>
          {d.reasons.length ? ` : ${d.reasons.join(' ; ')}.` : '.'}
          {d.appealUntil ? ` Recours possible jusqu’au ${shortDate(d.appealUntil)} : réglez les dettes échues d’ici là.` : ''}
          {d.startPenalty ? ` ${d.startPenalty} point de pénalité au début de la saison suivante.` : ''}
        </p>
      ) : (
        <p className="small">Pas encore de décision : la Commission statue le {dm(LICENCE_CALENDAR.decision)}.</p>
      )}
      <p className="small">
        Fonds propres : <strong>{eurCents(st.equity)}</strong>
        {st.required < 0 ? `, minimum exigé à la prochaine clôture : ${eurCents(st.required)}` : st.equity < 0 ? ', ils devront redevenir positifs d’ici 2028' : ''}.
      </p>
      {penalties.length > 0 && (
        <ul className="small">
          {penalties.map((p, i) => <li key={i}>{shortDate(p.date)} : −{p.points} pt. {p.reason}</li>)}
        </ul>
      )}
      <ul className="small">
        {steps.map(([md, label]) => {
          const date = `${md >= '07-01' ? career.season.year : career.season.year + 1}-${md}`;
          return <li key={md} className={career.world.currentDate >= date ? 'muted' : ''}>{dm(md)} : {label}</li>;
        })}
      </ul>
      <Fine>Stade D1 : 8 000 places dont 5 000 assises.</Fine>
    </section>
  );
}

/** Écran de fin de mandat : le président a été démis, ou le club a quitté les divisions jouées. */
export function CareerEndedScreen({ career, onNewGame, onOpenSaves, onBuyClub }: { career: Career; onNewGame: () => void; onOpenSaves: () => void; onBuyClub?: (clubId: string, via: Payer) => void }) {
  const club = career.world.clubs[career.clubId]!;
  const sold = career.mode === 'owner' && career.owner?.sold;
  return (
    <>
      <section className="card">
        <h2>{sold ? 'Club vendu' : career.mode === 'owner' ? 'Fin de l’aventure' : 'Fin de mandat'}</h2>
        <p>{career.ended?.reason ?? (career.mode === 'owner' ? 'Vous n’êtes plus propriétaire du club.' : 'Votre mandat à la tête du club est terminé.')}</p>
        <p className="small">{club.name}, {career.ended ? shortDate(career.ended.date) : ''}. L’historique, les comptes et les messages restent consultables.</p>
        <button className={sold ? 'secondary block' : 'primary block'} onClick={onNewGame}>Nouvelle partie</button>
        <button className="secondary block" onClick={onOpenSaves}>Reprendre un point de restauration</button>
      </section>
      {sold && onBuyClub && <BuyClubCard career={career} onBuy={onBuyClub} />}
    </>
  );
}

/** Après une vente : les clubs du pays que vous pouvez racheter avec votre fortune (ou votre holding). */
function BuyClubCard({ career, onBuy }: { career: Career; onBuy: (clubId: string, via: Payer) => void }) {
  const o = career.owner!;
  const [via, setVia] = useState<Payer>(o.holding ? 'holding' : 'perso');
  const cash = via === 'holding' ? (o.holding?.cash ?? 0) : o.cash;
  const rows = purchasableClubs(career).map((s) => ({ s, p: clubPurchase(career, s.club.id) }));
  const k = (minor: number) => formatCompact(minor / 100);
  return (
    <section className="card" data-testid="buy-club">
      <h2>Racheter un autre club</h2>
      <p className="small">Vous payez le prix des actions et les frais{via === 'perso' ? ', en partie à crédit' : ''} ; la dette du club reste dans le club.</p>
      {o.holding && (
        <div className="segmented">
          <button className={via === 'perso' ? 'on' : ''} onClick={() => setVia('perso')}>En direct</button>
          <button className={via === 'holding' ? 'on' : ''} onClick={() => setVia('holding')}>Par {o.holding.name}</button>
        </div>
      )}
      <p className="small">Disponible : <strong>{k(cash)}</strong>.</p>
      <ul className="ledger small">
        {rows.map(({ s, p }) => {
          const own = p.price + p.fees - (via === 'perso' ? p.loan : 0);
          return (
            <li key={s.club.id}>
              <span><strong>{s.club.name}</strong><br /><span className="muted-c">{s.divisionName} · {k(p.price)}{via === 'perso' && p.loan > 0 ? `, dont ${k(p.loan)} empruntables` : ''}</span></span>
              <button className="secondary" disabled={own > cash} onClick={() => onBuy(s.club.id, via)}>Racheter</button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
