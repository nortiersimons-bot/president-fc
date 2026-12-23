/** Gestion totale : composition sur le terrain, entraînement de la semaine, causeries. */
import { useState } from 'react';
import { CauserieEcran } from './relief/Causerie.tsx';
import {
  assurerTerrain, CAUSERIES, causerieApres, changerFormation, choisirCauserie, choisirSeance, choisirTitulaire, compositionAuto,
  isAvailable, matchReadiness, monEffectif, moralMoyen, postesDe, SEANCES, SOIRS, verifierComposition, effetsCauserie,
  ARRETS_DE_JEU, choisirTireur, valeurTireur, type ArretDeJeu, type Causerie, type CauserieApres, type Formation, type MatchJoue, type Partie, type Seance,
} from '@president-fc/engine';
import { Card, POSTES, POSTES_COURTS, Stars } from './ui.tsx';

const COORDS: Record<Formation, [number, number][]> = {
  '4-4-2': [[50, 90], [14, 70], [37, 74], [63, 74], [86, 70], [14, 45], [37, 49], [63, 49], [86, 45], [37, 20], [63, 20]],
  '4-3-3': [[50, 90], [14, 70], [37, 74], [63, 74], [86, 70], [50, 56], [30, 42], [70, 42], [16, 22], [50, 15], [84, 22]],
  '4-5-1': [[50, 90], [14, 70], [37, 74], [63, 74], [86, 70], [12, 42], [50, 58], [32, 46], [66, 34], [88, 42], [50, 15]],
};

export function Composition({ p, onChange }: { p: Partie; onChange: () => void }) {
  const t = assurerTerrain(p);
  const [slot, setSlot] = useState<number | null>(null);
  const postes = postesDe(t.formation);
  const effectif = monEffectif(p);
  const moy = effectif.reduce((a, j) => a + matchReadiness(j, j.position), 0) / Math.max(1, effectif.length);
  return (
    <>
      <Card title="Composition" action={<button className="v2-link" onClick={() => { compositionAuto(p); onChange(); }}>Composition automatique</button>}>
        <div className="v2-seg" role="radiogroup" aria-label="Système de jeu">
          {(['4-4-2', '4-3-3', '4-5-1'] as Formation[]).map((f) => (
            <button key={f} role="radio" aria-checked={t.formation === f} className={t.formation === f ? 'on' : ''} onClick={() => { changerFormation(p, f); compositionAuto(p); onChange(); }}>{f}</button>
          ))}
        </div>
        <div className="v2-pitch" role="group" aria-label="Terrain">
          {postes.map((pos, i) => {
            const j = t.titulaires[i] ? p.players[t.titulaires[i]!] : undefined;
            const [x, y] = COORDS[t.formation][i]!;
            const ko = j && (!isAvailable(j) || j.injuryDays > 0);
            return (
              <button key={i} className={`v2-slot-j ${ko ? 'ko' : ''} ${slot === i ? 'on' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} onClick={() => setSlot(i)}
                aria-label={`${POSTES[pos]} : ${j ? `${j.firstName} ${j.lastName}` : 'à choisir'}`}>
                <span className="pos">{POSTES_COURTS[pos]}</span>
                <span className="nm">{j ? j.lastName : 'Choisir'}</span>
              </button>
            );
          })}
        </div>
        <p className="v2-muted">Touchez un poste pour choisir le joueur. Un titulaire blessé ou absent est remplacé le jour du match.</p>
      </Card>
      {slot !== null && (
        <div className="v2-modal" role="dialog" aria-modal="true" aria-label="Choisir un joueur" onClick={() => setSlot(null)}>
          <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{POSTES[postes[slot]!]}</h2>
            <ul className="v2-pick">
              {[...effectif]
                .filter((j) => (postes[slot] === 'GK') === (j.position === 'GK'))
                .sort((a, b) => matchReadiness(b, postes[slot]!) - matchReadiness(a, postes[slot]!))
                .map((j) => {
                  const dispo = isAvailable(j);
                  return (
                    <li key={j.id}>
                      <button disabled={!dispo} onClick={() => { choisirTitulaire(p, slot, j.id); setSlot(null); onChange(); }}>
                        <span className="pos">{POSTES_COURTS[j.position]}</span>
                        <span className="nm">{j.firstName} {j.lastName}{t.titulaires.includes(j.id) && <small> · titulaire</small>}</span>
                        <Stars value={3 + (matchReadiness(j, postes[slot]!) - moy) * 0.9} />
                        {!dispo && <small className="neg">{j.injuryDays > 0 ? 'Blessé' : 'Suspendu'}</small>}
                      </button>
                    </li>
                  );
                })}
            </ul>
            <button className="v2-ghost" onClick={() => setSlot(null)}>Fermer</button>
          </div>
        </div>
      )}
    </>
  );
}

const COINS: Record<ArretDeJeu, [number, number]> = { corner: [90, 13], coupFranc: [70, 60], penalty: [44, 36] };
/** Qui frappe : on touche le ballon posé sur la pelouse, on choisit le joueur. */
export function TireursVue({ p, onChange }: { p: Partie; onChange: () => void }) {
  const [quoi, setQuoi] = useState<ArretDeJeu | null>(null), t = assurerTerrain(p).tireurs ?? {}, onze = new Set(assurerTerrain(p).titulaires);
  const liste = (a: ArretDeJeu) => monEffectif(p).filter((j) => j.position !== 'GK').sort((x, y) => Number(onze.has(y.id)) - Number(onze.has(x.id)) || valeurTireur(y, a) - valeurTireur(x, a));
  return (
    <Card title="Les tireurs">
      <div className="v2-pitch tireurs" role="group" aria-label="Les ballons arrêtés">
        <i className="but" aria-hidden="true" /><i className="surface" aria-hidden="true" />
        {(Object.keys(COINS) as ArretDeJeu[]).map((a) => { const j = t[a] ? p.players[t[a]!] : undefined; return (
          <button key={a} className="v2-slot-j" style={{ left: `${COINS[a][0]}%`, top: `${COINS[a][1]}%` }} onClick={() => setQuoi(a)} aria-label={`${ARRETS_DE_JEU[a].nom} : ${j ? `${j.firstName} ${j.lastName}` : 'l’entraîneur choisit'}`}>
            <span className="pos ballon" aria-hidden="true">⚽</span><span className="nm">{ARRETS_DE_JEU[a].nom}</span><span className="nm qui">{j ? j.lastName : 'Au choix'}</span>
          </button>
        ); })}
      </div>
      {quoi && (
        <div className="v2-modal" role="dialog" aria-modal="true" aria-label={ARRETS_DE_JEU[quoi].nom} onClick={() => setQuoi(null)}>
          <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{ARRETS_DE_JEU[quoi].nom}</h2><p className="v2-muted">{ARRETS_DE_JEU[quoi].qualite}</p>
            <ul className="v2-pick">
              <li><button onClick={() => { choisirTireur(p, quoi, null); setQuoi(null); onChange(); }}><span className="nm">Laisser l’équipe décider</span></button></li>
              {liste(quoi).map((j) => <li key={j.id}><button aria-pressed={t[quoi] === j.id} onClick={() => { choisirTireur(p, quoi, j.id); setQuoi(null); onChange(); }}><span className="pos">{POSTES_COURTS[j.position]}</span><span className="nm">{j.firstName} {j.lastName}{onze.has(j.id) && <small> · titulaire</small>}{t[quoi] === j.id && <small> · désigné</small>}</span><Stars value={3 + (valeurTireur(j, quoi) - moyenne(liste(quoi).map((x) => valeurTireur(x, quoi)))) * .45} /></button></li>)}
            </ul>
            <button className="v2-ghost" onClick={() => setQuoi(null)}>Fermer</button>
          </div>
        </div>
      )}
    </Card>
  );
}
const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

export function Entrainement({ p, onChange }: { p: Partie; onChange: () => void }) {
  const t = assurerTerrain(p);
  return (
    <Card title="Entraînement de la semaine">
      <p className="v2-muted">Trois soirs par semaine. Les joueurs qui travaillent manquent parfois la séance.</p>
      {SOIRS.map((s, k) => (
        <div key={s.jour} className="v2-soir">
          <strong>{s.nom}</strong>
          <div className="v2-chips">
            {(Object.keys(SEANCES) as Seance[]).map((x) => (
              <button key={x} className={t.entrainement[k] === x ? 'on' : ''} aria-pressed={t.entrainement[k] === x} title={SEANCES[x].texte}
                onClick={() => { choisirSeance(p, k, x); onChange(); }}>{SEANCES[x].nom}</button>
            ))}
          </div>
          <small className="v2-muted">{SEANCES[t.entrainement[k] ?? 'repos'].texte} {SEANCES[t.entrainement[k] ?? 'repos'].effet}.</small>
        </div>
      ))}
      <div className="v2-kpis">
        <div><small>Automatismes</small><strong>{Math.round(t.cohesion)}</strong></div>
        <div><small>Moral du groupe</small><strong>{Math.round(moralMoyen(p))}</strong></div>
        <div><small>Fatigue moyenne</small><strong>{Math.round(monEffectif(p).reduce((a, j) => a + j.fatigue, 0) / Math.max(1, monEffectif(p).length))}</strong></div>
      </div>
    </Card>
  );
}

/** Avant le match : choisir la causerie, puis jouer. */
export function CauserieAvant({ p, onChange, onJouer, onClose, onCorriger }: { p: Partie; onChange: () => void; onJouer: () => void; onClose: () => void; onCorriger: () => void }) {
  const [verif] = useState(() => verifierComposition(p));
  const [accepte, setAccepte] = useState(verif.problemes.length === 0);
  if (!accepte)
    return (
      <div className="v2-modal" role="dialog" aria-modal="true" aria-label="Composition à vérifier" onClick={onClose}>
        <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
          <h2>Composition à vérifier</h2>
          {p.mode === 'total' && <p className="v2-muted">{verif.valides} titulaire{verif.valides > 1 ? 's' : ''} sur 11 peuvent jouer.</p>}
          <ul className="v2-list">{verif.problemes.map((x) => <li key={x}>{x}</li>)}</ul>
          {p.mode === 'total' && verif.valides < 11 && <p className="v2-muted">Si vous jouez quand même, l’entraîneur remplace les absents par les meilleurs disponibles.</p>}
          <div className="v2-actions">
            {p.mode === 'total' && <button className="v2-primary" onClick={onCorriger}>Corriger la composition</button>}
            <button className="v2-ghost" onClick={() => (p.mode === 'total' ? setAccepte(true) : onJouer())}>Jouer quand même</button>
          </div>
        </div>
      </div>
    );
  return <CauserieEcran p={p} onChange={onChange} onJouer={onJouer} onClose={onClose} />;
}

export function CauserieApresMatch({ p, m, onDone }: { p: Partie; m: MatchJoue; onDone: (texte: string) => void }) {
  const choix: [CauserieApres, string][] = [['feliciter', 'Féliciter'], ['neutre', 'Rester sobre'], ['recadrer', 'Recadrer']];
  return (
    <div className="v2-apres">
      <strong>Après le match, vous dites :</strong>
      <div className="v2-actions">
        {choix.map(([k, l]) => (
          <button key={k} className="v2-ghost" onClick={() => onDone(causerieApres(p, k, m.result, m.homeId === p.clubId))}>{l}</button>
        ))}
      </div>
    </div>
  );
}
