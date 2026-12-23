/** Les décisions à prendre : qui demande, ce que chaque choix met en jeu, puis ce qui a vraiment changé. */
import { useMemo, useState } from 'react';
import {
  assurerVie, choixAvecEnjeux, consignes, decisionsOuvertes, donnerConsigne, INDICATEURS, passerSoiree, responsableDe, ROUTINES, soireesLibres, soireesProposees, enPro, trancherDecision,
  type DecisionVue, type Effet, type Enjeu, type Indicateur, type Partie, type ResultatDecision, type Routine, type SoireeLibre,
} from '@president-fc/engine';
import { EffetsAcquis, Naissance } from './Acquis.tsx';
import { allerA } from './nav.ts';
import { reliefPossible } from './relief/Relief.tsx';
import { dateCourte, joursEntre, Pli } from './ui.tsx';
import { euros } from './ClubVie.tsx';
import { Visage } from './Visage.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

const REPERES: Record<Indicateur, string> = { ...INDICATEURS, joueur: 'Joueur', reputation: 'Réputation', maison: 'Maison' };
const FORCE = ['', 'un peu', 'nettement', 'beaucoup'];

export function Signe({ e }: { e: Enjeu }) {
  const fleche = e.sens === 0 ? '↕' : (e.sens > 0 ? '▲' : '▼').repeat(e.force);
  const ton = e.sens === 0 ? 'peut' : e.sens > 0 ? 'plus' : 'moins';
  const dit = e.montant !== undefined ? euros(e.montant) : `${e.sens === 0 ? 'peut monter ou descendre' : `${e.sens > 0 ? 'monte' : 'baisse'} ${FORCE[e.force]}`}${e.incertain ? ', pas certain' : ''}`;
  return (
    <span className={`v2-signe ${ton}`} role="img" aria-label={`${INDICATEURS[e.quoi]} : ${dit}`}>
      {REPERES[e.quoi]} <b>{e.montant !== undefined ? `${e.montant > 0 ? '+' : ''}${euros(e.montant)}` : fleche}</b>{e.incertain && e.sens !== 0 ? ' ?' : ''}
    </span>
  );
}

const valeur = (e: Effet) => (e.quoi === 'caisse' ? `${e.delta > 0 ? '+' : ''}${euros(e.delta)}` : `${e.delta > 0 ? '+' : '−'}${Math.abs(e.delta)}`);

export function Effets({ effets }: { effets: Effet[] }) {
  if (!effets.length) return null;
  return (
    <ul className="v2-effets" aria-label="Ce qui a changé">
      {effets.map((e, i) => <li key={i} className={e.delta > 0 ? 'plus' : 'moins'}><span>{e.qui ?? REPERES[e.quoi]}</span><b>{valeur(e)}</b></li>)}
    </ul>
  );
}

const etiquette = (d: DecisionVue) => (d.source === 'vestiaire' ? 'À trancher' : d.source === 'presse' ? 'Conférence de presse' : d.categorie);

export function DecisionCarte({ p, d, onTranche }: { p: Partie; d: DecisionVue; onTranche: (r: ResultatDecision) => void }) {
  const [toujours, setToujours] = useState(false);
  const choix = useMemo(() => choixAvecEnjeux(p, d.cle), [p, d.cle, p.date, assurerVie(p).caisse]);
  const { libres } = soireesLibres(p), scene = d.scene && reliefPossible() ? d.scene : null;
  const reste = d.expire && d.source !== 'match' ? joursEntre(p.date, d.expire) : null;
  return (
    <section className="v2-situation v2-decision" aria-label={etiquette(d)}>
      <header>
        <Visage p={p} id={d.qui.id} nom={d.qui.nom} genre={d.qui.genre} taille={52} />
        <div>
          <small>{etiquette(d)}{reste !== null && reste <= 3 ? ` · ${reste <= 0 ? 'dernier jour' : `encore ${reste} j`}` : ''}</small>
          <h2>{d.titre}</h2>
          <span className="v2-muted">{d.qui.nom}</span>
        </div>
      </header>
      {d.rappel && <p className="v2-rappel">Le {dateCourte(d.rappel.date)}, vous aviez choisi : « {d.rappel.choix} ».</p>}
      <p>{d.texte}</p>
      {scene && <button className="v2-primary" onClick={() => allerA({ quoi: 'rencontre', cle: d.cle })}>{scene === 'repas' ? 'Se mettre à table' : 'Entrer dans la salle'}</button>}
      <div className="v2-options">
        {choix.map((c, i) => scene && !(scene === 'repas' && i === choix.length - 1) ? null : (
          <button key={i} className="v2-ghost" onClick={() => { const r = trancherDecision(p, d.cle, i, toujours); if (r) onTranche(r); }}>
            <strong>{c.label}</strong>
            <span className="v2-signes">
              {c.enjeux.map((e) => <Signe key={e.quoi} e={e} />)}
              {c.soiree && <span className={`v2-signe ${libres > 0 ? 'soiree' : 'moins'}`}>{libres > 0 ? 'Une soirée' : 'Une soirée de trop'}</span>}
              {c.ouvre.map((id) => <EffetsAcquis key={id} p={p} id={id} court />)}
              {c.suite && <span className="v2-signe suite">Aura des suites</span>}
              {!c.enjeux.length && !c.soiree && !c.suite && !c.ouvre.length && <span className="v2-signe suite">Sans effet immédiat</span>}
            </span>
          </button>
        ))}
      </div>
      {d.routine && <label className="v2-check"><input type="checkbox" checked={toujours} onChange={(e) => setToujours(e.target.checked)} /> Faire pareil toute la saison</label>}
    </section>
  );
}

/** Le résultat prend la place de la carte tranchée. */
export function ResultatCarte({ p, r, onFermer }: { p: Partie; r: ResultatDecision; onFermer: () => void }) {
  return (
    <section className="v2-situation v2-decision v2-resultat" aria-label="Résultat de votre décision" role="status">
      <header>
        <Visage p={p} id={r.qui.id} nom={r.qui.nom} genre={r.qui.genre} taille={44} />
        <div><small>{r.titre}</small><h2>{r.choix}</h2></div>
      </header>
      <p>{r.texte}</p>
      <Effets effets={r.effets} />
      {r.ouvre.map((id) => <Naissance key={id} p={p} id={id} />)}
      {r.suite && <p className="v2-muted">Vous en entendrez encore parler.</p>}
      <div className="v2-actions"><button className="v2-ghost" onClick={onFermer}>Compris</button></div>
    </section>
  );
}

/** Toutes les décisions ouvertes, plus ce que les responsables ont réglé seuls aujourd'hui. */
export function DecisionsAccueil({ p, onChange }: Props) {
  const [vu, setVu] = useState<{ date: string; r: ResultatDecision } | null>(null);
  const ds = decisionsOuvertes(p);
  const auto = p.jourMatch?.date === p.date ? p.jourMatch.auto ?? [] : [];
  return (
    <>
      {vu && vu.date === p.date && <ResultatCarte p={p} r={vu.r} onFermer={() => setVu(null)} />}
      {ds.map((d) => <DecisionCarte key={d.cle} p={p} d={d} onTranche={(r) => { setVu({ date: p.date, r }); onChange(); }} />)}
      {auto.length > 0 && (
        <Pli title="Réglé sans vous aujourd’hui" resume={auto.map((a) => a.nom).join(', ')}>
          <ul className="v2-ca">{auto.map((a, i) => <li key={i}><strong>{a.nom}</strong><span>{a.texte}</span><small className="v2-muted">Par {a.par}</small></li>)}</ul>
        </Pli>
      )}
    </>
  );
}

/** Les soirées de la semaine : libres, elles servent à quelque chose si on le décide. */
export function SoireesAccueil({ p, onChange }: Props) {
  const { libres, total } = soireesLibres(p);
  if (!total) return null;
  return (
    <Pli title="Vos soirées" resume={libres ? `${libres} libre${libres > 1 ? 's' : ''} sur ${total} cette semaine` : 'Toutes prises cette semaine'}>
      {libres > 0 ? (
        <div className="v2-choix">
          {(Object.keys(soireesProposees(p)) as SoireeLibre[]).map((k) => (
            <button key={k} className="v2-ghost" onClick={() => { const r = passerSoiree(p, k); onChange(`${r.texte}${r.effets.length ? ` (${r.effets.map((e) => `${REPERES[e.quoi]} ${valeur(e)}`).join(', ')})` : ''}`); }}>
              <strong>{soireesProposees(p)[k].nom}</strong><small>{soireesProposees(p)[k].texte}</small>
            </button>
          ))}
        </div>
      ) : <p className="v2-muted">Une invitation de plus se paierait à la maison. Le compteur repart lundi.</p>}
    </Pli>
  );
}

/** Les questions de routine, réglées une fois pour la saison. */
export function ConsignesVue({ p, onChange }: Props) {
  if (enPro(p)) return null; // ces questions de routine n'existent pas dans un club professionnel
  const c = consignes(p).choix;
  const n = Object.keys(c).length;
  return (
    <Pli title="Vos consignes de la saison" resume={n ? `${n} question${n > 1 ? 's' : ''} réglée${n > 1 ? 's' : ''} d’avance` : 'Répondre une fois aux questions qui reviennent'}>
      <ul className="v2-consignes">
        {(Object.keys(ROUTINES) as Routine[]).map((r) => {
          const pole = ROUTINES[r].pole;
          const resp = pole ? responsableDe(p, pole) : undefined;
          return (
            <li key={r}>
              <label htmlFor={`consigne-${r}`}>{ROUTINES[r].nom}</label>
              <select id={`consigne-${r}`} className="v2-ghost" value={c[r] === undefined ? '' : String(c[r])} onChange={(e) => {
                const v = e.target.value;
                donnerConsigne(p, r, v === '' ? null : v === 'responsable' ? 'responsable' : Number(v));
                onChange('C’est noté pour toute la saison.');
              }}>
                <option value="">Me demander</option>
                {resp && <option value="responsable">Laisser {resp.nom} décider</option>}
                {ROUTINES[r].choix.map((x, i) => <option key={x} value={i}>{x}</option>)}
              </select>
            </li>
          );
        })}
      </ul>
    </Pli>
  );
}
