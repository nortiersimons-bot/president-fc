/** Défis : celui de la semaine, et ceux de la carrière. */
import { assurerDefis, DEFIS, type Partie } from '@president-fc/engine';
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
