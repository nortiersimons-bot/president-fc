/** Comité : objectif de la saison, réunion du mois et votes, membres du conseil, assemblée générale. */
import { Visage } from './Visage.tsx';
import {
  assurerComite, assurerVie, CARACTERES, negocierObjectif, nomObjectif, objectifSelon, prendrePosition, voter, pointage, DELAI_REUNION,
  type AmbitionComite, type Partie, enPro,
} from '@president-fc/engine';
import { Card, dateCourte, Pli } from './ui.tsx';
import { ComiteRelief } from './relief/Salles.tsx';
import { reliefPossible } from './relief/Relief.tsx';
import { euros, Jauge } from './ClubVie.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

/** Ce que le comité attend du président (sur l'accueil) : objectif à fixer, réunion à tenir. */
export function ComiteAttente({ p, onChange }: Props) {
  const c = assurerComite(p);
  if (!c.negociation && !c.reunion) return null;
  return (
    <section className="v2-situation v2-comite" aria-label="Le comité attend">
      <small>Le comité attend</small>
      {c.negociation && <Objectif p={p} onChange={onChange} sansCarte />}
      {c.reunion && <ReunionVue p={p} onChange={onChange} sansCarte />}
    </section>
  );
}

function Objectif({ p, onChange, sansCarte }: Props & { sansCarte?: boolean }) {
  const c = assurerComite(p);
  const v = assurerVie(p);
  const n = c.negociation;
  const corps = (
    <>
        <Jauge value={v.comite.confiance} label="Confiance du comité" large />
        {n ? (
          <>
            <p>Le comité propose : <strong>{nomObjectif(p, n.propose)}</strong>. À vous de dire ce que vous visez.</p>
            <div className="v2-choix">
              {(['prudent', 'proposé', 'ambitieux'] as AmbitionComite[]).map((a) => {
                const obj = objectifSelon(n.propose, a);
                if (!obj) return null;
                const detail = a === 'ambitieux' ? `Le comité apporte ${euros(n.enveloppe)}, mais un échec coûtera cher.`
                  : a === 'prudent' ? `Moins de pression, mais le comité est déçu et demande ${euros(n.economie)} d’économies.`
                    : 'L’objectif du comité, sans plus.';
                return (
                  <button key={a} className="v2-ghost" onClick={() => onChange(negocierObjectif(p, a).texte)}>
                    <strong>{nomObjectif(p, obj)[0]!.toUpperCase() + nomObjectif(p, obj).slice(1)}</strong>
                    <small>{detail}</small>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <p>Objectif : <strong>{nomObjectif(p, v.comite.objectif)}</strong>{c.ambition === 'ambitieux' ? ' (vous avez promis plus)' : c.ambition === 'prudent' ? ' (objectif revu à la baisse)' : ''}.</p>
        )}
    </>
  );
  return sansCarte ? <><h2>Objectif de la saison</h2>{corps}</> : <Card title="Objectif de la saison">{corps}</Card>;
}

function ReunionVue({ p, onChange, sansCarte }: Props & { sansCarte?: boolean }) {
  const c = assurerComite(p);
  const r = c.reunion;
  if (!r) return null;
  const nom = (id: string) => c.administrateurs.find((m) => m.id === id)?.nom ?? 'Un membre';
  const titre = r.assemblee ? 'Assemblée générale' : r.urgente ? `Réunion extraordinaire du ${dateCourte(r.date)}` : `Réunion du ${dateCourte(r.date)}`;
  const reste = Math.max(0, (r.urgente ? 3 : DELAI_REUNION) - Math.round((Date.parse(p.date) - Date.parse(r.date)) / 86_400_000));
  const corps = (
        <>
          <p className="v2-muted">Chaque administrateur vote selon son caractère. Ceux qui vous apprécient suivent plus volontiers votre avis. En cas d’égalité, votre voix l’emporte. {reste > 0 ? `Sans réponse dans ${reste} jour${reste > 1 ? 's' : ''}, le comité votera sans vous.` : 'Le comité votera sans vous demain.'}</p>
          <ol className="v2-odj">
            {r.points.map((pt, i) => (
              <li key={i}>
                <strong>{pt.titre}</strong>
                <p>{pt.texte}{pt.cout > 0 ? ` Coût : ${euros(pt.cout)}.` : ''}</p>
                <small className="v2-muted">Mis à l’ordre du jour par {nom(pt.porteur)}.</small>
                <Pointage p={p} i={i} />
                {pt.sujet === 'defiance' ? (
                  <p><em>Vous défendez votre bilan et votez contre.</em></p>
                ) : (
                  <div className="v2-seg" role="group" aria-label={`Votre avis : ${pt.titre}`}>
                    <button className={pt.position === 'pour' ? 'on' : ''} onClick={() => { prendrePosition(p, i, 'pour'); onChange(); }}>Pour</button>
                    <button className={pt.position === 'contre' ? 'on' : ''} onClick={() => { prendrePosition(p, i, 'contre'); onChange(); }}>Contre</button>
                  </div>
                )}
              </li>
            ))}
          </ol>
          <button className="v2-primary" onClick={() => onChange(voter(p).join(' '))}>Passer au vote</button>
        </>
  );
  return sansCarte ? <><h2>{titre}</h2>{corps}</> : <Card title={titre}>{corps}</Card>;
}

/** Le pointage avant le vote : qui penche de quel côté, et pourquoi. */
function Pointage({ p, i }: { p: Partie; i: number }) {
  const l = pointage(p, i);
  const groupe = (f: (x: number) => boolean) => l.filter((x) => f(x.proba));
  const pour = groupe((x) => x >= 0.6), contre = groupe((x) => x <= 0.4), hesite = groupe((x) => x > 0.4 && x < 0.6);
  const lst = (g: typeof l) => g.map((x) => `${x.nom.split(' ')[0]} (${x.raison})`).join(', ');
  return (
    <details className="v2-pointage">
      <summary>Pointage : {pour.length} plutôt pour, {hesite.length} hésitant{hesite.length > 1 ? 's' : ''}, {contre.length} plutôt contre</summary>
      {pour.length > 0 && <p><strong>Plutôt pour :</strong> {lst(pour)}</p>}
      {hesite.length > 0 && <p><strong>Hésitants :</strong> {lst(hesite)}</p>}
      {contre.length > 0 && <p><strong>Plutôt contre :</strong> {lst(contre)}</p>}
    </details>
  );
}

export function ComiteVue({ p, onChange }: Props) {
  const c = assurerComite(p), relief = reliefPossible(), Bloc = relief ? Pli : Card;
  return (
    <>
      {c.fin && <Card title="Fin de mandat"><p>{c.fin.texte}</p></Card>}
      {relief && <ComiteRelief p={p} onChange={onChange} />}
      <Objectif p={p} onChange={onChange} />
      {!relief && <ReunionVue p={p} onChange={onChange} />}
      <Bloc title={`Conseil d’administration · ${c.administrateurs.length + 1}`}>
        <ul className="v2-ca">
          <li><Visage p={p} id="president" nom={p.president.nom} femme={p.president.titre === 'Présidente'} genre="owner" taille={40} /><strong>{p.president.nom}</strong><small className="v2-muted">{p.president.titre.toLowerCase()}</small></li>
          {c.administrateurs.map((m) => (
            <li key={m.id}>
              <Visage p={p} id={m.id} nom={m.nom} moral={m.satisfaction} taille={40} />
              <strong>{m.nom}</strong>
              <small className="v2-muted">{enPro(p) && m.fonction === 'responsable buvette' ? 'responsable des salons' : m.fonction} · {CARACTERES[m.caractere].toLowerCase()}</small>
              <Jauge value={m.satisfaction} label="Satisfaction" />
            </li>
          ))}
        </ul>
      </Bloc>
      {c.assemblee && (
        <Bloc title={`Assemblée générale du ${dateCourte(c.assemblee.date)}`}>
          <ul className="v2-news">{c.assemblee.lignes.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </Bloc>
      )}
      {c.decisions.length > 0 && (
        <Bloc title="Décisions du comité">
          <ul className="v2-ca">
            {c.decisions.slice(-8).reverse().map((d, i) => (
              <li key={i}>
                <span>{d.titre}</span>
                <small className="v2-muted">
                  {dateCourte(d.date)} · <strong>{d.adopte ? 'adopté' : 'rejeté'}</strong> par {d.pour} voix contre {d.contre}{d.president === 'absent' ? ', voté sans vous' : ''}
                </small>
              </li>
            ))}
          </ul>
        </Bloc>
      )}
    </>
  );
}
