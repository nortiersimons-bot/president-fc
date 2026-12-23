/** Les tirs au but un par un, et le supporter qui tente sa chance du rond central à la mi-temps. */
import { vibrer } from '../vibration.ts';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { estPrenomFeminin, enPro, preparerTirMilieu, assurerVie, tirerMilieu, type MatchJoue, type Partie, type ResultatMilieu, type TireurMilieu } from '@president-fc/engine';
import { autrui } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { clameur, occasion, sifflet } from '../son.ts';
import { contrast } from '../ui.tsx';
import { Visage } from '../Visage.tsx';
import { reliefPossible, Scene } from './Relief.tsx';
import type { EtatTirs, MondeTirs, TirRelief } from './tirs.ts';

type Tenues = { home: [string, string]; away: [string, string] };
const grain = (t: string) => { let n = 7; for (const c of t) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; };
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [0, 0]);
/** Le tir se joue dans la scène ; sans relief ou sans animations, on attend juste un instant. */
function useTir(x: TirRelief | null, fini: () => void) {
  const suite = useRef(fini); suite.current = fini;
  const seul = !reliefPossible() || animationsReduites();
  useEffect(() => { if (!x || !seul || x.attend) return; const t = setTimeout(() => suite.current(), 900); return () => clearTimeout(t); }, [x?.cle, x?.attend]);
  return (m: MondeTirs) => { if (x) m.tirer(seul ? { ...x, direct: true } : { ...x, fini: () => suite.current() }); };
}
const decor = (p: Partie, mode: EtatTirs['mode'], m: MatchJoue): EtatTirs => { const h = p.pyramid.clubs[m.homeId]!, pro = enPro(p); return { mode, couleurs: [...h.colors] as [string, string], club: h.short, public: pro ? .85 : Math.min(1, .3 + assurerVie(p).derniereAffluence / 400), pro }; };

export function TirsAuBut({ p, m, kit, onFin }: { p: Partie; m: MatchJoue; kit: Tenues; onFin: () => void }) {
  const t = m.result.penalties!, kicks = t.kicks!, nous = m.homeId === p.clubId ? 'home' : 'away', [serie] = useState(() => `s${Date.now()}`);
  const [i, setI] = useState(-1), [su, setSu] = useState(0), bouton = useRef<HTMLButtonElement>(null), fini = su >= kicks.length, k = kicks[i], connu = k && su > i, etat = decor(p, 'point', m);
  const nom = (id: string) => { const j = p.players[id]; return j ? `${j.firstName} ${j.lastName}` : 'Le tireur'; }, court = (s: 'home' | 'away') => p.pyramid.clubs[s === 'home' ? m.homeId : m.awayId]!.short;
  const but = (s: 'home' | 'away') => kicks.slice(0, su).filter((x) => x.side === s && x.scored).length;
  const habit = (s: 'home' | 'away') => ({ type: 'joueur' as const, haut: kit[s][0], bas: kit[s][1] });
  const gardien = (s: 'home' | 'away') => { const l = m.result.players.find((x) => x.side === s && x.position === 'GK' && x.minutes > 0) ?? null, id = l?.playerId ?? `${s}-gardien`, haut = s === 'home' ? '#3fa968' : '#e6b62e'; return { ...autrui(p, id, '', 'player', { type: 'joueur', haut, bas: '#22272b' }), couleurs: [haut, '#22272b'] as [string, string] }; };
  const g = k ? grain(`${k.playerId}${i}${m.date}`) : 0;
  const tir: TirRelief | null = k ? { cle: `${serie}-${i}`, tireur: autrui(p, k.playerId, '', 'player', habit(k.side)), couleurs: kit[k.side], gardien: gardien(k.side === 'home' ? 'away' : 'home'), issue: k.scored ? 'but' : g % 5 < 3 ? 'arret' : 'dehors', cote: g % 2 ? 1 : -1, joie: k.scored === (k.side === nous) } : null;
  const regler = useTir(tir, () => { if (!k) return; setSu(i + 1); vibrer(k.scored ? (k.side === nous ? 'but' : 'contre') : 'poteau'); if (k.scored) clameur(k.side === nous); else if (k.side === nous) occasion(); else clameur(true); });
  // On souffle un instant, puis le suivant s'avance.
  useEffect(() => {
    if (fini) return;
    const x = setTimeout(() => { if (i < 0 || su > i) { sifflet(1); setI((n) => n + 1); } }, i < 0 ? 1100 : 1700);
    return () => clearTimeout(x);
  }, [i, su]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [fini]);
  const gagne = t[nous] > t[nous === 'home' ? 'away' : 'home'];
  const rang = (s: 'home' | 'away') => {
    const l = kicks.flatMap((x, n) => (x.side === s ? [{ ...x, n }] : [])), nb = Math.max(5, l.filter((x) => x.n < Math.max(su, i + 1)).length), vus = l.slice(0, nb).slice(-6);
    return (
      <div className="tab-rang"><span style={{ '--c': kit[s][0], '--t': contrast(kit[s][0]) } as CSSProperties}>{court(s)}</span>
        <ol aria-label={`${court(s)} : ${but(s)} sur ${l.filter((x) => x.n < su).length}`}>{Array.from({ length: Math.min(6, nb) }, (_, q) => { const x = vus[q], vu = x && x.n < su; return <li key={q} className={vu ? (x.scored ? 'oui' : 'non') : x && x.n === i ? 'la' : ''} aria-hidden="true">{vu ? (x.scored ? '✓' : '✕') : ''}</li>; })}</ol><b>{but(s)}</b></div>
    );
  };
  const corps = (
    <>
      <div className="mots-haut"><div className="tab-score">{rang('home')}{rang('away')}</div>{!fini && <button onClick={() => { setI(kicks.length - 1); setSu(kicks.length); }}>Passer</button>}</div>
      <div className="mots-bas">
        {fini ? (
          <div className="mt-bilan" aria-live="polite"><h3>{gagne ? `${court(nous)} passe aux tirs au but !` : 'Perdu aux tirs au but'}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Voir la feuille de match</button></div>
        ) : (
          <div className="mots-fiche" aria-live="polite">
            <div className="tete">{k && <Visage p={p} id={k.playerId} nom={nom(k.playerId)} genre="player" taille={56} tenue={kit[k.side]} />}<div><h3>{k ? nom(k.playerId) : 'Place aux tirs au but'}</h3><p className={connu ? (k.scored ? 'tab-oui' : 'tab-non') : ''}>{!k ? 'Tout le monde retient son souffle.' : connu ? (k.scored ? 'Au fond !' : tir!.issue === 'arret' ? 'Arrêté !' : 'Au-dessus !') : `${court(k.side)} · ${kicks.slice(0, i + 1).filter((x) => x.side === k.side).length}e tireur`.replace(' 1e', ' 1er')}</p></div></div>
          </div>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots tirs" role="dialog" aria-modal="true" aria-label="Les tirs au but">
      <Scene<MondeTirs> famille="tirs" cle={`point-${JSON.stringify(etat)}`} creer={(u) => u.creerTirs(etat)} regler={regler} vue={(w) => w.vues[connu ? 'but' : 'salle']!} cleVue={connu ? 'but' : 'salle'} label="Le but, le gardien et le tireur" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={marge(110)}>{corps}</Scene>
    </div>
  );
}

export function TirMilieuEcran({ p, m, onFin }: { p: Partie; m: MatchJoue; onFin: (r: ResultatMilieu | null) => void }) {
  const [x] = useState(() => preparerTirMilieu(p, m)), [serie] = useState(() => `m${Date.now()}`), [qui, setQui] = useState<TireurMilieu | null>(null), [r, setR] = useState<ResultatMilieu | null>(null), [vu, setVu] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null), aiguille = useRef<HTMLElement>(null), place = useRef(.5), etat = decor(p, 'milieu', m), club = p.pyramid.clubs[p.clubId]!, visage = (t: TireurMilieu) => `milieu-${t.id}-${m.date}`;
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [qui, vu]);
  // Le public tape dans ses mains : le signal se donne quand tout le monde est ensemble, au milieu.
  useEffect(() => {
    if (!qui || r) return;
    let raf = 0; const lent = animationsReduites() ? .35 : 1, t0 = performance.now();
    const tour = (t: number) => { place.current = .5 + Math.sin(((t - t0) / 1000) * 2.5 * lent) * .5; if (aiguille.current) aiguille.current.style.left = `${place.current * 100}%`; raf = requestAnimationFrame(tour); };
    raf = requestAnimationFrame(tour); return () => cancelAnimationFrame(raf);
  }, [qui, r]);
  const g = r ? grain(r.id + m.date) : 0, traits = qui ? autrui(p, visage(qui), qui.nom, 'supporter', { type: 'pull', haut: club.colors[0], bas: '#33455e', echarpe: true }, qui.age) : null;
  if (traits && qui?.id === 'enfant') { traits.traits.barbe = 'aucune'; traits.traits.coiffure = estPrenomFeminin(qui.nom) ? 'long' : 'plat'; }
  const tir: TirRelief | null = traits ? { cle: `${serie}-${qui!.id}`, attend: !r, tireur: traits, couleurs: [...club.colors] as [string, string], taille: qui!.id === 'enfant' ? .72 : 1, gardien: null, issue: r?.reussi ? 'but' : 'dehors', cote: g % 2 ? 1 : -1, joie: !!r?.reussi || qui!.id === 'enfant' } : null;
  const regler = useTir(tir, () => { setVu(true); if (r?.reussi) clameur(true); else occasion(); });
  const corps = (
    <>
      <div className="mots-haut"><div><span>Le tir du milieu</span></div>{!r && <button onClick={() => onFin(null)}>Quitter</button>}</div>
      <div className="mots-bas">
        {!qui ? (
          <>
            <p>{x.sponsor} offre {x.lot}. Qui descend de la tribune ?</p>
            <div className="milieu-gens">{x.tireurs.map((t) => <button key={t.id} onClick={() => setQui(t)}><Visage p={p} id={visage(t)} nom={t.nom} age={t.age} genre="supporter" taille={52} /><span><strong>{t.nom}, {t.age} ans</strong><small>{t.qui}</small></span></button>)}</div>
          </>
        ) : (
          <div className="mots-fiche" aria-live="polite">
            <div className="tete"><Visage p={p} id={visage(qui)} nom={qui.nom} age={qui.age} genre="supporter" taille={56} /><div><h3>{qui.nom}</h3><p>{vu ? (r!.reussi ? 'Quel tir !' : 'Raté de peu') : r ? 'C’est parti…' : 'Quarante mètres, un but vide.'}</p></div></div>
            {!r && <div className="milieu-jauge" aria-hidden="true"><i ref={aiguille} /></div>}
            {vu && <p className="dit">{r!.texte}</p>}
            {!r && <button ref={bouton} className="v2-primary" onClick={() => { const y = tirerMilieu(p, m, qui.id, 1 - Math.abs(place.current - .5) * 2); if (y) { sifflet(1); setR(y); } }}>Donner le signal</button>}
            {vu && <button ref={bouton} className="v2-primary" onClick={() => onFin(r)}>Retour au match</button>}
          </div>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots tirs" role="dialog" aria-modal="true" aria-label="Le tir du milieu du terrain">
      <Scene<MondeTirs> famille="tirs" cle={`milieu-${JSON.stringify(etat)}`} creer={(u) => u.creerTirs(etat)} regler={regler} vue={(w) => w.vues[vu ? 'but' : 'salle']!} cleVue={vu ? 'but' : 'salle'} label="Le but vu du rond central" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={marge(qui ? 170 : 260)}>{corps}</Scene>
    </div>
  );
}
