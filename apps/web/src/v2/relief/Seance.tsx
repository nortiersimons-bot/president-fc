/** Assister à l'entraînement : on regarde qui court et qui traîne, puis on glisse un mot à quelques joueurs. */
import { useEffect, useRef, useState } from 'react';
import { dejaParle, direSeance, membre, MOTS_SEANCE, motsRestants, portraitOf, SEANCES, seanceDuSoir, type MotSeance, type Partie } from '@president-fc/engine';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { POSTES } from '../ui.tsx';
import { Visage } from '../Visage.tsx';
import type { MondeClub } from './club.ts';
import { empreinte, etatClub } from './etat.ts';
import type { Rig } from './kit.ts';
import { Scene } from './Relief.tsx';

export function SeanceEcran({ p, onChange, onFin }: { p: Partie; onChange: () => void; onFin: () => void }) {
  // Ce qu'on voit en arrivant ne change pas pendant qu'on parle.
  const [s] = useState(() => seanceDuSoir(p)), e = etatClub(p), monde = useRef<MondeClub | null>(null), boite = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<string | null>(null), [reponse, setReponse] = useState<Record<string, string>>({}), selRef = useRef(sel); selRef.current = sel;
  useEffect(() => { boite.current?.focus({ preventScroll: true }); return () => { monde.current?.seance.arreter(); }; }, []);
  useEffect(() => { if (!s) onFin(); }, []);
  if (!s) return null;
  const c = p.pyramid.clubs[p.clubId]!, coach = membre(p, 'entraineur'), sur = s.annulee ? [] : s.presents;
  const nom = (id: string) => p.players[id]!.lastName, prenom = (id: string) => `${p.players[id]!.firstName} ${p.players[id]!.lastName}`;
  const choisi = sur.find((x) => x.id === sel), reste = motsRestants(p);
  const dire = (id: string, mot: MotSeance) => { const r = direSeance(p, id, mot); setReponse({ ...reponse, [id]: r.texte }); onChange(); };
  const regler = (m: MondeClub) => {
    monde.current = m;
    if (!s.annulee && !m.seance.actif) {
      const t = portraitOf(`${p.seed}:${coach?.id ?? 'coach'}`, { kind: 'staff' });
      m.seance.lancer(s.type, s.presents.map((x) => { const q = portraitOf(`${p.seed}:${x.id}`, { kind: 'player' }); return { id: x.id, allure: x.allure, peau: q.skin, cheveux: q.hairColor }; }), [...c.colors] as [string, string], { peau: t.skin, cheveux: t.hairColor });
    }
    m.regler(e); if (!m.match.actif) m.remplir(0);
  };
  const suivre = (m: MondeClub) => (rig: Rig, dt: number) => {
    const a = selRef.current ? m.seance.tete(selRef.current) : null; if (!a || rig.vole) return;
    const k = animationsReduites() ? 1 : Math.min(1, dt * 3);
    rig.t.x += (a[0] - rig.t.x) * k; rig.t.y += (2 - rig.t.y) * k; rig.t.z += (a[2] - rig.t.z) * k; rig.w += ((rig.cam.aspect < 1 ? 15 : 34) - rig.w) * k; rig.el += (.3 - rig.el) * k;
  };
  return (
    <div className="relief-balade" ref={boite} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Assister à l’entraînement" onKeyDown={(k) => { if (k.key === 'Escape') { if (sel) setSel(null); else onFin(); } }}>
      <Scene<MondeClub>
        famille="club" cle={empreinte(e)} creer={(u) => u.creerClub(e)} regler={regler} vif vue={(m) => m.vues.seance!} cleVue={sel ? 'joueur' : 'seance'} suivre={suivre}
        label="Le terrain d’entraînement" className="relief-plein" repli={null} marge={() => (sel ? (innerWidth < 900 ? [0, 300] : [320, 0]) : [0, 60])}
        reperes={sur.map((x) => ({ id: x.id, ton: 'nom' as const, on: sel === x.id, at: (m: MondeClub) => (sel && sel !== x.id ? null : m.seance.tete(x.id)), label: `${prenom(x.id)} : l’observer`, contenu: nom(x.id), onClick: () => setSel(x.id) }))}
      >
        <div className="relief-hud">
          <div><small>{s.annulee ? 'Terrain impraticable' : `${sur.length} présents${s.absents.length ? ` · ${s.absents.length} au travail` : ''}`}</small><strong>{s.annulee ? 'Séance annulée' : SEANCES[s.type].nom}</strong></div>
          {!s.annulee && <div><small>Mots</small><strong>{reste}</strong></div>}
          <button className="sortir" onClick={onFin}>Partir</button>
        </div>
        {s.annulee && <div className="relief-mot" role="status">Le terrain est noyé. L’entraîneur a renvoyé tout le monde à la maison, sauf le kiné, arrivé en retard.</div>}
        {!choisi && !s.annulee && (
          <div className="relief-gens">
            {sur.map((x) => <button key={x.id} onClick={() => setSel(x.id)}><Visage p={p} id={x.id} nom={prenom(x.id)} genre="player" taille={40} /><span><strong>{nom(x.id)}</strong><small>{dejaParle(p, x.id) ? 'Vous lui avez parlé' : POSTES[p.players[x.id]!.position]}</small></span></button>)}
            {s.absents.map((id) => <button key={id} disabled><Visage p={p} id={id} nom={prenom(id)} genre="player" taille={40} /><span><strong>{nom(id)}</strong><small>Retenu au travail</small></span></button>)}
          </div>
        )}
        {choisi && (
          <div className="relief-panneau relief-parole" role="group" aria-label={prenom(choisi.id)}>
            <div className="tete"><Visage p={p} id={choisi.id} nom={prenom(choisi.id)} genre="player" taille={58} /><div><h3>{prenom(choisi.id)}</h3><p>{POSTES[p.players[choisi.id]!.position]}</p></div><button className="x" aria-label="Revenir au groupe" onClick={() => setSel(null)}>✕</button></div>
            <p className={reponse[choisi.id] ? 'dit' : 'regard'} role="status">{reponse[choisi.id] ?? choisi.vu}</p>
            <div className="choix">
              {!dejaParle(p, choisi.id) && reste > 0 ? (Object.keys(MOTS_SEANCE) as MotSeance[]).map((x) => <button key={x} onClick={() => dire(choisi.id, x)}>{MOTS_SEANCE[x]}</button>)
                : <button className="go" onClick={() => setSel(null)}>{reste > 0 ? 'Regarder les autres' : 'Laisser l’entraîneur travailler'}</button>}
              <button onClick={() => { onFin(); allerA({ quoi: 'travail', id: choisi.id }); }}>Le faire travailler en plus</button>
            </div>
          </div>
        )}
      </Scene>
    </div>
  );
}
