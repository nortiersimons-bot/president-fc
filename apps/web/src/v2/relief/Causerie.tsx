/** Au vestiaire avant le match : on s'arrête devant deux ou trois joueurs, on choisit son ton, et chacun réagit selon son caractère. */
import { useState } from 'react';
import { assurerTerrain, CAUSERIES, choisirCauserie, direUnMot, effetsCauserie, joueurAuVestiaire, motsEnReserve, motsMax, TONS_MOT, type Causerie, type Partie, type TonMot } from '@president-fc/engine';
import { animationsReduites } from '../reglages.ts';
import { POSTES } from '../ui.tsx';
import { Visage } from '../Visage.tsx';
import { CLE_VESTIAIRE, COULEUR_MORAL, joueursAssis } from './Ecrans.tsx';
import type { MondeVestiaire } from './lieux.ts';
import { Scene } from './Relief.tsx';

const signe = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '=');

export function CauserieEcran({ p, onChange, onJouer, onClose }: { p: Partie; onChange: () => void; onJouer: () => void; onClose: () => void }) {
  // Les places ne bougent pas pendant qu'on parle : le moral, lui, change sous les yeux.
  const [l] = useState(() => joueursAssis(p)), [cle] = useState(() => CLE_VESTIAIRE(p, l)), [sel, setSel] = useState(-1), [, redessiner] = useState(0);
  const total = p.mode === 'total', reste = motsEnReserve(p), choisi = l[sel], v = choisi ? joueurAuVestiaire(p, choisi.id) : null, inst = p.stade?.installations.vestiaires ?? { niveau: 0, etat: 60 }, c = p.pyramid.clubs[p.clubId]!.colors;
  const effets = total ? effetsCauserie(p) : null, dispo = l.filter((x) => !x.blesse);
  const parler = (t: TonMot) => { if (choisi && direUnMot(p, choisi.id, t).ok) { onChange(); redessiner((n) => n + 1); } };
  const suivant = () => setSel(-1);
  const partir = (x: Causerie | null) => { if (total) choisirCauserie(p, x); onJouer(); };
  const fiche = choisi && v && (
    <div className="mots-fiche" role="group" aria-label={`${choisi.j.firstName} ${choisi.nom}`}>
      <div className="tete"><Visage p={p} id={choisi.id} nom={`${choisi.j.firstName} ${choisi.nom}`} genre="player" moral={choisi.j.morale} taille={64} /><div><h3>{choisi.j.firstName} {choisi.nom}</h3><p>{POSTES[choisi.j.position]} · moral {Math.round(choisi.j.morale)}{v.caractere ? ` · ${v.caractere.toLowerCase()}` : ''}</p></div><button className="x" aria-label="Revenir au groupe" onClick={suivant}>✕</button></div>
      <p className="dit" aria-live="polite">{v.mot ? v.mot.texte : choisi.blesse ? 'Il est blessé : il est venu encourager les autres.' : v.indice}{v.mot && <b className={v.mot.effet > 0 ? 'bon' : v.mot.effet < 0 ? 'mauvais' : ''}>Moral {signe(v.mot.effet)}</b>}</p>
      {v.mot ? <div className="boutons"><button className="go" onClick={suivant}>{reste > 0 ? 'Un autre joueur' : 'Revenir au groupe'}</button></div>
        : !choisi.blesse && reste > 0 && <div className="boutons">{(Object.keys(TONS_MOT) as TonMot[]).map((t) => <button key={t} onClick={() => parler(t)}>{TONS_MOT[t]}</button>)}</div>}
      {!v.mot && reste <= 0 && <p className="fin">L’entraîneur regarde sa montre : il est temps de les laisser.</p>}
    </div>
  );
  return (
    <div className="relief-balade mots" role="dialog" aria-modal="true" aria-label="Causerie d’avant-match" onKeyDown={(e) => { if (e.key === 'Escape') { if (sel >= 0) suivant(); else onClose(); } }}>
      <Scene<MondeVestiaire>
        famille="vestiaire" cle={cle} creer={(u) => u.creerVestiaire(l, [...c] as [string, string], inst.niveau, inst.etat)}
        regler={(m) => { m.choisir(sel); m.lier([]); }} vue={(m) => (sel >= 0 ? m.vueDe(sel) : m.vues.equipe!)} cleVue={String(sel)} label="Le vestiaire avant le match" className="relief-plein"
        repli={<ul className="mots-liste">{dispo.map((x) => <li key={x.id}><button aria-pressed={choisi?.id === x.id} onClick={() => setSel(l.indexOf(x))}><Visage p={p} id={x.id} nom={`${x.j.firstName} ${x.nom}`} genre="player" moral={x.j.morale} taille={38} /><span>{x.j.firstName} {x.nom}</span></button></li>)}</ul>}
        marge={() => (innerWidth < 900 ? [0, sel >= 0 ? 300 : 200] : sel >= 0 ? [-360, 0] : [0, 60])}
        reperes={l.map((x, i) => {
          const fait = joueurAuVestiaire(p, x.id).mot, moral = Math.round(x.j.morale);
          return { id: x.id, ton: 'moral' as const, on: sel === i, at: (m: MondeVestiaire) => (sel >= 0 && sel !== i ? null : m.at[i] ?? null), label: `${x.j.firstName} ${x.nom}, moral ${moral}`, contenu: <span style={{ '--c': COULEUR_MORAL(moral) } as React.CSSProperties}>{x.blesse ? '✚' : fait ? signe(fait.effet) : moral}</span>, onClick: () => setSel(sel === i ? -1 : i) };
        })}
      />
      <div className="mots-haut"><div><strong>Un mot avant le match</strong><span className="jetons" role="img" aria-label={`${reste} sur ${motsMax(p)}`}>{Array.from({ length: motsMax(p) }, (_, i) => <i key={i} className={i < reste ? 'on' : ''} />)}</span></div><button onClick={onClose}>Fermer</button></div>
      <div className={`mots-bas ${animationsReduites() ? '' : 'anime'}`} key={sel}>
        {fiche || (
          <>
            <p>{reste > 0 ? 'Touchez un joueur pour lui parler.' : 'Ils sont prêts.'}{total ? ' Puis, à tout le groupe :' : ''}</p>
            {total && effets ? (
              <div className="groupe">
                {(Object.keys(CAUSERIES) as Causerie[]).map((x) => { const e = effets[x]; return <button key={x} onClick={() => partir(x)}><strong>{CAUSERIES[x].nom}</strong><small>{e.min === e.max ? `Moral ${signe(e.max)}` : `Moral ${signe(e.max)} ou ${signe(e.min)}`}{assurerTerrain(p).derniereCauserie === x ? ', déjà dit' : ''}</small></button>; })}
                <button onClick={() => partir(null)}><strong>Rien</strong><small>L’entraîneur parle</small></button>
              </div>
            ) : <button className="v2-primary" onClick={() => partir(null)}>Au match</button>}
          </>
        )}
      </div>
    </div>
  );
}
