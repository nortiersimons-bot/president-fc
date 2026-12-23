/** Vendre, échanger, promettre un bonus : les outils du marché, dans la fiche d'un joueur et dans l'onglet Recrutement. */
import { useState } from 'react';
import {
  accorderBonus, assurerAffaires, basculerBonus, chancesAccord, confianceDe, echangeables, echangeRefuse, enVente, envieDePartir, estEmprunte, estPro, mettreEnVente, monEffectif, montantBonus, MOTS_CONFIANCE, nomBonus, offresListe, parlerPossible, proposerEchange, rassurer,
  repondreOffreListe, retirerVente, soulteEchange, valeurAffaire, type Candidat, type CleBonus, type Partie, type Resultat,
} from '@president-fc/engine';
import { euros } from './ClubVie.tsx';
import { dateCourte, POSTES_COURTS } from './ui.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };
const CLES: CleBonus[] = ['but', 'matchs', 'montee'];
const titre = (k: CleBonus, gardien: boolean) => (k === 'but' ? (gardien ? 'Sans but encaissé' : 'Par but') : k === 'matchs' ? '15 matchs' : 'Montée');

/** Dans la fiche : confiance, bonus, mise en vente. */
export function AffairesJoueur({ p, id, onChange }: Props & { id: string }) {
  const v = valeurAffaire(p, id), a = enVente(p, id), [prix, setPrix] = useState(a?.prix ?? v), [mot, setMot] = useState(''), b = p.affaires?.bonus[id], c = confianceDe(p, id), pret = estEmprunte(p, id), gardien = p.players[id]?.position === 'GK';
  const act = (r: Resultat) => { setMot(r.texte); onChange(); }, pas = Math.max(25, Math.round(v * 0.1 / 25) * 25), k = prix / Math.max(1, v);
  return (
    <>
      {c && <><h3>Confiance</h3><i className="v2-objectif" aria-label={`Confiance : ${Math.round(c.v)} sur 100`}><b style={{ width: `${c.v}%` }} /></i><p className="v2-muted">Recalé par {c.centre}. {MOTS_CONFIANCE(c.v)}</p><div className="v2-actions"><button className="v2-ghost" disabled={!parlerPossible(p, id)} onClick={() => act(rassurer(p, id))}>Le rassurer</button></div></>}
      <h3>Bonus de la saison</h3>
      <div className="vente-bonus">{CLES.map((x) => <button key={x} aria-pressed={!!b?.[x]} disabled={!!b?.[x]} onClick={() => act(accorderBonus(p, id, x))}><strong>{euros(b?.[x] ?? montantBonus(p, id, x))}</strong><small>{titre(x, gardien)}</small></button>)}</div>
      {!!b?.verse && <p className="v2-muted">Déjà versé : {euros(b.verse)}.</p>}
      {!pret && (
        <>
          <h3>{a ? 'En vente' : 'Mettre en vente'}</h3>
          <div className="vente-prix"><button aria-label="Baisser le prix" onClick={() => setPrix(Math.max(25, prix - pas))}>−</button><strong>{euros(prix)}</strong><button aria-label="Monter le prix" onClick={() => setPrix(prix + pas)}>+</button></div>
          <p className="v2-muted">{k > 2 ? 'À ce prix, personne n’appellera.' : k > 1.3 ? 'C’est cher. Il faudra de la patience.' : k > 0.85 ? 'Un prix juste.' : 'À ce prix, le téléphone sonnera vite.'}{!a && ' Il le prendra mal.'}</p>
          <div className="v2-actions">{(!a || a.prix !== prix) && <button className="v2-ghost" onClick={() => act(mettreEnVente(p, id, prix))}>{a ? 'Changer le prix' : 'L’afficher à ce prix'}</button>}{a && <button className="v2-ghost" onClick={() => act(retirerVente(p, id))}>Le retirer de la vente</button>}</div>
        </>
      )}
      {mot && <p role="status">{mot}</p>}
    </>
  );
}

/** Les joueurs affichés et les offres reçues. */
export function VentesCarte({ p, onChange }: Props) {
  const l = Object.keys(assurerAffaires(p).liste), o = offresListe(p); if (!l.length) return null;
  return (
    <section className="v2-card"><h2>En vente</h2>
      <ul className="v2-cands">{l.map((id) => { const j = p.players[id]; if (!j) return null; const siennes = o.filter((x) => x.playerId === id); return (
        <li key={id}>
          <div className="hd"><span className="pos">{POSTES_COURTS[j.position]}</span><strong>{j.firstName} {j.lastName}</strong><small>affiché à {euros(enVente(p, id)!.prix)}</small></div>
          {siennes.length === 0 && <p className="v2-muted">Pas encore d’offre.</p>}
          {siennes.map((x) => <div key={x.id} className="vente-offre"><p><b>{euros(x.montant)}</b> de {p.pyramid.clubs[x.clubId]!.name}, jusqu’au {dateCourte(x.jusqua)}</p><div className="v2-actions"><button className="v2-primary" onClick={() => onChange(repondreOffreListe(p, x.id, 'accepter').texte)}>Vendre</button>{!x.relance && <button className="v2-ghost" onClick={() => onChange(repondreOffreListe(p, x.id, 'monter').texte)}>Demander plus</button>}<button className="v2-ghost" onClick={() => onChange(repondreOffreListe(p, x.id, 'refuser').texte)}>Refuser</button></div></div>)}
          <div className="v2-actions"><button className="v2-ghost" onClick={() => onChange(retirerVente(p, id).texte)}>Le retirer de la vente</button></div>
        </li>
      ); })}</ul>
    </section>
  );
}

/** Pour convaincre un joueur repéré : des bonus, ou un des nôtres dans l'autre sens. */
export function Arguments({ p, c, onChange, ouvert }: Props & { c: Candidat; ouvert: boolean }) {
  const id = c.playerId, [notre, setNotre] = useState(''), l = c.origine && ouvert ? echangeables(p, id) : [], j = notre && monEffectif(p).find((x) => x.id === notre) || undefined, s = j ? soulteEchange(p, id, j.id) : 0, non = j ? echangeRefuse(p, id, j.id) : null, club = c.origine ? p.pyramid.clubs[c.origine]!.short : '', e = j ? envieDePartir(p, j.id, c) : 0;
  return (
    <details className="v2-arguments">
      <summary>Bonus{l.length > 0 && ' ou échange'}{c.bonus?.length ? <small>{c.bonus.length} bonus promis</small> : null}</summary>
      <div className="vente-bonus">{CLES.map((k) => { const x = !!c.bonus?.includes(k); return <button key={k} aria-pressed={x} onClick={() => { basculerBonus(c, k); onChange(); }}><strong>{euros(montantBonus(p, id, k))}</strong><small>{titre(k, p.players[id]?.position === 'GK')}</small></button>; })}</div>
      <p className="v2-muted">{c.bonus?.length ? `Avec ces bonus, il viendrait plus volontiers. À payer ${c.bonus.map((k) => nomBonus(p, id, k)).join(', ')}.` : `Un bonus ne coûte rien aujourd’hui, mais il se paie${estPro(p) ? '' : ' au match'}.`}</p>
      {l.length > 0 && (
        <>
          <select className="v2-ghost" value={notre} aria-label="Joueur à donner en échange" onChange={(x) => setNotre(x.target.value)}><option value="">Échanger contre…</option>{l.map((x) => <option key={x.id} value={x.id}>{x.firstName} {x.lastName} ({POSTES_COURTS[x.position]})</option>)}</select>
          {j && <div className="vente-echange"><div><span>{j.lastName}</span><b aria-hidden="true">⇄</b><span>{p.players[id]!.lastName}</span></div><p>{s > 0 ? `Vous ajoutez ${euros(s)}.` : s < 0 ? `${club} ajoute ${euros(-s)}.` : 'Sans argent.'} {e < 35 ? `${j.lastName} n’a aucune envie de partir.` : e < 60 ? `${j.lastName} n’est pas contre.` : `${j.lastName} partirait volontiers.`}</p>{non ? <p className="v2-warn">{non}</p> : <button className="v2-ghost" onClick={() => onChange(proposerEchange(p, id, j.id).texte)}>Proposer l’échange</button>}</div>}
        </>
      )}
      <span className="v2-muted">{chancesAccord(p, id, 'rotation') >= 70 ? 'Il est presque convaincu.' : chancesAccord(p, id, 'rotation') >= 45 ? 'Il réfléchit.' : 'Il faudra autre chose que des mots.'}</span>
    </details>
  );
}
