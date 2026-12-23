/** Carrière du président : réputation, compétences, palmarès, mandats et offres de clubs. */
import { vibrer } from './vibration.ts';
import {
  accepterOffre, ameliorer, assurerCarriere, COMPETENCES, LEVEL_LABELS, NIVEAU_MAX, pointsUtilisables, refuserOffre, titreReputation,
  type Competence, type Partie,
} from '@president-fc/engine';
import { Card, dateCourte, Pli } from './ui.tsx';
import { Jauge } from './ClubVie.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

function Offres({ p, onChange }: Props) {
  const k = assurerCarriere(p);
  return (
    <ul className="v2-ca">
      {k.offres.map((o) => (
        <li key={o.clubId}>
          <strong>{p.pyramid.clubs[o.clubId]!.name}</strong>
          <small className="v2-muted">{LEVEL_LABELS[o.niveau] ?? `Niveau ${o.niveau}`} · réponse avant le {dateCourte(o.expire)}</small>
          <span>{o.texte}</span>
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => { refuserOffre(p, o.clubId); onChange('Offre déclinée.'); }}>Décliner</button>
            <button className="v2-primary" onClick={() => { const r = accepterOffre(p, o.clubId); if (r.ok) vibrer('signature'); onChange(r.texte); }}>Accepter la présidence</button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Sur l'accueil : des clubs vous veulent. */
export function OffresAccueil({ p, onChange }: Props) {
  const k = assurerCarriere(p);
  if (!k.offres.length) return null;
  return (
    <section className="v2-situation" aria-label="Offres de clubs">
      <small>On vous demande ailleurs</small>
      <p>Accepter, c’est quitter ce club : sa caisse, son comité et ses joueurs restent ici.</p>
      <Offres p={p} onChange={onChange} />
    </section>
  );
}

export function CarriereVue({ p, onChange }: Props) {
  const k = assurerCarriere(p);
  const points = pointsUtilisables(p);
  const auMax = Object.values(k.competences).every((n) => n >= NIVEAU_MAX);
  return (
    <>
      <Card title="Carrière">
        <Jauge value={k.reputation} label={`Réputation · ${titreReputation(k.reputation)}`} large />
        <p className="v2-muted">Elle grandit avec les montées, les titres, les coupes et les objectifs tenus. Plus elle est haute, plus les clubs importants pensent à vous.</p>
      </Card>
      <Card title={auMax ? 'Compétences · toutes au maximum' : `Compétences · ${points} point${points > 1 ? 's' : ''} à dépenser`}>
        <ul className="v2-ca">
          {(Object.keys(COMPETENCES) as Competence[]).map((c) => (
            <li key={c}>
              <strong>{COMPETENCES[c].nom} · {k.competences[c]}/{NIVEAU_MAX}</strong>
              <small className="v2-muted">{COMPETENCES[c].effet}</small>
              <div className="v2-niveaux" aria-hidden="true">
                {Array.from({ length: NIVEAU_MAX }, (_, i) => <i key={i} className={i < k.competences[c] ? 'on' : ''} />)}
              </div>
              <button className="v2-ghost" disabled={k.points <= 0 || k.competences[c] >= NIVEAU_MAX} onClick={() => onChange(ameliorer(p, c).texte)}>
                Améliorer
              </button>
            </li>
          ))}
        </ul>
        {!auMax && <p className="v2-muted">Un point par saison terminée, et un de plus par objectif tenu, montée ou coupe gagnée.</p>}
      </Card>
      {k.offres.length > 0 && <Card title="Offres de clubs"><Offres p={p} onChange={onChange} /></Card>}
      <Pli title="Palmarès" resume={k.palmares.length ? `${k.palmares.length} titre${k.palmares.length > 1 ? 's' : ''}` : 'Rien encore'}>
        {k.palmares.length === 0 ? <p className="v2-muted">Rien encore. Le premier trophée a toujours un goût particulier.</p> : (
          <ul className="v2-ca">{k.palmares.map((x, i) => <li key={i}>{x}</li>)}</ul>
        )}
      </Pli>
      <Pli title="Mandats" resume={`${k.mandats.length} club${k.mandats.length > 1 ? 's' : ''} présidé${k.mandats.length > 1 ? 's' : ''}`}>
        <ul className="v2-ca">
          {k.mandats.map((m, i) => (
            <li key={i}>
              <strong>{m.nom}</strong>
              <small className="v2-muted">depuis le {dateCourte(m.debut)}{m.fin ? ` jusqu’au ${dateCourte(m.fin)} (${m.raison})` : ', en cours'}</small>
            </li>
          ))}
        </ul>
      </Pli>
    </>
  );
}
