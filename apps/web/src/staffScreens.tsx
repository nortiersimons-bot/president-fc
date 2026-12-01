import { useState } from 'react';
import { Fine } from './ui.tsx';
import { counterSponsor, dsPhilosophy, moodLabel, sponsorTalk, DOMAIN_LABEL, ROLE_LABEL, STAFF_ROLES, ageAt, cents, dismissalCost, formatEuros, offerOutlook, staffRating, staffWageBill, totalBy, type Career, type Mandate, type Involvement, involvementOf, type Proposal, type StaffMember, type StaffRole, currencySymbol, step } from '@president-fc/engine';
import { longDate, shortDate } from './format.ts';
import { InvolvementPicker } from './InvolvementPicker.tsx';

const name = (s: StaffMember) => `${s.firstName} ${s.lastName}`;

const SKILL_LABEL: Record<keyof StaffMember['skills'], string> = {
  sport: 'Expertise sportive', finance: 'Finances', negotiation: 'Négociation', people: 'Gestion humaine',
  organisation: 'Organisation', youth: 'Formation', analysis: 'Analyse',
};
const TRAIT_LABEL: Record<keyof StaffMember['personality'], string> = {
  prudence: 'Prudence', ambition: 'Ambition', loyalty: 'Loyauté', audacity: 'Audace', patience: 'Patience', ethics: 'Éthique', riskTolerance: 'Goût du risque',
};

function Bar({ value, max = 20 }: { value: number; max?: number }) {
  return <span className="bar"><span style={{ width: `${(value / max) * 100}%` }} /></span>;
}

/* ---------- Staff ---------- */

export function StaffScreen({ career, onOpenStaff, onMarket }: { career: Career; onOpenStaff: (id: string) => void; onMarket: (role: StaffRole) => void }) {
  const club = career.world.clubs[career.clubId]!;
  const season = String(career.season.year);
  const spentSeason = -totalBy(career.world, club.id, (t) => t.date >= `${season}-07-01` && (t.category === 'staff-wages' || t.category === 'staff-compensation'));
  return (
    <>
      <section className="card">
        <h2>Staff dirigeant</h2>
        <ul className="staff-list">
          {STAFF_ROLES.map((role) => {
            const id = club.staffIds[role];
            const s = id ? career.world.staff[id]! : null;
            return (
              <li key={role}>
                {s ? (
                  <button className="staff-row" onClick={() => onOpenStaff(s.id)}>
                    <span className="muted small">{ROLE_LABEL[role]}</span>
                    <strong>{name(s)}</strong>
                    <span className="small">Note {staffRating(s).toFixed(1)}/20 · {ageAt(s.birthDate, career.world.currentDate)} ans · contrat {s.contractEnd?.slice(0, 4)} · moral {Math.round(s.morale)}</span>
                    {role === 'DS' && <span className="small muted-c">Profil de recrutement : {dsPhilosophy(career).label}</span>}
                  </button>
                ) : (
                  <button className="staff-row vacant" onClick={() => onMarket(role)}>
                    <span className="muted small">{ROLE_LABEL[role]}</span>
                    <strong>Poste vacant</strong>
                    <span className="small">{role === 'COACH' ? 'Un adjoint assure l’intérim. ' : ''}Touchez pour consulter le marché.</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <div className="kpis">
          <div><strong>{formatEuros(staffWageBill(career.world, club))}</strong><span>salaires / mois</span></div>
          <div><strong>{formatEuros(cents(spentSeason))}</strong><span>dépensé cette saison</span></div>
          <div><strong>{career.proposals.filter((p) => p.status === 'pending').length}</strong><span>dossiers en attente</span></div>
        </div>
        <Fine>Salaires bruts mensuels estimés. La trésorerie complète du club arrive avec les finances (jalon 4).</Fine>
      </section>
      <section className="card">
        <h2>Marché des responsables libres</h2>
        <div className="chips">
          {STAFF_ROLES.map((r) => <button key={r} className="secondary" onClick={() => onMarket(r)}>{ROLE_LABEL[r]}</button>)}
        </div>
      </section>
    </>
  );
}

export function StaffSheet({ career, staffId, onClose, onDismiss, onOffer }: {
  career: Career;
  staffId: string;
  onClose: () => void;
  onDismiss: (role: StaffRole) => void;
  onOffer: (staffId: string, wage: number, years: number) => void;
}) {
  const s = career.world.staff[staffId];
  const club = career.world.clubs[career.clubId]!;
  const [offering, setOffering] = useState(false);
  if (!s) return null;
  const mine = s.clubId === club.id;
  const vacant = !club.staffIds[s.role];
  const cost = mine ? dismissalCost(s, career.world.currentDate) : null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <p className="muted small">{ROLE_LABEL[s.role]}{mine ? '' : s.clubId ? ` · ${career.world.clubs[s.clubId]!.name}` : ' · libre'}</p>
        <h2>{name(s)}</h2>
        <p className="small">
          {ageAt(s.birthDate, career.world.currentDate)} ans · {s.nationality} · {s.experienceYears} ans d’expérience · réputation {s.reputation}/100
          {mine && <> · salaire {formatEuros(s.wageMonthly)}/mois · contrat jusqu’au {s.contractEnd ? longDate(s.contractEnd) : '–'}</>}
        </p>
        <p><strong>Note dans la fonction : {staffRating(s).toFixed(1)}/20</strong></p>
        <h3>Compétences</h3>
        <table className="skills"><tbody>
          {(Object.keys(SKILL_LABEL) as (keyof StaffMember['skills'])[]).map((k) => (
            <tr key={k}><th>{SKILL_LABEL[k]}</th><td><Bar value={s.skills[k]} /></td><td>{s.skills[k]}</td></tr>
          ))}
        </tbody></table>
        <h3>Personnalité</h3>
        <table className="skills"><tbody>
          {(Object.keys(TRAIT_LABEL) as (keyof StaffMember['personality'])[]).map((k) => (
            <tr key={k}><th>{TRAIT_LABEL[k]}</th><td><Bar value={s.personality[k]} /></td><td>{s.personality[k]}</td></tr>
          ))}
        </tbody></table>
        {s.role === 'COACH' && <p className="small">Style de jeu : {s.style > 0.3 ? 'offensif' : s.style < -0.3 ? 'prudent' : 'équilibré'}.</p>}
        {mine && <p className="small">Moral {Math.round(s.morale)}/100 · relation avec vous {Math.round(s.relation)}/100</p>}

        {offering ? (
          <OfferForm career={career} s={s} onCancel={() => setOffering(false)} onSubmit={(w, y) => { onOffer(s.id, w, y); setOffering(false); }} />
        ) : (
          <div className="advance">
            {mine && <button className="secondary" onClick={() => setOffering(true)}>Proposer une prolongation</button>}
            {!mine && !s.clubId && vacant && <button className="primary" onClick={() => setOffering(true)}>Faire une offre</button>}
            {!mine && !s.clubId && !vacant && <p className="muted small">Le poste est occupé : licenciez d’abord le titulaire pour recruter.</p>}
            {mine && cost !== null && (
              <button
                className="danger"
                onClick={() => {
                  if (confirm(`Licencier ${name(s)} ? Indemnité : ${formatEuros(cost)} (salaire restant dû, plafonné à 12 mois).`)) onDismiss(s.role);
                }}
              >
                Licencier (indemnité {formatEuros(cost)})
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function OfferForm({ career, s, onCancel, onSubmit }: { career: Career; s: StaffMember; onCancel: () => void; onSubmit: (wageCents: number, years: number) => void }) {
  const initial = offerOutlook(career, s.id, s.wageMonthly, 2).ask;
  const [euros, setEuros] = useState(Math.round(initial / 100));
  const [years, setYears] = useState(2);
  const wage = cents(Math.max(0, Math.round(euros)) * 100);
  const outlook = offerOutlook(career, s.id, wage, years);
  return (
    <div className="offer">
      <h3>Votre offre</h3>
      <label className="field"><span>Salaire mensuel brut ({currencySymbol()})</span>
        <input type="number" inputMode="numeric" min={0} step={step(500)} value={euros} onChange={(e) => setEuros(Number(e.target.value))} />
      </label>
      <label className="field"><span>Durée</span>
        <select value={years} onChange={(e) => setYears(Number(e.target.value))}>
          {[1, 2, 3, 4].map((y) => <option key={y} value={y}>{y} saison{y > 1 ? 's' : ''}</option>)}
        </select>
      </label>
      <p className="small">Demande estimée : {formatEuros(outlook.ask)}/mois. <strong>{outlook.label}</strong>.</p>
      <div className="date-row">
        <button className="secondary" onClick={onCancel}>Annuler</button>
        <button className="primary" onClick={() => onSubmit(wage, years)}>Envoyer l’offre</button>
      </div>
    </div>
  );
}

export function MarketSheet({ career, role, onClose, onOpenStaff }: { career: Career; role: StaffRole; onClose: () => void; onOpenStaff: (id: string) => void }) {
  const free = Object.values(career.world.staff)
    .filter((s) => !s.clubId && s.role === role)
    .sort((a, b) => staffRating(b) - staffRating(a));
  const club = career.world.clubs[career.clubId]!;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <h2>{ROLE_LABEL[role]} : libres</h2>
        {club.staffIds[role] && <p className="muted small">Le poste est occupé : vous pouvez consulter le marché, mais il faudra libérer le poste pour recruter.</p>}
        <ul className="staff-list">
          {free.map((s) => (
            <li key={s.id}>
              <button className="staff-row" onClick={() => onOpenStaff(s.id)}>
                <strong>{name(s)}</strong>
                <span className="small">Note {staffRating(s).toFixed(1)}/20 · {ageAt(s.birthDate, career.world.currentDate)} ans · réputation {s.reputation} · demande environ {formatEuros(offerOutlook(career, s.id, s.wageMonthly, 2).ask)}/mois</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ---------- Mandats et historique ---------- */

export function MandatesScreen({ career, onUpdate, onInvolvement }: { career: Career; onUpdate: (id: string, patch: Partial<Pick<Mandate, 'active' | 'autonomy' | 'expires'>> & { limits?: Partial<Mandate['limits']> }) => void; onInvolvement: (level: Involvement) => void }) {
  return (
    <>
      <section className="card">
        <h2>Votre implication</h2>
        <InvolvementPicker value={involvementOf(career)} onChange={(l) => { if (l !== involvementOf(career) && confirm('Les mandats ci-dessous seront remis au réglage de ce niveau. Continuer ?')) onInvolvement(l); }} />
        <Fine>Choisir un niveau règle tous les mandats d’un coup. Vous pouvez ensuite les ajuster un par un ci-dessous.</Fine>
      </section>
      {career.mandates.map((m) => (
        <section className="card" key={m.id}>
          <p className="label">{ROLE_LABEL[m.role]}</p>
          <h2>{DOMAIN_LABEL[m.domain]}</h2>
          <label className="toggle">
            <input type="checkbox" checked={m.active} onChange={(e) => onUpdate(m.id, { active: e.target.checked })} />
            <span>Mandat {m.active ? 'actif' : 'suspendu'}</span>
          </label>
          <label className="field"><span>Autonomie</span>
            <select value={m.autonomy} onChange={(e) => onUpdate(m.id, { autonomy: e.target.value as Mandate['autonomy'] })}>
              <option value="execute">Conclut seul dans les limites</option>
              <option value="propose">Prépare, je valide toujours</option>
            </select>
          </label>
          {(m.domain === 'staff-renewal' || m.domain === 'player-renewal') && (
            <label className="field"><span>Hausse de salaire maximale : {m.limits.maxWageRisePct} %</span>
              <input type="range" min={0} max={50} step={1} value={m.limits.maxWageRisePct} onChange={(e) => onUpdate(m.id, { limits: { maxWageRisePct: Number(e.target.value) } })} />
            </label>
          )}
          {m.domain === 'player-purchase' && (
            <>
              <label className="field"><span>Indemnité maximale par joueur</span>
                <select value={m.limits.maxFee ?? 0} onChange={(e) => onUpdate(m.id, { limits: { maxFee: cents(Number(e.target.value)) } })}>
                  {[...new Set([0, 10_000_000, 25_000_000, 50_000_000, 100_000_000, 200_000_000, 500_000_000, m.limits.maxFee ?? 0])].sort((a, b) => a - b).map((v) => <option key={v} value={v}>{v === 0 ? 'Joueurs libres seulement' : formatEuros(cents(v))}</option>)}
                </select>
              </label>
              <label className="field"><span>Salaire mensuel maximal par joueur</span>
                <select value={m.limits.maxWageMonthly ?? 0} onChange={(e) => onUpdate(m.id, { limits: { maxWageMonthly: cents(Number(e.target.value)) } })}>
                  {[...new Set([500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000, m.limits.maxWageMonthly ?? 500_000])].sort((a, b) => a - b).map((v) => <option key={v} value={v}>{formatEuros(cents(v))}</option>)}
                </select>
              </label>
            </>
          )}
          {m.domain === 'sponsorship' && (
            <label className="field"><span>Montant minimal : {m.limits.minFeePctOfValue ?? 95} % du contrat actuel (ou de la valeur de marché)</span>
              <input type="range" min={70} max={130} step={5} value={m.limits.minFeePctOfValue ?? 95} onChange={(e) => onUpdate(m.id, { limits: { minFeePctOfValue: Number(e.target.value) } })} />
            </label>
          )}
          {m.domain === 'player-sale' && (
            <>
              <label className="field"><span>Prix minimal : {m.limits.minFeePctOfValue ?? 100} % de la valeur estimée</span>
                <input type="range" min={80} max={200} step={5} value={m.limits.minFeePctOfValue ?? 100} onChange={(e) => onUpdate(m.id, { limits: { minFeePctOfValue: Number(e.target.value) } })} />
              </label>
              <label className="toggle">
                <input type="checkbox" checked={!!m.limits.protectStarters} onChange={(e) => onUpdate(m.id, { limits: { protectStarters: e.target.checked } })} />
                <span>Les titulaires restent réservés au président</span>
              </label>
            </>
          )}
          {m.domain !== 'player-sale' && (
            <label className="field"><span>Durée maximale</span>
              <select value={m.limits.maxContractYears} onChange={(e) => onUpdate(m.id, { limits: { maxContractYears: Number(e.target.value) } })}>
                {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>{y} saison{y > 1 ? 's' : ''}</option>)}
              </select>
            </label>
          )}
          <label className="field"><span>Fin du mandat (vide : sans limite)</span>
            <input type="date" value={m.expires ?? ''} onChange={(e) => onUpdate(m.id, { expires: e.target.value || null })} />
          </label>
          <Fine>Au-delà de ces limites, le dossier vous est toujours soumis. Le contrat du DG, les recrutements, départs et licenciements de responsables vous sont réservés.</Fine>
        </section>
      ))}
      <section className="card">
        <Fine>Le budget de la saison (écran Finances) s’ajoute aux mandats : un achat qui le dépasse vous est toujours soumis.</Fine>
      </section>
      <section className="card" data-testid="mandate-log">
        <h2>Ce que le staff a fait sous mandat</h2>
        {(() => {
          const done = career.audit.filter((a) => a.mandate).slice(0, 20);
          if (!done.length) return <p className="small">Aucune action autonome pour l’instant. Quand un responsable conclut seul, l’action, le mandat utilisé et ses plafonds s’affichent ici.</p>;
          return (
            <ul className="audit">
              {done.map((a, i) => (
                <li key={i}>
                  <span className="muted small">{shortDate(a.date)} · {a.actor}</span><br />
                  <strong>{a.action}</strong> : {a.detail}<br />
                  <span className="small muted-c">Mandat : {a.mandate}</span>
                </li>
              ))}
            </ul>
          );
        })()}
      </section>
    </>
  );
}

export function AuditScreen({ career, onOpenProposal }: { career: Career; onOpenProposal: (id: string) => void }) {
  const decided = career.proposals.filter((p) => p.status !== 'pending');
  // Lot H : les quinze plus récents d'abord ; le reste à la demande (la page faisait quinze écrans sur téléphone).
  const [moreD, setMoreD] = useState(15);
  const [moreA, setMoreA] = useState(15);
  return (
    <>
      <section className="card">
        <h2>Dossiers traités</h2>
        {decided.length === 0 && <p className="muted">Aucun dossier pour l’instant.</p>}
        <ul className="inbox">
          {decided.slice(0, Math.min(60, moreD)).map((p) => (
            <li key={p.id}>
              <button className="inbox-item" onClick={() => onOpenProposal(p.id)}>
                <span className="muted small">{shortDate(p.decidedOn ?? p.createdOn)} · {STATUS_LABEL[p.status]}</span>
                <span>{p.title}</span>
              </button>
            </li>
          ))}
        </ul>
        {decided.length > moreD && moreD < 60 && <button className="secondary" onClick={() => setMoreD(60)}>Afficher les {Math.min(60, decided.length) - moreD} suivants</button>}
      </section>
      <section className="card">
        <h2>Journal des décisions</h2>
        <ul className="audit">
          {career.audit.slice(0, Math.min(100, moreA)).map((a, i) => (
            <li key={i}><span className="muted small">{shortDate(a.date)} · {a.actor}</span><br />{a.action} : {a.detail}</li>
          ))}
        </ul>
        {career.audit.length > moreA && moreA < 100 && <button className="secondary" onClick={() => setMoreA(100)}>Afficher les {Math.min(100, career.audit.length) - moreA} suivantes</button>}
      </section>
    </>
  );
}

export const STATUS_LABEL: Record<Proposal['status'], string> = {
  pending: 'en attente',
  accepted: 'décidé',
  refused: 'refusé',
  'modification-requested': 'renégociation demandée',
  'auto-executed': 'conclu dans le mandat',
  withdrawn: 'sans objet',
};

/* ---------- Dossier de décision ---------- */

function SponsorTalkBox({ career, proposalId, optionId, run }: { career: Career; proposalId: string; optionId: string; run: (fn: (c: Career) => string) => void }) {
  const p = career.proposals.find((x) => x.id === proposalId)!;
  const t = sponsorTalk(p, optionId);
  const [ask, setAsk] = useState(t ? Math.round((t.current * 1.1) / 10_000) * 10_000 : 0);
  if (!t) return null;
  return (
    <div className="nego" data-testid="sponsor-talk">
      <div className="mood">
        <span className="small">Humeur de l’entreprise : <strong>{moodLabel(t.mood)}</strong> · tour {Math.min(t.round + 1, 3)}/3</span>
        <div className="meter"><span style={{ width: `${Math.max(3, t.mood)}%`, background: t.mood >= 45 ? 'var(--ok-text)' : t.mood >= 20 ? 'var(--brand-text)' : 'var(--danger-text)' }} /></div>
      </div>
      {t.lines.length > 0 && <div className="chat">{t.lines.map((l, i) => <div key={i} className={`bubble ${l.who === 'vous' ? 'vous' : 'club'}`}>{l.text}</div>)}</div>}
      <label className="field slider">
        <span className="slider-top"><span>Montant demandé par saison</span><strong>{formatEuros(cents(ask * 100))}</strong></span>
        <input type="range" min={t.current} max={Math.round(t.current * 1.5)} step={10_000} value={ask} onChange={(e) => setAsk(Number(e.target.value))} />
      </label>
      <button className="secondary block" onClick={() => run((c) => counterSponsor(c, proposalId, optionId, ask))}>Demander {formatEuros(cents(ask * 100))}</button>
    </div>
  );
}

export function ProposalSheet({ career, proposalId, onClose, onDecide, run }: {
  career: Career;
  proposalId: string;
  onClose: () => void;
  run: (fn: (c: Career) => string) => void;
  onDecide: (id: string, input: { action: 'accept' } | { action: 'refuse' } | { action: 'modify' } | { action: 'option'; optionId: string }) => void;
}) {
  const p = career.proposals.find((x) => x.id === proposalId);
  const [talkOpen, setTalkOpen] = useState<string | null>(null);
  if (!p) return null;
  const from = p.fromStaffId ? career.world.staff[p.fromStaffId] : null;
  const pending = p.status === 'pending';
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <p className="muted small">Dossier du {shortDate(p.createdOn)} · {from ? `${from.firstName} ${from.lastName} (${ROLE_LABEL[from.role]})` : 'Conseil d’administration'}</p>
        <h2>{p.title}</h2>
        <p className={`pill ${p.withinMandate ? 'ok' : 'warn'}`}>
          {p.reserved ? 'Domaine réservé au président' : p.withinMandate ? 'Dans le mandat' : 'Hors mandat'}
        </p>
        {!p.withinMandate && !p.reserved && <ul className="breaches">{p.breaches.map((b) => <li key={b}>{b}</li>)}</ul>}
        <h3>Analyse</h3>
        <p>{p.reasoning}</p>
        {p.options.length === 0 && (
          <>
            <h3>Alternatives</h3>
            <ul>{p.alternatives.map((a) => <li key={a}>{a}</li>)}</ul>
          </>
        )}
        <h3>Coûts</h3>
        <p>{p.costs}</p>
        <h3>Risques</h3>
        <p>{p.risks}</p>
        {!pending && <p className="highlight-text">Statut : {STATUS_LABEL[p.status]}{p.decision ? ` (${p.decision})` : ''}</p>}
        {pending && p.options.length > 0 && (
          <div className="advance">
            {p.options.map((o) => (
              <div key={o.id}>
                <button className="option" onClick={() => onDecide(p.id, { action: 'option', optionId: o.id })}>
                  <strong>{p.kind === 'sponsor-offer' && o.id !== 'wait' ? `Signer : ${o.label}` : o.label}</strong>
                  <span className="small">{o.detail}</span>
                </button>
                {p.kind === 'sponsor-offer' && o.id !== 'wait' && (talkOpen === o.id
                  ? <SponsorTalkBox career={career} proposalId={p.id} optionId={o.id} run={run} />
                  : <button className="link small" onClick={() => setTalkOpen(o.id)}>Négocier cette offre…</button>)}
              </div>
            ))}
          </div>
        )}
        {pending && p.options.length === 0 && (
          <div className="advance">
            <button className="primary" onClick={() => onDecide(p.id, { action: 'accept' })}>Accepter</button>
            <button className="secondary" onClick={() => onDecide(p.id, { action: 'modify' })}>Demander une renégociation</button>
            <button className="danger" onClick={() => onDecide(p.id, { action: 'refuse' })}>Refuser</button>
          </div>
        )}
      </div>
    </div>
  );
}
