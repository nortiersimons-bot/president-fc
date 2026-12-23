/** Après le coup de sifflet final : aller saluer la tribune, ou non. */
import { useEffect, useRef, useState } from 'react';
import { assurerVie, capacite, enPro, matchDuSoir, monEffectif, portraitOf, saluer, type AccueilTribune, type ChoixSalut, type MatchJoue, type Partie, type Salut } from '@president-fc/engine';
import { moiDe } from '../moi.ts';
import { clameur, huees, occasion } from '../son.ts';
import { graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';
import type { EtatSalut, MondeSalut } from './salut.ts';

const RANG: AccueilTribune[] = ['chants', 'bravos', 'silence', 'sifflets'], TITRE: Record<AccueilTribune, string> = { chants: 'La tribune chante !', bravos: 'Des applaudissements', silence: 'Presque rien', sifflets: 'Des sifflets' };
export function SalutEcran({ p, m, sombre, onFin }: { sombre: boolean; p: Partie; m: MatchJoue; onFin: () => void }) {
  const [c, setC] = useState<ChoixSalut | null>(null), [mains, setMains] = useState(0), [r, setR] = useState<Salut | null>(null), monde = useRef<MondeSalut | null>(null), bouton = useRef<HTMLButtonElement>(null), club = p.pyramid.clubs[p.clubId]!;
  const [etat] = useState<EtatSalut>(() => ({ graine: graineDe(p.clubId), couleurs: [...club.colors] as [string, string], club: club.short, moi: moiDe(p), public: Math.max(.3, Math.min(.95, .25 + assurerVie(p).derniereAffluence / Math.max(60, capacite(p)))), soir: sombre || matchDuSoir(p, m), pro: enPro(p), joueurs: monEffectif(p).slice(0, 11).map((j) => { const t = portraitOf(`${p.seed}:${j.id}`, { kind: 'player' }); return { peau: t.skin, cheveux: t.hairColor }; }) }));
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [c, r]);
  const conclure = (x: ChoixSalut) => { const y = saluer(p, m, x); if (!y) { onFin(); return; } setR(y); if (y.accueil === 'sifflets') huees(); else if (x !== 'rentrer') clameur(y.accueil === 'chants'); };
  const choisir = (x: ChoixSalut) => { setC(x); if (x !== 'ensemble') conclure(x); };
  // Trois fois dans les mains, et la tribune répond.
  const taper = () => { if (r) return; monde.current?.taper(); occasion(); const n = mains + 1; setMains(n); if (n >= 3) setTimeout(() => conclure('ensemble'), 700); };
  const n = !r ? null : c === 'rentrer' ? 4 : RANG.indexOf(r.accueil);
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{r ? TITRE[r.accueil] : 'Devant la tribune'}</strong></div>{!c && <button onClick={onFin}>Retour</button>}</div>
      <div className="mots-bas panne">
        {!c && <><p>C’est fini. Ils sont encore là, debout.</p><div className="mots-fiche"><div className="panne-choix">
          <button ref={bouton} className="go" onClick={() => choisir('ensemble')}><Icone n="chant" /><span>Y aller avec les joueurs<small>Quoi qu’ils crient</small></span></button>
          <button onClick={() => choisir('joueurs')}><Icone n="maillot" /><span>Envoyer les joueurs<small>C’est leur moment</small></span></button>
          <button onClick={() => choisir('rentrer')}><Icone n="pied" /><span>Rentrer au vestiaire<small>Tout le monde a froid</small></span></button>
        </div></div></>}
        {c === 'ensemble' && !r && <><p>{mains ? mains >= 3 ? 'Ils reprennent avec vous…' : 'Encore !' : 'Tapez dans les mains, bras levés.'}</p><button ref={bouton} className="v2-primary salut-mains" disabled={mains >= 3} onClick={taper}><Icone n="chant" />Clap !<span aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i < mains ? 'on' : ''} />)}</span></button></>}
        {r && <><p role="status" className="panne-mot">{r.texte}</p><button ref={bouton} className="v2-primary" onClick={onFin}>Retour au match</button></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots tirs" role="dialog" aria-modal="true" aria-label="Saluer la tribune">
      <Scene<MondeSalut> famille="salut" cle={JSON.stringify(etat)} creer={(u) => u.creerSalut(etat)} regler={(w) => { monde.current = w; w.seuls(c === 'joueurs'); w.jouer(n); }} vue={(w) => w.vues[r ? 'reponse' : 'salle']!} cleVue={r ? 'reponse' : 'salle'} label="Les joueurs devant la tribune" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={() => (innerWidth < 900 ? [0, 220] : [0, 0])}>{corps}</Scene>
    </div>
  );
}
