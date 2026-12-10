/** Recrutement : prospection, essais, propositions, départs annoncés, joueurs à libérer. */
import { NegoCarte } from './Nego.tsx';
import { useState } from 'react';
import {
  negociation, ouvrirNegoJoueur, ageDe, assurerMercato, assurerVie, chancesAccord, convaincre, fenetreOuverte, indemnite, inviterEssai, liberer, monEffectif,
  LEVEL_LABELS, niveauEstime, playerAbility, prospecter, proposer, ROLES_JOUEUR, tempsDeJeu,
  type Partie, type Position, type Resultat, type RoleJoueur,
} from '@president-fc/engine';
import { Card, POSTES, POSTES_COURTS, Stars } from './ui.tsx';
import { euros } from './ClubVie.tsx';

const RECHERCHE: (Position | '')[] = ['', 'GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];

export function Recrutement({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const m = assurerMercato(p);
  const v = assurerVie(p);
  const [poste, setPoste] = useState<Position | ''>('');
  const [roles, setRoles] = useState<Record<string, RoleJoueur>>({});
  const [aLiberer, setALiberer] = useState('');
  const act = (r: Resultat) => onChange(r.texte);
  const effectif = monEffectif(p);
  const moy = effectif.reduce((a, j) => a + playerAbility(j), 0) / Math.max(1, effectif.length);
  const ouvert = fenetreOuverte(p);
  return (
    <>
      <Card title="Période des transferts">
        <p className={ouvert ? '' : 'v2-muted'}>
          {ouvert
            ? 'Ouverte jusqu’au 31 août : vous pouvez faire venir des joueurs d’autres clubs.'
            : 'Fermée : seuls les joueurs sans club peuvent signer. Les démissions se déclarent en avril, les transferts rouvrent en juin.'}
        </p>
        <p className="v2-muted">Effectif : {effectif.length} joueurs · prime par point du club : {euros(v.defraiement)} (réglable dans Club › Buvette).</p>
        <div className="v2-actions">
          <select className="v2-ghost" value={poste} onChange={(e) => setPoste(e.target.value as Position | '')} aria-label="Poste recherché">
            {RECHERCHE.map((x) => <option key={x} value={x}>{x ? POSTES[x] : 'Tous les postes'}</option>)}
          </select>
          <button className="v2-primary" onClick={() => act(prospecter(p, poste || undefined))}>Faire le tour des terrains</button>
        </div>
      </Card>
      {m.departs.length > 0 && (
        <Card title={`Départs annoncés · ${m.departs.length}`}>
          <ul className="v2-cands">
            {m.departs.map((d) => {
              const j = p.players[d.playerId];
              if (!j) return null;
              return (
                <li key={d.playerId}>
                  <div className="hd"><strong>{j.firstName} {j.lastName}</strong><small>{POSTES[j.position]} · motif : {d.raison}</small></div>
                  <p className="v2-muted">{d.convaincu ? 'Il reste finalement.' : d.tente ? 'Il partira le 1er juillet.' : `Temps de jeu cette saison : ${Math.round(tempsDeJeu(p, d.playerId) * 100)} %.`}</p>
                  {!d.convaincu && !d.tente && <div className="v2-actions"><button className="v2-ghost" onClick={() => act(convaincre(p, d.playerId))}>Le convaincre de rester</button></div>}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <Card title={`Joueurs repérés · ${m.candidats.length}`}>
        {m.candidats.length === 0 && <p className="v2-muted">Personne pour l’instant. Faites le tour des terrains.</p>}
        <ul className="v2-cands">
          {m.candidats.map((c) => {
            const j = p.players[c.playerId];
            if (!j) return null;
            const role = roles[c.playerId] ?? 'titulaire';
            const ind = indemnite(p, c.playerId);
            const chance = chancesAccord(p, c.playerId, role);
            return (
              <li key={c.playerId} className={c.refus ? 'off' : ''}>
                <div className="hd">
                  <span className="pos" title={POSTES[j.position]}>{POSTES_COURTS[j.position]}</span>
                  <strong>{j.firstName} {j.lastName}</strong>
                  <small>{ageDe(j, p.date)} ans</small>
                </div>
                <p className="v2-muted">
                  {c.origine ? `${p.pyramid.clubs[c.origine]!.name} · ${LEVEL_LABELS[c.niveauOrigine]}` : 'Sans club'} · {c.distanceKm} km · attend {euros(c.attente)} par point
                </p>
                <div className="v2-cand-row">
                  <Stars value={3 + (niveauEstime(p, c) - moy) * 0.9} />
                  <small>{c.essai != null ? 'vu à l’essai' : 'estimation'}</small>
                  {ind > 0 && <small>indemnité {euros(ind)}</small>}
                </div>
                {c.convoite && !c.refus && <p className="v2-warn">Aussi suivi par {p.pyramid.clubs[c.convoite]?.name ?? 'un autre club'} : décidez vite.</p>}
                {c.refus ? <p className="v2-muted">A décliné votre proposition.</p> : (
                  <div className="v2-actions">
                    {c.essai == null && <button className="v2-ghost" onClick={() => act(inviterEssai(p, c.playerId))}>Inviter à l’essai</button>}
                    <select className="v2-ghost" value={role} aria-label={`Rôle proposé à ${j.firstName} ${j.lastName}`} onChange={(e) => setRoles({ ...roles, [c.playerId]: e.target.value as RoleJoueur })}>
                      {ROLES_JOUEUR.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                    {!negociation(p, `joueur:${c.playerId}`) && <button className="v2-ghost" onClick={() => act(ouvrirNegoJoueur(p, c.playerId, role))}>Proposer ({chance} %)</button>}
                  </div>
                )}
                {!c.refus && <NegoCarte p={p} cle={`joueur:${c.playerId}`} onChange={onChange} aide="Il discute d’une prime à la signature. Trop bas, il se vexe ; trop d’allers-retours, il s’en va." />}
              </li>
            );
          })}
        </ul>
      </Card>
      <Card title="Libérer un joueur">
        <p className="v2-muted">Impossible en juillet et en août. Le vestiaire n’aime pas voir partir un équipier.</p>
        <div className="v2-actions">
          <select className="v2-ghost" value={aLiberer} onChange={(e) => setALiberer(e.target.value)} aria-label="Joueur à libérer">
            <option value="">Choisir un joueur</option>
            {effectif.map((j) => <option key={j.id} value={j.id}>{j.firstName} {j.lastName} ({POSTES_COURTS[j.position]})</option>)}
          </select>
          <button className="v2-ghost" disabled={!aLiberer} onClick={() => { act(liberer(p, aLiberer)); setALiberer(''); }}>Libérer</button>
        </div>
      </Card>
    </>
  );
}
