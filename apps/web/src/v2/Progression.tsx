/** Progression du club : ce que chaque montée ouvre, et la licence à réunir pour le palier suivant. */
import { progressionClub, type Partie } from '@president-fc/engine';
import { Card } from './ui.tsx';

export function ProgressionVue({ p }: { p: Partie }) {
  const paliers = progressionClub(p);
  return (
    <Card title="Progression du club">
      <p className="v2-muted">Chaque montée ouvre de nouveaux pôles et de nouvelles obligations. Voici le chemin jusqu’à la Pro League.</p>
      <ol className="v2-paliers">
        {paliers.map((x) => (
          <li key={x.niveau} className={x.actuel ? 'actuel' : x.atteint ? 'atteint' : ''}>
            <strong>{x.nom}{x.actuel ? ' · vous êtes ici' : ''}</strong>
            {x.ouvre.length > 0 && <ul>{x.ouvre.map((o) => <li key={o}>{o}</li>)}</ul>}
            {x.licence.length > 0 && (
              <div className="v2-licence">
                <small>Pour y monter :</small>
                <ul>{x.licence.map((o) => <li key={o}>{o}</li>)}</ul>
              </div>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
