/** Blessures longues (soins), sécurité au stade (dispositif) et sponsoring en nature. */
import { huisClosATrancher, huisClosEnCours } from '@president-fc/engine';
import { allerA } from './nav.ts';
import {
  assurerQuotidien, choisirSoin, coutDispositif, assurerVie, ECHELLE, niveau, repondreNature, reglerDispositif, securiteRequise, SOINS,
  type Dispositif, type Partie, type Resultat, type Soin,
} from '@president-fc/engine';
import { Card } from './ui.tsx';
import { euros } from './ClubVie.tsx';

export function BlessuresLongues({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const q = assurerQuotidien(p);
  const act = (r: Resultat) => onChange(r.texte);
  if (!q.longues.length) return null;
  return (
    <Card title="Blessures longues">
      <ul className="v2-cands">
        {q.longues.map((l) => {
          const j = p.players[l.playerId];
          if (!j) return null;
          return (
            <li key={l.playerId}>
              <div className="hd"><strong>{j.firstName} {j.lastName}</strong><small>{j.injuryDays} jours d’arrêt</small></div>
              {l.soin ? <p className="v2-muted">{SOINS[l.soin].nom}{l.retour ? `, retour prévu vers le ${l.retour.split('-').reverse().join('/')}` : ''}.</p> : (
                <div className="v2-actions">
                  {(Object.keys(SOINS) as Soin[]).map((s) => (
                    <button key={s} className="v2-ghost" title={SOINS[s].texte} onClick={() => act(choisirSoin(p, l.playerId, s))}>{SOINS[s].nom}{SOINS[s].cout ? ` (${euros(SOINS[s].cout)})` : ''}</button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function SecuriteVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  if (!securiteRequise(p)) return null;
  const q = assurerQuotidien(p);
  const aff = assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect;
  const noms: Record<Dispositif, string> = { minimum: 'Minimum', normal: 'Habituel', renforce: 'Renforcé' };
  return (
    <Card title="Sécurité au stade">
      <p className="v2-muted">En divisions nationales, le club répond des incidents dans son stade : fumigènes, envahissements, bagarres. Une récidive dans la saison double l’amende.</p>
      <div className="v2-seg" role="radiogroup" aria-label="Dispositif de sécurité">
        {(['minimum', 'normal', 'renforce'] as Dispositif[]).map((d) => {
          const c = coutDispositif(p, aff, d);
          return <button key={d} role="radio" aria-checked={q.dispositif === d} className={q.dispositif === d ? 'on' : ''} onClick={() => onChange(reglerDispositif(p, d).texte)}>{noms[d]}{c ? ` (${c > 0 ? '+' : '−'}${euros(Math.abs(c))} par match)` : ''}</button>;
        })}
      </div>
      {huisClosEnCours(p) && <div className="v2-actions"><p><strong>Huis clos</strong> contre {huisClosEnCours(p)!.matchs.map((x) => p.pyramid.clubs[x.adversaire]!.short).join(' et ')}.</p>{huisClosATrancher(p) && <button className="v2-primary" onClick={() => allerA({ quoi: 'huisclos' })}>Répondre à la commission</button>}</div>}
      {q.incidents.length > 0 && <p className="v2-muted">Dernier incident : {q.incidents[q.incidents.length - 1]!.texte} ({q.incidents[q.incidents.length - 1]!.date.split('-').reverse().join('/')}).</p>}
    </Card>
  );
}

export function NatureVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const o = p.quotidien?.nature;
  if (!o) return null;
  return (
    <Card title={`Sponsoring en nature · ${o.nom}`}>
      <p>Plutôt que de l’argent, {o.nom} propose {o.quoi === 'biere' ? 'de la bière pour la buvette' : o.quoi === 'equipement' ? 'du matériel pour les équipes' : 'des travaux dans les installations'} pour environ {euros(o.valeur)}, en échange d’une publicité.</p>
      <div className="v2-actions">
        <button className="v2-primary" onClick={() => onChange(repondreNature(p, true).texte)}>Accepter</button>
        <button className="v2-ghost" onClick={() => onChange(repondreNature(p, false).texte)}>Refuser</button>
      </div>
    </Card>
  );
}
