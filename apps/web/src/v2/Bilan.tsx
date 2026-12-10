/**
 * Bilan de fin de saison : un écran plein, avant de lancer la saison suivante. Ce qui a été gagné, ce que la saison a
 * coûté et rapporté, comment vont les gens du club, et ce qui attend le président.
 */
import { useState } from 'react';
import { bilanVu, preparationSaison, type BilanSaison, type Categorie, type Partie } from '@president-fc/engine';
import { demanderOnglet } from './nav.ts';
import { Card } from './ui.tsx';
import { euros, LIBELLES } from './ClubVie.tsx';

const saisonDe = (a: number) => `${a}-${String((a + 1) % 100).padStart(2, '0')}`;
const fleche = ([a, b]: [number, number]) => (b > a ? `${a} → ${b} ▲` : b < a ? `${a} → ${b} ▼` : `${b} (stable)`);
const lib = (c: string) => LIBELLES[c as Categorie] ?? c;

export function BilanContenu({ b, sable = false }: { b: BilanSaison; sable?: boolean }) {
  const s = b.sportif;
  const [details, setDetails] = useState(false);
  return (
    <>
      {b.recompenses.length > 0 && (
        <ul className="v2-recompenses" aria-label="Récompenses">
          {b.recompenses.map((r) => <li key={r}>🏆 {r}</li>)}
        </ul>
      )}
      <Card title="Sur le terrain">
        <p className="v2-bilan-gros"><strong>{s.position}<sup>{s.position === 1 ? 'er' : 'e'}</sup></strong> sur {s.taille} en {s.serie} · {s.points} points</p>
        <p>{s.issue === 'montée' ? 'Le club monte.' : s.issue === 'descente' ? 'Le club descend.' : 'Le club reste dans sa division.'} Objectif du comité ({s.objectif}) : {s.objectifAtteint ? 'atteint' : 'manqué'}.</p>
        <p className="v2-muted">{s.victoires} victoires, {s.nuls} nuls, {s.defaites} défaites · {s.pour} buts marqués, {s.contre} encaissés</p>
        {s.coupes.map((c) => <p key={c.nom} className="v2-muted">{c.nom} : {c.parcours}</p>)}
        <ul className="v2-list">
          {s.joueurAnnee && <li>Joueur de l’année : <strong>{s.joueurAnnee.nom}</strong> ({s.joueurAnnee.note} de moyenne sur {s.joueurAnnee.matchs} matchs)</li>}
          {s.buteur && <li>Meilleur buteur : <strong>{s.buteur.nom}</strong> ({s.buteur.buts} buts)</li>}
          {s.progression && <li>Plus forte progression : <strong>{s.progression.nom}</strong> (+{s.progression.gain})</li>}
        </ul>
      </Card>
      <Card title="Les comptes">
        <p className="v2-bilan-gros">Résultat de la saison : <strong className={b.finances.resultat >= 0 ? 'pos' : 'neg'}>{euros(b.finances.resultat)}</strong></p>
        {!sable && <p className="v2-muted">Caisse : {euros(b.finances.caisseDebut)} en début de saison, {euros(b.finances.caisseFin)} à la fin.</p>}
        <button className="v2-link" onClick={() => setDetails((x) => !x)}>{details ? 'Masquer le détail' : 'Voir le détail'}</button>
        {details && (
          <div className="v2-bilan-cols">
            <div><strong>Ce qui a rapporté</strong><ul className="v2-list">{b.finances.recettes.map(([c, x]) => <li key={c}>{lib(c)} : {euros(x)}</li>)}</ul></div>
            <div><strong>Ce qui a coûté</strong><ul className="v2-list">{b.finances.depenses.map(([c, x]) => <li key={c}>{lib(c)} : {euros(x)}</li>)}</ul></div>
          </div>
        )}
      </Card>
      <Card title="Les gens du club">
        <ul className="v2-list">
          <li>Confiance du comité : {fleche(b.humain.confiance)}</li>
          <li>Humeur des supporters : {fleche(b.humain.humeur)}</li>
          <li>Bénévoles : {fleche(b.humain.benevoles)}</li>
          <li>Responsables en place : {b.humain.responsables}</li>
          <li>Votre réputation : {fleche(b.reputation)}</li>
        </ul>
      </Card>
      {(b.installations.aRefaire.length > 0 || b.installations.materielUse.length > 0) && (
        <Card title="Installations et matériel">
          {b.installations.aRefaire.length > 0 && <p>À remettre en état : {b.installations.aRefaire.join(', ')}.</p>}
          {b.installations.materielUse.length > 0 && <p>Matériel usé : {b.installations.materielUse.join(', ')}.</p>}
        </Card>
      )}
      <Card title="La saison prochaine">
        <p>Le club jouera en <strong>{b.suite.serie}</strong>. Objectif proposé : {b.suite.objectif}.</p>
        {b.suite.departs.length > 0 && <p className="v2-muted">Départs annoncés : {b.suite.departs.join(', ')}.</p>}
        {b.suite.contratsFinis.length > 0 && <p className="v2-muted">Contrats qui finissent dans un an : {b.suite.contratsFinis.join(', ')}.</p>}
        {b.suite.priorites.length > 0 && <><strong>Vos priorités</strong><ul className="v2-list">{b.suite.priorites.map((x) => <li key={x}>{x}</li>)}</ul></>}
      </Card>
    </>
  );
}

/** Plein écran affiché une fois, au passage à la nouvelle saison. */
export function BilanSaisonEcran({ p, b, onFin }: { p: Partie; b: BilanSaison; onFin: () => void }) {
  return (
    <div className="v2-modal v2-bilan" role="dialog" aria-modal="true" aria-label="Bilan de la saison">
      <div className="v2-sheet">
        <h1>Bilan de la saison {saisonDe(b.annee)}</h1>
        <BilanContenu b={b} sable={p.bacASable} />
        <button className="v2-primary" onClick={() => { bilanVu(p); onFin(); }}>Préparer la saison {saisonDe(b.annee + 1)}</button>
      </div>
    </div>
  );
}

/** Les saisons passées, dans le menu Président. */
export function SaisonsPassees({ p }: { p: Partie }) {
  const [ouvert, setOuvert] = useState<number | null>(null);
  const liste = [...(p.bilansSaison ?? [])].reverse();
  if (!liste.length) return null;
  const b = liste.find((x) => x.annee === ouvert);
  return (
    <Card title="Saisons passées">
      <ul className="v2-list">
        {liste.map((x) => (
          <li key={x.annee}>
            <button className="v2-link" onClick={() => setOuvert(ouvert === x.annee ? null : x.annee)}>
              {saisonDe(x.annee)} : {x.sportif.position}<sup>{x.sportif.position === 1 ? 'er' : 'e'}</sup> en {x.sportif.serie}{x.sportif.issue !== 'maintien' ? ` (${x.sportif.issue})` : ''} · {euros(x.finances.resultat)}
            </button>
          </li>
        ))}
      </ul>
      {b && <BilanContenu b={b} sable={p.bacASable} />}
    </Card>
  );
}

/** Intersaison : la liste de ce qu'il reste à préparer avant la première journée. */
export function PreparationSaison({ p, go }: { p: Partie; go: (m: 'effectif' | 'club' | 'accueil') => void }) {
  const l = preparationSaison(p);
  if (!l) return null;
  const faits = l.filter((x) => x.fait).length;
  return (
    <Card title={`Préparer la saison (${faits}/${l.length})`}>
      <ul className="v2-prepa">
        {l.map((x) => (
          <li key={x.texte} className={x.fait ? 'ok' : ''}>
            <span aria-hidden="true">{x.fait ? '✓' : '○'}</span>
            {x.fait || x.menu === 'accueil' ? <span>{x.texte}</span> : <button className="v2-link" onClick={() => { demanderOnglet(x.onglet); go(x.menu); }}>{x.texte}</button>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
