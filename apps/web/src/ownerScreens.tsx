import { useState } from 'react';
import {
  BOARD_RULES,
  LICENCE_CALENDAR,
  boardOf,
  cents,
  formatEuros,
  fundingLeft,
  fundingNeed,
  leagueSituation,
  licenceStatus,
  COMPARABLES,
  INVESTOR_PROFILES,
  SHAREHOLDING_RULES,
  acceptanceChance,
  clubValuation,
  evMultiple,
  pendingOffer,
  shareholdingOf,
  type Career,
  type FundingPurpose,
  solarOf,
} from '@president-fc/engine';
import { shortDate } from './format.ts';
import { InfoTip } from './ui.tsx';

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
            <p><strong>{o.name}</strong></p>
            <p className="small">
              {KIND_LABEL[o.kind] ?? o.kind}, {o.country}
              {o.since ? `, depuis ${o.since}` : ''}
              {o.share !== undefined ? `, ${o.share} % des actions` : ''}.
            </p>
            {o.details && <p className="small">{o.details}</p>}
            <p className="muted small">Sources : {o.sources.join(' ; ')}.</p>
          </>
        ) : (
          <p className="small">L’actionnariat de ce club n’est pas publié. Le jeu n’invente pas d’actionnaire : le conseil d’administration joue ce rôle.</p>
        )}
      </section>

      <section className="card">
        <h2>Confiance et objectif</h2>
        <p className="small">Confiance : <strong>{b.confidence}/100</strong></p>
        <span className="bar" aria-hidden="true"><span style={{ width: `${b.confidence}%`, background: b.confidence < BOARD_RULES.warning ? 'var(--danger, #e5484d)' : undefined }} /></span>
        <p className="small">Objectif de la saison : <strong>{b.objective.label}</strong> ({b.objective.position}e place au plus).{sit && sit.played > 0 ? ` Aujourd’hui : ${sit.position}e.` : ''}</p>
        <p className="muted small">
          Sous {BOARD_RULES.warning}, l’actionnaire vous avertit ; sous {BOARD_RULES.dismissal}, il met fin à votre mandat. La confiance bouge chaque mois selon le classement,
          les dettes échues et les points retirés par la Commission des licences, puis à la fin de la saison. L’objectif suit la valeur de l’effectif.
        </p>
      </section>

      <section className="card">
        <h2>Apports de l’actionnaire</h2>
        <p className="small">Enveloppe de la saison : <strong>{eur(b.envelopeEuros)}</strong>, dont {eur(b.grantedThisSeason)} déjà apportés. Reste : <strong>{eur(left)}</strong>.</p>
        <p className="muted small">{b.envelopeBasis}</p>
        <p className="small">
          Besoins chiffrés par le directeur financier : dettes à couvrir {eur(need.debts)}, fonds propres à compléter {eur(need.equity)}.
        </p>
        <label className="field"><span>Objet de la demande</span>
          <select value={purpose} onChange={(e) => setPurpose(e.target.value as FundingPurpose)}>
            {(Object.keys(PURPOSE_LABEL) as FundingPurpose[]).map((k) => <option key={k} value={k}>{PURPOSE_LABEL[k]}</option>)}
          </select>
        </label>
        <label className="field"><span>Montant demandé (€)</span>
          <input type="number" inputMode="numeric" min={0} step={50_000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        </label>
        <button className="secondary block" disabled={ended || amount <= 0} onClick={() => onRequest(purpose, amount)}>Demander l’apport</button>
        <p className="muted small">
          L’actionnaire couvre les dettes et les fonds propres exigés tant que sa confiance dépasse {BOARD_RULES.rescue}. Il ne finance des recrues qu’au-dessus de {BOARD_RULES.investment}.
          Chaque apport entame sa patience.
        </p>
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
        <p className="small">{solarOf(career).supporterShares ? 'La coopérative des panneaux solaires du stade est ouverte aux supporters.' : 'Aucune coopérative ouverte aux supporters pour l’instant.'} Modèle réel du Lierse : parts dès 250 €, rendement jusqu’à 6 % brut par an (VRT NWS, 16/04/2026). Les supporters investissent dans la coopérative, pas dans les actions du club : ils n’ont pas de voix à l’assemblée générale.</p>
        <p className="muted small">À ouvrir depuis Club &gt; Stade, carte Panneaux solaires.</p>
      </section>
      <LicenceCard career={career} />
    </>
  );
}

const mEur = (euros: number) => `${(euros / 1e6).toFixed(1).replace('.', ',')} M€`;
const x2 = (n: number) => `${n.toFixed(2).replace('.', ',')}×`;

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
        Produits de référence : {mEur(v.revenueEuros)} ({v.revenueBasis}). Dette nette : {mEur(v.netDebtEuros)}.
        Multiples des transactions belges : {x2(v.multiples.low)} à {x2(v.multiples.high)} les produits.
        <InfoTip>
          Valeur des actions = produits d’exploitation × multiple − dette nette. Les multiples viennent de vraies opérations belges, rapportées aux comptes déposés à la BNB à ce moment :
          {COMPARABLES.map((x) => (
            <span key={x.club} style={{ display: 'block', marginTop: 4 }}>
              <strong>{x.club}, {x.date}</strong> : {x.deal} Multiple {x2(evMultiple(x))} ({x.accounts}{x.note ? ` ; ${x.note}` : ''}). Source : {x.sources.join(', ')}.
            </span>
          ))}
          <span style={{ display: 'block', marginTop: 4 }}>C’est une estimation : les autres prix de rachat belges (Standard, RWDM, Antwerp) ne sont pas publiés. Une saison exceptionnelle (ventes de joueurs, Ligue des champions) gonfle la valeur.</span>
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
          <h3>{o.kind === 'rachat' ? 'Offre de rachat' : 'Entrée au capital'} : {INVESTOR_PROFILES[o.profile].label}</h3>
          <p className="small">
            {o.kind === 'rachat'
              ? <>Rachat de 100 % des actions pour <strong>{o.euros > 0 ? mEur(o.euros) : '0 €, avec reprise des dettes'}</strong>.</>
              : <>Apport de <strong>{mEur(o.euros)}</strong> d’argent frais contre <strong>{String(o.stake).replace('.', ',')} %</strong> du capital (valeur supposée : {mEur(o.impliedEquity)}).</>}
            {' '}Modèle réel : {INVESTOR_PROFILES[o.profile].model}.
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
          {past.map((x) => <li key={x.id}><span>{shortDate(x.date)} · {INVESTOR_PROFILES[x.profile].label}</span><strong>{x.status === 'accepted' ? 'acceptée' : 'refusée'}</strong></li>)}
        </ul>
      )}
      <p className="muted small">
        Profils sans nom, tirés des opérations belges réelles de 2021 à 2026 (fonds américains, groupes multiclubs, entrepreneurs belges, investisseurs du Golfe).
        Fréquence : une dizaine d’opérations en cinq ans pour environ 34 clubs professionnels, soit environ 6 % par club et par saison, davantage si les fonds propres sont négatifs.
      </p>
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
      <p className="muted small">Délais légaux : AG dans les 6 mois de la clôture, dépôt des comptes à la BNB dans les 7 mois (Jubel.be, 13/05/2026). La date du 15 octobre est une règle du jeu.</p>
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
      <p className="muted small">Règles : LexGO (24/03/2026), décision RFC Liège du 24/04/2026 (rbfa.be), Sporza (03/03, 10/04, 22/05/2026). Stade D1 : 8 000 places dont 5 000 assises.</p>
    </section>
  );
}

/** Écran de fin de mandat : le président a été démis, ou le club a quitté les divisions jouées. */
export function CareerEndedScreen({ career, onNewGame, onOpenSaves }: { career: Career; onNewGame: () => void; onOpenSaves: () => void }) {
  const club = career.world.clubs[career.clubId]!;
  return (
    <section className="card">
      <h2>Fin de mandat</h2>
      <p>{career.ended?.reason ?? 'Votre mandat à la tête du club est terminé.'}</p>
      <p className="small">{club.name}, {career.ended ? shortDate(career.ended.date) : ''}. L’historique, les comptes et les messages restent consultables.</p>
      <button className="primary block" onClick={onNewGame}>Nouvelle partie</button>
      <button className="secondary block" onClick={onOpenSaves}>Reprendre un point de restauration</button>
    </section>
  );
}
