/** Ce que vos décisions ont fait exister : la salle d'analyse, et la table où chaque projet du club a son objet. */
import { useEffect, useState } from 'react';
import {
  ACQUIS, acquisActifs, acquisDe, argentMensuel, donnerMission, fermerAcquis, MISSIONS, niveau, playerAbility, prochainAdversaire, rapportCellule, rodage,
  type IdAcquis, type Mission, type Partie,
} from '@president-fc/engine';
import { EffetsAcquis } from '../Acquis.tsx';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { dateCourte, insecable } from '../ui.tsx';
import type { EtatCellule, MondeCellule } from './cellule.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { Scene } from './Relief.tsx';
import type { EtatVitrine, MondeVitrine } from './vitrine.ts';

const MISSIONS_ID = Object.keys(MISSIONS) as Mission[];

function etatCellule(p: Partie, gens: { nom: string }[]): EtatCellule {
  const adv = prochainAdversaire(p), club = adv ? p.pyramid.clubs[adv]! : null, part = (n: number, max: number) => Math.max(.06, Math.min(1, n / max));
  const candidats = (p.mercato?.candidats ?? []).map((c) => p.players[c.playerId]!).filter(Boolean).sort((a, b) => playerAbility(b) - playerAbility(a)).slice(0, 5);
  const jambes = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean).sort((a, b) => b.injuryDays - a.injuryDays || b.fatigue - a.fatigue).slice(0, 5), haut = candidats[0] ? playerAbility(candidats[0]) : 1;
  return {
    graine: graineDe(p.clubId), couleurs: couleurs(p), moi: moiDe(p), gens: gens.map((g) => autrui(p, `cellule:${g.nom}`, g.nom.split(' ')[0]!, 'staff', { type: 'pull' }, 31)),
    contre: { nom: club ? club.short : 'Votre saison', couleurs: club ? [club.colors[0], club.colors[1]] : ['#d8dcdd', '#8b949a'] },
    lignes: { recrues: candidats.map((j) => ({ nom: `${j.firstName[0]}. ${j.lastName}`, part: part(playerAbility(j), haut * 1.08) })), blessures: jambes.map((j) => ({ nom: `${j.firstName[0]}. ${j.lastName}`, part: j.injuryDays ? 1 : part(j.fatigue, 30) })) },
  };
}

/* ---------- La salle d'analyse ---------- */
export function CelluleEcran({ p, onChange, onFin }: Props) {
  const x = acquisDe(p, 'cellule'), [dit, setDit] = useState(''), [pres, setPres] = useState(false), [fin, setFin] = useState(''), [sur, setSur] = useState(false);
  const [etat] = useState<EtatCellule | null>(() => x ? etatCellule(p, x.gens ?? []) : null); useEffect(() => { if (!x) onFin(); else if (!x.vu) { x.vu = true; onChange(); } }, []);
  if (!etat || (!x && !fin)) return null;
  const mission = x?.mission ?? 'adversaires', forme = x ? Math.round(rodage(p, x) * 100) : 0, i = MISSIONS_ID.indexOf(mission), chef = x?.gens?.[i];
  const confier = (m: Mission) => { const r = donnerMission(p, m); setDit(r.texte); setPres(true); onChange(); };
  const corps = (
    <Cadre titre="La salle d’analyse" sous={x ? (x.pause ? 'À l’arrêt, faute d’argent' : `${euros(-argentMensuel(p, x))}/mois`) : 'Fermée'} sortie="Sortir" fin={fin} bouton="Éteindre les écrans" onFin={onFin}>
      {x && (sur ? (
        <><h3>Vraiment les laisser partir ?</h3><div className="entree-choix horaire"><button onClick={() => { setFin(fermerAcquis(p, 'cellule').texte); onChange(); }}><strong>Oui, fermer</strong><small>Leurs modèles s’en vont avec eux</small></button><button onClick={() => setSur(false)}><strong>Non, ils restent</strong><small>Ils n’ont rien entendu</small></button></div></>
      ) : (
        <>
          <h3 role="status">{insecable(dit || `${chef ? `${chef.nom.split(' ')[0]} : ` : ''}« ${rapportCellule(p, x)} »`)}</h3>
          <div className="entree-choix trois">{MISSIONS_ID.map((m) => <button key={m} className={m === mission ? 'on' : ''} aria-pressed={m === mission} onClick={() => confier(m)}><strong>{MISSIONS[m].nom}</strong><small>{MISSIONS[m].note}</small></button>)}</div>
          <div className="acquis-forme"><span>Ils connaissent le club</span><i role="img" aria-label={`${forme} %`}><b style={{ width: `${forme}%` }} /></i><strong>{forme} %</strong></div>
          <div className="acquis-pied"><button className="v2-ghost clair" onClick={() => setPres(!pres)}>{pres ? 'Voir toute la salle' : 'Regarder l’écran'}</button><button className="v2-ghost clair" onClick={() => setSur(true)}>Fermer la cellule</button></div>
        </>
      ))}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La cellule d’analyse de données">
      <Scene<MondeCellule> famille="cellule" cle={JSON.stringify(etat)} creer={(u) => u.creerCellule(etat)} regler={(m) => m.regler(mission, !!dit)} vif vue={(m) => (pres ? m.vues.mur! : m.vues.salle!)} cleVue={pres ? 'mur' : 'salle'} label="Trois ingénieurs devant un mur d’images" className="relief-plein" marge={marge(fin ? 190 : 330)} repli={corps}
        reperes={x && !fin && !pres ? (x.gens ?? []).map((g, k) => ({ id: g.nom, ton: 'nom' as const, on: k === i, at: (m: MondeCellule) => m.atG[k] ?? null, contenu: <span>{g.nom.split(' ')[0]}</span> })) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- Né de vos décisions ---------- */
export function AcquisEcran({ p, onChange, onFin, id }: Props & { id?: IdAcquis }) {
  const l = acquisActifs(p), [sel, setSel] = useState<IdAcquis | null>(() => (id && l.some((x) => x.id === id) ? id : null)), [fin, setFin] = useState(''), [sur, setSur] = useState(false);
  useEffect(() => { if (!l.length) onFin(); }, []); const k = l.findIndex((x) => x.id === sel), x = k < 0 ? null : l[k]!;
  useEffect(() => { if (x && !x.vu) { x.vu = true; onChange(); } }, [sel]);
  const etat: EtatVitrine = { graine: graineDe(p.clubId), couleurs: couleurs(p), pro: niveau(p) <= 3, objets: l.map((q) => ({ id: q.id, objet: ACQUIS[q.id].objet, pause: !!q.pause })) };
  if (!l.length && !fin) return null;
  const f = x ? ACQUIS[x.id] : null, choisir = (n: number) => { setSur(false); setSel(l[(n + l.length) % l.length]!.id); }, mois = l.reduce((n, q) => n + argentMensuel(p, q), 0);
  const corps = (
    <Cadre titre={f?.nom ?? 'Né de vos décisions'} sous={x && f ? f.lieu : `${l.length} en vie`} sortie="Fermer" fin={fin} bouton={l.length ? 'Revenir à la table' : 'Fermer'} onFin={() => { if (fin && l.length) { setFin(''); setSel(null); } else onFin(); }}>
      {x && f ? (
        <>
          <h3 role="status">{insecable(x.pause ? 'La caisse ne suit plus : tout est à l’arrêt.' : f.note)}</h3>
          <div className="v2-signes acquis-effets"><EffetsAcquis p={p} id={x.id} sansNom /></div>
          <p className="mots-note">Décidé le {dateCourte(x.depuis)}{x.jusqua ? `, jusqu’au ${dateCourte(x.jusqua)}` : ''}{x.total ? ` · ${x.total > 0 ? 'rapporté' : 'coûté'} jusqu’ici : ${euros(Math.abs(x.total))}` : ''}</p>
          {sur ? <div className="entree-choix horaire"><button onClick={() => { setFin(fermerAcquis(p, x.id).texte); setSur(false); onChange(); }}><strong>Oui, arrêter</strong><small>Ceux qui y tenaient le prendront mal</small></button><button onClick={() => setSur(false)}><strong>Non, on garde</strong><small>Rien ne change</small></button></div>
            : <div className="acquis-pied">{l.length > 1 && <button className="v2-ghost clair" aria-label="Projet précédent" onClick={() => choisir(k - 1)}>‹</button>}{x.id === 'cellule' ? <button className="v2-primary" onClick={() => allerA({ quoi: 'cellule' })}>Entrer dans la salle</button> : f.fermer ? <button className="v2-ghost clair" onClick={() => setSur(true)}>Y mettre fin</button> : <button className="v2-ghost clair" onClick={() => setSel(null)}>Toute la table</button>}{l.length > 1 && <button className="v2-ghost clair" aria-label="Projet suivant" onClick={() => choisir(k + 1)}>›</button>}</div>}
        </>
      ) : <><h3>{mois ? `En tout, ${mois < 0 ? 'cela vous coûte' : 'cela vous rapporte'} ${euros(Math.abs(mois))} par mois.` : 'Rien de tout cela n’existait avant vous.'}</h3><button className="v2-primary" onClick={() => choisir(0)}>Regarder de près</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Né de vos décisions">
      <Scene<MondeVitrine> famille="vitrine" cle={JSON.stringify(etat)} creer={(u) => u.creerVitrine(etat)} regler={(m) => m.regler(k < 0 ? null : k)} vif vue={(m) => m.vueDe(k < 0 ? null : k)} cleVue={sel ?? 'table'} label="La table de vos projets" className="relief-plein" marge={marge(x ? 270 : 190)} repli={corps}
        reperes={!x && !fin ? l.map((q, n) => ({ id: q.id, ton: q.vu ? 'nom' as const : 'or' as const, at: (m: MondeVitrine) => m.atO[n] ?? null, label: ACQUIS[q.id].nom, contenu: <span>{q.vu ? 'Voir' : 'Nouveau'}</span>, onClick: () => setSel(q.id) })) : []}>{corps}</Scene>
    </div>
  );
}
