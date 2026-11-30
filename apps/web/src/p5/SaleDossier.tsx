/**
 * Phase 5 · Dossier de vente (lieu Mercato) : l'offre décomposée, le joueur vu par le club, l'effectif après la vente,
 * quatre voix (DS, entraîneur, DAF, joueur), l'entretien avec le joueur (1 créneau) et l'arbitrage du président.
 * Tout vient de saleDossier.ts (moteur).
 */
import { agentViews, decideSale, formatEuros, meetSalePlayer, saleDossierOf, slotsLeft, type Career, type SaleChoice, type SaleVoice } from '@president-fc/engine';
import { Badge } from '../ui.tsx';
import { shortDate } from '../format.ts';
import { Avatar } from './Avatar.tsx';

const STANCE: Record<SaleVoice['stance'], string> = { accept: 'Pour la vente', counter: 'Demander plus', refuse: 'Contre la vente' };
const WISH: Record<SaleVoice['stance'], string> = { accept: 'Veut partir', counter: 'Hésite', refuse: 'Veut rester' };
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const monthYear = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const ROLE: Record<string, string> = { titulaire: 'Titulaire', rotation: 'Rotation', remplaçant: 'Remplaçant', absent: 'Indisponible' };

export function SaleDossierSheet({ career, proposalId, onClose, run }: { career: Career; proposalId: string; onClose: () => void; run: (fn: (c: Career) => string) => void }) {
  const prop = career.proposals.find((p) => p.id === proposalId);
  const d = prop && prop.status === 'pending' ? saleDossierOf(career, prop) : null;
  if (!prop || !d) {
    return (
      <div className="sheet-backdrop" onClick={onClose}>
        <div className="sheet rd-sheet" role="dialog" aria-label="Dossier de vente" data-testid="sale-dossier" onClick={(e) => e.stopPropagation()}>
          <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
          <p className="md-kicker">Dossier de vente</p>
          <p className="rd-closed">Dossier clos{prop?.decision ? ` : ${prop.decision}` : ''}.</p>
        </div>
      </div>
    );
  }
  const colors = career.world.clubs[career.clubId]!.colors;
  const views = agentViews(career);
  const trust = (a: SaleVoice['agent']) => (a === 'player' ? d.player.morale : views.find((v) => v.id === a)?.trust);
  const buyerClub = d.prop.data.buyerClubId ? career.world.clubs[String(d.prop.data.buyerClubId)] : undefined;
  const slots = slotsLeft(career);
  const go = (choice: SaleChoice) => run((c) => decideSale(c, c.proposals.find((p) => p.id === proposalId)!, choice));
  const meet = () => run((c) => meetSalePlayer(c, c.proposals.find((p) => p.id === proposalId)!) ?? `Entretien avec ${d.name} : il vous a dit ce qu’il voulait.`);
  const split = new Set(d.voices.map((v) => v.stance)).size > 1;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet rd-sheet" role="dialog" aria-label="Dossier de vente" data-testid="sale-dossier" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <p className="md-kicker">Dossier de vente · reçu le {shortDate(prop.createdOn)} · {d.window}</p>
        <div className="sd-head">
          <div className="sd-who">
            <Avatar kind="player" colors={colors} size={52} mood={d.player.morale} label={d.name} />
            <div><b>{d.name}</b><small>{d.position} · {d.age} ans · {ROLE[d.role]}{d.possible > 0 ? ` (${d.minutes}′ sur ${d.possible}′)` : ''}</small></div>
          </div>
          <span className="sd-arrow" aria-hidden="true">→</span>
          <div className="sd-who buyer">
            {buyerClub ? <Badge club={buyerClub} size={40} /> : <span className="rd-free">{d.buyer.slice(0, 3)}</span>}
            <div><b>{d.buyer}</b><small>{d.buyerBigger ? 'Un cran au-dessus' : 'Club du même rang ou plus modeste'}</small></div>
          </div>
        </div>

        <div className="sd-offer">
          <div className="sd-fee"><small>Offre</small><strong>{formatEuros(d.fee)}</strong><span className={d.pct >= 115 ? 'good' : d.pct >= 95 ? '' : 'bad'}>{d.pct} % de sa valeur estimée</span></div>
          <dl className="rd-facts">
            <div><dt>Valeur estimée</dt><dd>{formatEuros(d.value)}</dd></div>
            <div><dt>Niveau</dt><dd>{Math.round(d.level * 5)}</dd></div>
            <div><dt>À la signature</dt><dd>{formatEuros(d.paidNow)}</dd></div>
            <div><dt>Dans un an</dt><dd>{formatEuros(d.paidLater)}</dd></div>
            {d.sellOnDue > 0 && <div><dt>Dû à l’ancien club</dt><dd className="bad">−{formatEuros(d.sellOnDue)}</dd></div>}
            <div><dt>Au budget transferts</dt><dd>+{formatEuros(d.reinvested)}</dd></div>
            <div><dt>Salaire économisé</dt><dd>{formatEuros(d.wageSaved)} <small>d’ici juin</small></dd></div>
            <div><dt>Contrat</dt><dd>{d.contractEnd ? `${monthYear(d.contractEnd)} (${d.monthsLeft} mois)` : '–'}</dd></div>
          </dl>
        </div>

        <div className="sd-after">
          <h3>Après la vente</h3>
          <p>
            {d.replacement ? <>Au poste : <b>{d.replacement.name}</b> (niveau {Math.round(d.replacement.level * 5)}){d.samePosLeft > 1 ? ` et ${d.samePosLeft - 1} autre${d.samePosLeft > 2 ? 's' : ''}` : ', seul'}.</> : <b>Plus personne à ce poste.</b>}{' '}
            Effectif : {d.squadAfter} joueurs.
          </p>
        </div>

        <div className="rd-voices sd-voices">
          {d.voices.map((v) => {
            const t = trust(v.agent);
            return (
              <div key={v.agent} className={`rd-voice sd-voice ${v.stance}`}>
                <Avatar kind={v.agent === 'player' ? 'player' : 'staff'} colors={colors} label={v.name} size={44} {...(t !== undefined ? { mood: t } : {})} />
                <div>
                  <small>{v.role} · {v.name}</small>
                  <p>« {v.text} »</p>
                  <span className={`sd-stance ${v.stance}`}>{v.agent === 'player' ? (v.known ? WISH[v.stance] : `Rumeur : ${WISH[v.stance].toLowerCase()}`) : STANCE[v.stance]}</span>
                </div>
              </div>
            );
          })}
          {split && <p className="rd-split">Les avis divergent. Celui que vous ne suivez pas s’en souviendra.</p>}
        </div>

        <div className="rd-acts sd-acts">
          {!d.wishKnown && <button onClick={meet} disabled={slots <= 0} data-testid="sd-meet">Recevoir le joueur <small>1 créneau · son envie devient certaine</small></button>}
          <button className={d.dsPick === 'accept' ? 'primary' : ''} onClick={() => go('accept')} data-testid="sd-accept">Accepter <small>{formatEuros(d.fee)}</small></button>
          <button className={d.dsPick === 'counter' ? 'primary' : ''} onClick={() => go('counter')}>Demander {formatEuros(d.counter)} <small>{Math.round(d.counterChance * 100)} % de chances qu’il suive</small></button>
          <button className={d.dsPick === 'refuse' ? 'primary' : ''} onClick={() => go('refuse')} data-testid="sd-refuse">Refuser <small>le joueur reste</small></button>
        </div>
        <div className="rd-bottom">
          <button onClick={() => go('delegate')}>Confier au DS <small>il suit son avis : {STANCE[d.dsPick].toLowerCase()}</small></button>
        </div>
      </div>
    </div>
  );
}
