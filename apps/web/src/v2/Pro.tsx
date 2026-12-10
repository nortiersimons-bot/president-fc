/** Football professionnel : contrats, salaires, droits TV, offres pour nos joueurs, licence, presse. */
import {
  assurerPro, contratDe, deposerDossier, dossierDepose, droitsTV, estPro, masseSalariale, niveau, prolonger, repondreOffre,
  repondrePresse, TONS, valeurJoueur, type Partie, type Ton,
} from '@president-fc/engine';
import { Card } from './ui.tsx';
import { euros } from './ClubVie.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

export function PresseAccueil({ p, onChange }: Props) {
  const c = p.pro?.conference;
  if (!c || !estPro(p)) return null;
  return (
    <section className="v2-situation" aria-label="Conférence de presse">
      <small>Conférence de presse</small>
      <h2>{c.question}</h2>
      <div className="v2-actions">
        {(Object.keys(TONS) as Ton[]).map((t) => <button key={t} className="v2-ghost" onClick={() => onChange(repondrePresse(p, t).texte)}>{TONS[t]}</button>)}
      </div>
    </section>
  );
}

export function ProVue({ p, onChange }: Props) {
  const pr = assurerPro(p);
  const l = niveau(p);
  const md = p.date.slice(5);
  const periodeDossier = md >= '01-01' && md <= '02-16';
  const effectif = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  const finAnnee = `${p.pyramid.year + 1}-06-30`;
  return (
    <>
      <Card title="Licence professionnelle">
        <p className="v2-muted">
          Dossier à déposer entre le 1er janvier et le 16 février. Au 2 mars, une caisse dans le rouge coûte 3 points. Le 24 avril,
          la licence est refusée si les comptes sont toujours négatifs : le club quitte alors le football professionnel.
        </p>
        <p><strong>{dossierDepose(p) ? 'Dossier de cette saison déposé.' : 'Dossier pas encore déposé.'}</strong>{pr.refusee === p.pyramid.year ? ' Licence refusée pour l’instant.' : ''}</p>
        {!dossierDepose(p) && (
          <button className="v2-ghost" disabled={!periodeDossier} onClick={() => onChange(deposerDossier(p).texte)}>
            {periodeDossier ? `Déposer le dossier (audit ${euros(l === 1 ? 25_000 : 12_000)})` : 'Dépôt du 1er janvier au 16 février'}
          </button>
        )}
      </Card>
      {estPro(p) && (
        <>
          <Card title="Masse salariale et droits TV">
            <ul className="v2-ca">
              <li><strong>Salaires des joueurs : {euros(masseSalariale(p))} par mois</strong></li>
              <li><strong>Droits TV attendus : {euros(droitsTV(p))} sur la saison</strong><small className="v2-muted">Versés chaque mois ; ils montent avec le classement.</small></li>
            </ul>
          </Card>
          {pr.offres.length > 0 && (
            <Card title="Offres pour vos joueurs">
              <ul className="v2-ca">
                {pr.offres.map((o) => {
                  const j = p.players[o.playerId];
                  if (!j) return null;
                  return (
                    <li key={o.id}>
                      <strong>{j.firstName} {j.lastName} : {euros(o.montant)}</strong>
                      <small className="v2-muted">{o.club} · valeur estimée {euros(valeurJoueur(p, j))} · réponse avant le {o.jusqua.split('-').reverse().join('/')}</small>
                      <div className="v2-actions">
                        <button className="v2-ghost" onClick={() => onChange(repondreOffre(p, o.id, true).texte)}>Vendre</button>
                        <button className="v2-ghost" onClick={() => onChange(repondreOffre(p, o.id, false).texte)}>Refuser</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
          <Card title="Contrats">
            <p className="v2-muted">En fin de contrat, le joueur part libre le 30 juin. On ne prolonge qu’un joueur dont le contrat finit dans l’année ; l’agent touche sa commission.</p>
            <ul className="v2-ca v2-contrats">
              {effectif.map((j) => {
                const c = contratDe(p, j.id);
                if (!c) return null;
                const finit = c.fin <= finAnnee;
                return (
                  <li key={j.id}>
                    <strong className={finit ? 'v2-neg' : ''}>{j.firstName} {j.lastName}</strong>
                    <small className="v2-muted">{euros(c.salaire)} par mois · jusqu’en juin {c.fin.slice(0, 4)}</small>
                    {finit && (
                      <div className="v2-actions">
                        {[1, 2, 3].map((a) => <button key={a} className="v2-ghost" onClick={() => onChange(prolonger(p, j.id, a).texte)}>Prolonger {a} an{a > 1 ? 's' : ''}</button>)}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      )}
    </>
  );
}
