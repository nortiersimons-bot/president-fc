/** Coupes (parcours, prochain tour) et matchs amicaux de préparation. */
import { EscaleCarte } from './relief/Sorties.tsx';
import { useState } from 'react';
import { adversairesAmicaux, COMP_NAME, libelleEurope, METEO, meteoDu, nomTour, programmerAmical, type Partie } from '@president-fc/engine';
import { Card, dateCourte } from './ui.tsx';

export function CoupesVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const co = p.coupes;
  const advs = adversairesAmicaux(p);
  const [adv, setAdv] = useState(advs[0] ?? '');
  const [dom, setDom] = useState(true);
  const club = (id: string) => p.pyramid.clubs[id]?.short ?? '—';
  if (!co) return <Card title="Coupes"><p className="v2-muted">Les coupes commencent à la reprise de la saison.</p></Card>;
  const debut = (p.pyramid.rounds[p.seriesId] ?? [])[0]?.date ?? `${p.pyramid.year}-09-01`;
  const prepa = p.date < debut;
  return (
    <>
      <EuropeCarte p={p} />
      <EscaleCarte p={p} />
      {co.liste.length === 0 && <Card title="Coupes"><p className="v2-muted">Le club ne joue aucune coupe cette saison.</p></Card>}
      {co.liste.map((c) => {
        const paire = c.tirage.find((x) => x.home === p.clubId || x.away === p.clubId);
        const date = c.dates[c.tour];
        return (
          <Card key={c.id} title={c.nom}>
            {!c.inscrit ? (
              <p className="v2-muted">Le club n’est pas concerné cette saison.</p>
            ) : c.vainqueur ? (
              <p><strong>{c.vainqueur === p.clubId ? 'Vous avez gagné la coupe !' : `Vainqueur : ${p.pyramid.clubs[c.vainqueur]!.name}.`}</strong></p>
            ) : c.elimine ? (
              <p className="v2-muted">Éliminé. Les {nomTour(c)} se jouent sans vous.</p>
            ) : paire && date ? (
              <p>
                <strong>{nomTour(c)[0]!.toUpperCase() + nomTour(c).slice(1)}</strong> le {dateCourte(date)} :{' '}
                {paire.home === p.clubId ? `contre ${club(paire.away)} (à domicile)` : `à ${club(paire.home)}`}.
                <span className="v2-muted"> Encore {c.restants.length} clubs en lice.</span>
              </p>
            ) : (
              <p className="v2-muted">Le club entre en lice à un tour suivant ({c.restants.length} clubs encore en course).</p>
            )}
            {c.parcours.length > 0 && (
              <ul className="v2-news">
                {c.parcours.map((e, i) => (
                  <li key={i}>
                    <time>{e.tour}</time>
                    {e.pour}-{e.contre}{e.tab ? ` (t.a.b. ${e.tab[0]}-${e.tab[1]})` : ''} {e.domicile ? 'contre' : 'à'} {club(e.adversaire)} · {e.qualifie ? 'qualifié' : 'éliminé'}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
      <Card title="Matchs amicaux">
        <p className="v2-muted">
          En juillet et en août, avant le championnat : jusqu’à quatre amicaux le samedi. Ils soudent le groupe et remettent les joueurs en forme, avec un peu de buvette à domicile.
        </p>
        {co.amicaux.length > 0 && (
          <ul className="v2-news">
            {co.amicaux.map((a, i) => {
              const m = meteoDu(p, a.date);
              return (
                <li key={i}>
                  <time>{dateCourte(a.date)}</time>
                  {a.pour !== undefined ? `${a.pour}-${a.contre} ` : ''}{a.domicile ? 'contre' : 'à'} {club(a.adversaire)}
                  {a.pour === undefined && <span className="v2-muted"> · prévu ({METEO[m.type].nom.toLowerCase()}, {m.temperature} °C)</span>}
                </li>
              );
            })}
          </ul>
        )}
        {prepa && co.amicaux.length < 4 && advs.length > 0 ? (
          <div className="v2-amical">
            <label>
              Adversaire
              <select value={adv} onChange={(e) => setAdv(e.target.value)} aria-label="Adversaire de l’amical">
                {advs.map((id) => <option key={id} value={id}>{p.pyramid.clubs[id]!.name}</option>)}
              </select>
            </label>
            <div className="v2-seg" role="group" aria-label="Lieu">
              <button className={dom ? 'on' : ''} onClick={() => setDom(true)}>Chez nous</button>
              <button className={!dom ? 'on' : ''} onClick={() => setDom(false)}>Chez eux</button>
            </div>
            <button className="v2-ghost" onClick={() => onChange(programmerAmical(p, adv, dom).texte)}>Programmer l’amical</button>
          </div>
        ) : !prepa ? <p className="v2-muted">La saison est lancée : plus d’amicaux avant l’été prochain.</p> : null}
      </Card>
    </>
  );
}

/** Parcours européen de la saison : prochain match, points en phase de ligue, primes déjà touchées. */
function EuropeCarte({ p }: { p: Partie }) {
  const e = p.europe;
  if (!e) return null;
  const club = (id: string) => p.pyramid.clubs[id]?.name ?? '—';
  const prochain = e.matchs.find((m) => m.pour === undefined);
  const joues = e.matchs.filter((m) => m.pour !== undefined);
  return (
    <Card title={COMP_NAME[e.comp]}>
      {e.fini ? <p><strong>{e.fini}</strong></p> : prochain && (
        <p>
          <strong>{libelleEurope(p, prochain).split(' · ')[1]}</strong> le {dateCourte(prochain.date)} :{' '}
          {prochain.neutre ? `contre ${club(prochain.adversaire)} (terrain neutre)` : prochain.domicile ? `contre ${club(prochain.adversaire)} (à domicile)` : `à ${club(prochain.adversaire)}`}.
        </p>
      )}
      {e.matchs.some((m) => m.etape === 'league') && <p className="v2-muted">Phase de ligue : {e.points} point{e.points > 1 ? 's' : ''}.</p>}
      {!p.bacASable && e.gains > 0 && <p className="v2-muted">Primes UEFA déjà touchées : {e.gains.toLocaleString('fr-BE')} €.</p>}
      {joues.length > 0 && (
        <ul className="v2-news">
          {joues.map((m, i) => (
            <li key={i}><time>{dateCourte(m.date)}</time>{m.domicile ? `${p.pyramid.clubs[p.clubId]!.short} ${m.pour}–${m.contre} ${club(m.adversaire)}` : `${club(m.adversaire)} ${m.contre}–${m.pour} ${p.pyramid.clubs[p.clubId]!.short}`}{m.tab ? ` (t.a.b. ${m.tab[0]}-${m.tab[1]})` : ''}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
