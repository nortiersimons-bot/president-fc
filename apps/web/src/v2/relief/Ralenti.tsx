/** L'arbitre va voir l'écran : l'action est revue au ralenti, le président se fait son idée, puis la décision tombe. */
import { useEffect, useRef, useState } from 'react';
import { motVideo, portraitOf, reclame, verdictVideo, type MatchJoue, type Partie, type Revue } from '@president-fc/engine';
import { traitsDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { clameur, occasion, sifflet } from '../son.ts';
import { graineDe } from './etat.ts';
import type { MondeRalenti } from './ralenti.ts';
import { Icone, Scene } from './Relief.tsx';

const AVIS: Record<Revue['sujet'], [string, string]> = { horsjeu: ['Hors-jeu', 'Pas hors-jeu'], main: ['Il y a main', 'Pas de main'], contact: ['Il y a faute', 'Il joue le ballon'] };

export function RalentiEcran({ p, m, revue: x, kit, nous, onFin }: { p: Partie; m: MatchJoue; revue: Revue; kit: { home: [string, string]; away: [string, string] }; /** L'action est pour nous. */ nous: boolean; onFin: () => void }) {
  const [k, setK] = useState(animationsReduites() ? .5 : 0), [auto, setAuto] = useState(!animationsReduites()), [avis, setAvis] = useState<boolean | null>(null), [vu, setVu] = useState(false), monde = useRef<MondeRalenti | null>(null), bouton = useRef<HTMLButtonElement>(null);
  const eux = x.side === 'home' ? 'away' : 'home', oui = verdictVideo(x), nom = p.players[x.joueur], qui = nom ? `${nom.firstName[0]}. ${nom.lastName}` : '', but = !x.penalty && !reclame(x);
  const [etat] = useState(() => {
    const visage = (id: string) => { return { ...traitsDe(portraitOf(`${p.seed}:${id}`, { kind: 'player' })), lunettes: false }; };
    const court = (c: [string, string]) => [...c] as [string, string];
    return { graine: graineDe(`${m.date}${x.minute}`), sujet: x.sujet, oui, ecart: x.ecart, but, tenues: [court(kit[x.side]), court(kit[eux])] as [[string, string], [string, string]], joueurs: [visage(x.joueur), visage(m.result.lineups[eux].starters[2]?.playerId ?? 'x')] as never };
  });
  // Le ralenti tourne en boucle tant qu'on n'y a pas mis le doigt.
  useEffect(() => { if (!auto) return; let raf = 0, t0 = 0; const pas = (t: number) => { t0 ||= t; const q = ((t - t0) / 4200) % 1.15; setK(Math.min(1, q)); raf = requestAnimationFrame(pas); }; raf = requestAnimationFrame(pas); return () => cancelAnimationFrame(raf); }, [auto]);
  const trancher = (a: boolean | null) => {
    setAuto(false); setK(.5); setAvis(a); setVu(true); sifflet(1);
    setTimeout(() => (x.accorde === nous ? clameur(true) : occasion()), 700);
  };
  useEffect(() => { if (vu) bouton.current?.focus({ preventScroll: true }); }, [vu]);
  const juste = avis !== null && avis === oui, vue = vu ? (x.sujet === 'horsjeu' ? 'ligne' : 'pres') : 'large';
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{vu ? 'La décision' : 'L’arbitre va voir l’écran'}</strong><b>{Math.floor(x.quand)}'</b></div></div>
      <div className="mots-bas ralenti">
        {!vu ? (
          <>
            <h3>{x.sujet === 'horsjeu' ? `${qui} était-il parti trop tôt ?` : x.sujet === 'main' ? (but ? `Le but de ${qui} : a-t-il touché le ballon de la main ?` : 'Une main dans la surface ?') : `${qui} tombe dans la surface. Faute ?`}</h3>
            <label className="ralenti-barre"><Icone n="sifflet" /><input type="range" min={0} max={1000} value={Math.round(k * 1000)} aria-label="Avancer ou reculer le ralenti" onPointerDown={() => setAuto(false)} onChange={(e) => { setAuto(false); setK(Number(e.target.value) / 1000); }} /></label>
            <div className="entree-choix horaire" role="group" aria-label="Votre avis"><button onClick={() => trancher(true)}><strong>{AVIS[x.sujet][0]}</strong></button><button onClick={() => trancher(false)}><strong>{AVIS[x.sujet][1]}</strong></button></div>
            <button className="passer" onClick={() => trancher(null)}>Attendre la décision</button>
          </>
        ) : (
          <><h3 role="status">{motVideo(x)}</h3>{avis !== null && <p>{juste ? 'Vous aviez vu juste.' : 'Vous auriez parié l’inverse.'}</p>}<button ref={bouton} className="v2-primary" onClick={onFin}>Reprendre le match</button></>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La vidéo" onKeyDown={(e) => { if (e.key === 'Escape') { if (vu) onFin(); else trancher(null); } }}>
      <Scene<MondeRalenti> famille="ralenti" cle={JSON.stringify(etat)} creer={(u) => u.creerRalenti(etat)} regler={(w) => { monde.current = w; w.temps(k); w.ligne(vu); }} vue={(w) => w.vues[vue]} cleVue={vue} label="L’action au ralenti" className="relief-plein" marge={() => (innerWidth < 900 ? [0, 210] : [0, 160])} repli={<div className="relief relief-plein">{corps}</div>}>{corps}</Scene>
    </div>
  );
}
