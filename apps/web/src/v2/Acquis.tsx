/** Ce que vos décisions ont laissé au club : ce que ça change, ce que ça coûte, et comment y retourner. */
import { ACQUIS, acquisActifs, acquisDe, acquisFinis, argentMensuel, assurerComite, LEVIERS, leviersDe, MENSUELS, type IdAcquis, type Levier, type Mensuel, type Partie } from '@president-fc/engine';
import { euros } from './ClubVie.tsx';
import { allerA } from './nav.ts';
import { Card, dateCourte, Pli } from './ui.tsx';

const voir = (id: IdAcquis) => allerA(id === 'cellule' ? { quoi: 'cellule' } : { quoi: 'acquis', id });
/** Trois forces, les mêmes pour tout ce que le club possède. */
const forceLevier = (l: Levier, n: number) => { const x = Math.abs(l === 'preparation' ? n / 4 : l === 'public' ? n * 3 : n); return x < .06 ? 1 : x < .16 ? 2 : 3; };
const forceMois = (n: number) => (Math.abs(n) < .5 ? 1 : Math.abs(n) < 1 ? 2 : 3);

/** Les effets d'une chose, en signes : ce qu'elle change, et l'argent de chaque mois. « court » se limite à l'essentiel. */
export function EffetsAcquis({ p, id, court, sansNom }: { p: Partie; id: IdAcquis; court?: boolean; sansNom?: boolean }) {
  const f = ACQUIS[id], x = acquisDe(p, id) ?? { id, depuis: p.date, origine: '', ...(id === 'cellule' ? { mission: 'adversaires' as const } : {}) }, argent = argentMensuel(p, x);
  const signes = [
    ...(Object.entries(leviersDe(p, x)) as [Levier, number][]).map(([l, n]) => ({ nom: LEVIERS[l], bon: n > 0, k: forceLevier(l, n) })),
    ...(Object.entries(f.mois ?? {}) as [Mensuel, number][]).map(([m, n]) => ({ nom: MENSUELS[m], bon: n > 0, k: forceMois(n) })),
  ];
  return (
    <>
      {!sansNom && <span className="v2-signe ouvre">{f.nom.replace(/^(La |Le |Les |L’)/, (a) => `+ ${a.toLowerCase()}`)}{f.jours ? ` · ${f.jours >= 360 ? `${Math.round(f.jours / 365)} an${f.jours > 540 ? 's' : ''}` : `${Math.round(f.jours / 30)} mois`}` : ''}</span>}
      {!court && signes.map((s) => <span key={s.nom} className={`v2-signe ${s.bon ? 'plus' : 'moins'}`} role="img" aria-label={`${s.nom} : ${s.bon ? 'en hausse' : 'en baisse'}`}>{s.nom} <b>{(s.bon ? '▲' : '▼').repeat(s.k)}</b></span>)}
      {argent !== 0 && <span className={`v2-signe ${argent > 0 ? 'plus' : 'moins'}`}>Par mois <b>{argent > 0 ? '+' : ''}{euros(argent)}</b></span>}
    </>
  );
}

/** Après une décision : ce qui vient d'apparaître au club. */
export function Naissance({ p, id }: { p: Partie; id: IdAcquis }) {
  if (!acquisDe(p, id)) return null;
  return (
    <div className="v2-naissance">
      <small>Nouveau au club · {ACQUIS[id].lieu}</small>
      <strong>{ACQUIS[id].nom}</strong>
      <div className="v2-signes"><EffetsAcquis p={p} id={id} sansNom /></div>
      <button className="v2-primary" onClick={() => voir(id)}>Aller voir</button>
    </div>
  );
}

/** Club › Direction › Nos projets. */
export function AcquisVue({ p }: { p: Partie; onChange: (t?: string) => void }) {
  const l = acquisActifs(p), finis = acquisFinis(p).slice(0, 8), attente = assurerComite(p).decisions.filter((d) => d.attend);
  return (
    <>
      <Card title="Né de vos décisions">
        {l.length ? <button className="v2-primary" onClick={() => allerA({ quoi: 'acquis' })}>Voir la table de vos projets</button> : <p>Rien encore. Vos prochains choix, au comité ou dans le courrier, laisseront ici quelque chose.</p>}
        <ul className="v2-acquis">
          {l.map((x) => (
            <li key={x.id}>
              <button onClick={() => voir(x.id)} aria-label={`${ACQUIS[x.id].nom} : aller voir`}>
                <strong>{ACQUIS[x.id].nom}</strong>
                <small>{x.pause ? 'À l’arrêt, faute d’argent' : `${ACQUIS[x.id].lieu} · depuis le ${dateCourte(x.depuis)}`}</small>
                <span className="v2-signes"><EffetsAcquis p={p} id={x.id} sansNom /></span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      {attente.length > 0 && <Card title="Votés, en attente d’argent"><ul className="v2-ca">{attente.map((d) => <li key={`${d.date}${d.titre}`}><strong>{d.titre}</strong><small className="v2-muted">Voté le {dateCourte(d.date)}. Ça commence dès que la caisse peut payer.</small></li>)}</ul></Card>}
      {finis.length > 0 && <Pli title="Ce qui n’existe plus" resume={`${finis.length}`}><ul className="v2-ca">{finis.map((x) => <li key={`${x.id}${x.depuis}`}><strong>{ACQUIS[x.id].nom}</strong><small className="v2-muted">Du {dateCourte(x.depuis)} au {dateCourte(x.fin!)} · {x.raison}</small></li>)}</ul></Pli>}
    </>
  );
}
