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
  type Career,
  type FundingPurpose,
} from '@president-fc/engine';
import { shortDate } from './format.ts';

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

export function OwnerScreen({ career, onRequest, onAutoFunding }: {
  career: Career;
  onRequest: (purpose: FundingPurpose, euros: number) => void;
  onAutoFunding: (on: boolean) => void;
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

      <LicenceCard career={career} />
    </>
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
