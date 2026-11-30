/**
 * Reprise 0.67 · lot 3 : les organisations de supporters et de la communauté. Chaque organisation a un responsable
 * (portrait), des membres, une caisse, des revendications, une mémoire des faits et des relations avec les autres.
 * Chaque bouton appelle un geste du moteur (rencontre, consultation, financement, refus, arbitrage).
 */
import { useState } from 'react';
import {
  CLAIM_TEXT, LINE_LABEL, cents, arbitrateOrgs, associationOf, consultOrg, formatEuros, fundOrgProject, meetOrg, refuseOrgClaim,
  tieLabel, type Career, type ClaimTopic, type Org,
} from '@president-fc/engine';
import { Avatar } from './Avatar.tsx';
import { shortDate } from '../format.ts';

const FUNDS = [2_000, 5_000, 15_000];

function Meter({ label, v, invert }: { label: string; v: number; invert?: boolean }) {
  const good = invert ? v <= 35 : v >= 60;
  const bad = invert ? v >= 60 : v < 35;
  return (
    <div className="p5-org-meter small">
      <span>{label}</span>
      <span className="gauge-track"><span className="gauge-fill" style={{ width: `${v}%`, background: bad ? 'var(--danger)' : good ? 'var(--ok)' : 'var(--warn)' }} /></span>
      <strong>{v}</strong>
    </div>
  );
}

function OrgCard({ career, o, run }: { career: Career; o: Org; run: (fn: (c: Career) => string) => void }) {
  const [fund, setFund] = useState(false);
  const colors = career.world.clubs[career.clubId]!.colors ?? ['#3fb950', '#ffffff'];
  return (
    <article className="p5-org" data-testid="org-card" data-kind={o.kind}>
      <header className="p5-org-head">
        <Avatar kind="supporter" colors={colors} seed={o.leader.id} age={o.leader.age} label={o.leader.name} size={44} mood={o.trust} />
        <div>
          <strong>{o.name}</strong>
          <div className="small muted-c">{o.leader.name}, {o.leader.age} ans · {LINE_LABEL[o.leader.line]} · responsable depuis le {shortDate(o.leader.since)}</div>
          <div className="small">{o.members.toLocaleString('fr-BE')} membres · caisse {formatEuros(cents(o.treasury))}{o.splitFrom ? ' · issu d’une scission' : ''}</div>
        </div>
      </header>
      <Meter label="Confiance envers vous" v={o.trust} />
      <Meter label="Tensions internes" v={o.tension} invert />
      {(o.dependence > 0 || o.suspicion > 0) && <Meter label="Soupçon de récupération" v={o.suspicion} invert />}
      {o.claims.length > 0 ? (
        <ul className="p5-org-claims small" data-testid="org-claims">
          {o.claims.map((k) => (
            <li key={k.topic}>
              <span>« {CLAIM_TEXT[k.topic]} » <span className="muted-c">depuis le {shortDate(k.since)}</span></span>
              <span className="p5-org-actions">
                <button type="button" className="secondary" onClick={() => run((c) => consultOrg(c, o.id, k.topic as ClaimTopic))}>Consulter</button>
                <button type="button" className="link small" onClick={() => run((c) => refuseOrgClaim(c, o.id, k.topic as ClaimTopic))}>Refuser</button>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="small muted-c">Aucune revendication en cours.</p>}
      <div className="p5-org-actions">
        <button type="button" className="secondary" data-testid="org-meet" onClick={() => run((c) => meetOrg(c, o.id))}>Rencontrer {o.leader.name.split(' ')[0]}</button>
        <button type="button" className="link small" onClick={() => setFund(!fund)}>Financer un projet</button>
      </div>
      {fund && (
        <div className="p5-org-actions small">
          {FUNDS.map((e) => <button key={e} type="button" className="secondary" onClick={() => { setFund(false); run((c) => fundOrgProject(c, o.id, e)); }}>{e.toLocaleString('fr-BE')} €</button>)}
        </div>
      )}
      {o.memory.length > 0 && (
        <details className="small">
          <summary>Ce dont ils se souviennent</summary>
          <ul>{o.memory.slice(0, 6).map((m, i) => <li key={i}><span className="muted-c">{shortDate(m.date)}</span> {m.text}</li>)}</ul>
        </details>
      )}
    </article>
  );
}

export function AssociationPanel({ career, run }: { career: Career; run: (fn: (c: Career) => string) => void }) {
  const st = associationOf(career);
  const pairs: { a: Org; b: Org; v: number }[] = [];
  for (let i = 0; i < st.orgs.length; i++) for (let j = i + 1; j < st.orgs.length; j++) {
    const a = st.orgs[i]!, b = st.orgs[j]!;
    const v = st.ties[[a.id, b.id].sort().join('|')] ?? 50;
    if (v <= 35 || v >= 65) pairs.push({ a, b, v });
  }
  pairs.sort((x, y) => x.v - y.v);
  return (
    <section className="card p5-association" data-testid="association-panel">
      <h2>Supporters et communauté</h2>
      <div className="p5-org-grid">
        {st.orgs.map((o) => <OrgCard key={o.id} career={career} o={o} run={run} />)}
      </div>
      <h3>Entre les groupes</h3>
      {pairs.length === 0 ? <p className="small muted-c">Pas de conflit ni d’alliance marquée.</p> : (
        <ul className="p5-org-ties small" data-testid="org-ties">
          {pairs.map(({ a, b, v }) => (
            <li key={`${a.id}${b.id}`}>
              <span><b>{a.name}</b> et <b>{b.name}</b> : {tieLabel(v)}</span>
              {v <= 40 && (
                <span className="p5-org-actions">
                  <button type="button" className="link small" onClick={() => run((c) => arbitrateOrgs(c, a.id, b.id))}>Donner raison à {a.name}</button>
                  <button type="button" className="link small" onClick={() => run((c) => arbitrateOrgs(c, b.id, a.id))}>Donner raison à {b.name}</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
