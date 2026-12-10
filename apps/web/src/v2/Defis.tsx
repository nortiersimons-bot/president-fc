/** Défis : celui de la semaine, et ceux de la carrière. */
import { assurerDefis, DEFIS, SCENARIOS_DEPART, saisonsScenario, type Partie } from '@president-fc/engine';
import { Card, dateCourte } from './ui.tsx';
import { euros } from './ClubVie.tsx';

export function DefiSemaine({ p }: { p: Partie }) {
  const s = assurerDefis(p).semaine;
  if (!s) return null;
  return (
    <section className={`v2-defi ${s.ok === true ? 'ok' : s.ok === false ? 'ko' : ''}`} aria-label="Défi de la semaine">
      <small>Défi de la semaine · jusqu’au {dateCourte(s.fin)}</small>
      <strong>{s.texte}</strong>
      <span>{s.ok === true ? `Réussi : ${euros(s.prime)} offerts par un commerçant.` : s.ok === false ? 'Raté. Un autre défi lundi.' : `Prime : ${euros(s.prime)}.`}</span>
    </section>
  );
}

export function DefisVue({ p }: { p: Partie }) {
  const d = assurerDefis(p);
  const ids = Object.keys(DEFIS);
  const faits = ids.filter((id) => d.reussis[id]).length;
  return (
    <Card title={`Défis · ${faits} sur ${ids.length}`}>
      <ScenarioCarte p={p} />
      <DefiSemaine p={p} />
      <ul className="v2-ca">
        {ids.map((id) => {
          const x = DEFIS[id]!;
          const ok = d.reussis[id];
          return (
            <li key={id} className={ok ? 'v2-fait' : ''}>
              <strong>{ok ? '✓ ' : ''}{x.nom}</strong>
              <small className="v2-muted">{x.texte}{x.point ? ' Récompense : un point de compétence.' : x.reputation ? ` Récompense : +${x.reputation} de réputation.` : ''}{ok ? ` Réussi le ${dateCourte(ok)}.` : ''}</small>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** Scénario en cours : objectif, saisons restantes, issue. */
export function ScenarioCarte({ p }: { p: Partie }) {
  const s = p.scenario;
  if (!s) return null;
  const d = SCENARIOS_DEPART[s.id];
  const n = saisonsScenario(p);
  const reste = Math.max(0, d.saisons - n);
  return (
    <section className={`v2-defi ${s.fin?.ok ? 'ok' : s.fin ? 'ko' : ''}`} aria-label="Scénario">
      <small>Scénario · {d.nom}</small>
      <strong>{d.objectif}</strong>
      <span>{s.fin ? (s.fin.ok ? `Réussi en ${s.fin.annee}.` : `Raté en ${s.fin.annee}. La partie continue librement.`) : `Saison ${n + 1} sur ${d.saisons} · ${reste} fin${reste > 1 ? 's' : ''} de saison pour y arriver.`}</span>
    </section>
  );
}
