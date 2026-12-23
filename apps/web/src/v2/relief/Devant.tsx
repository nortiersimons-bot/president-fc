/** Devant le stade : l'accès pour tous, les vélos et la navette, la tribune des familles, et le retour du vieux fidèle. */
import { useEffect, useRef, useState } from 'react';
import {
  abordsAProposer, abordsPlusTard, aideAcces, choisirFamilles, choisirNavette, coutNavette, coutOuvrage, coutVelos, enPro, etatOuvrage, fideleASaluer, installerVelos, lancerOuvrage, motAbords, nomOuvrage, OUVRAGES, assurerVie, ECHELLE, niveau, placesVelo, prevoirFamilles, saluerFidele,
  vieuxFidele, type Navette, type Ouvrage, type Partie, type Resultat,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { clameur } from '../son.ts';
import { dateCourte } from '../ui.tsx';
import type { Fait, MondeDevant, ReglageDevant } from './devant.ts';
import { graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';

type Onglet = 'acces' | 'route' | 'familles';
const nb = (n: number) => Math.round(n).toLocaleString('fr-BE');
const signe = (n: number) => `${n < 0 ? '−' : '+'} ${euros(Math.abs(n))}`;

export function DevantEcran({ p, onChange, onFin }: { p: Partie; onChange: (t?: string) => void; onFin: () => void }) {
  const [retour] = useState(() => fideleASaluer(p)), [film, setFilm] = useState<'entre' | 'place' | 'salue'>(animationsReduites() ? 'place' : 'entre'), f = vieuxFidele(p);
  const [vu, setVu] = useState<Onglet>('acces'), [o, setO] = useState<Ouvrage>(() => OUVRAGES.find((x) => etatOuvrage(p, x) === 'rien') ?? 'rampe'), [part, setPart] = useState<0 | 0.1 | 0.2>(p.abords?.familles?.part ?? 0), [nav, setNav] = useState<Navette>(p.abords?.navette ?? 'jamais');
  const [mot, setMot] = useState(''), monde = useRef<MondeDevant | null>(null), bouton = useRef<HTMLButtonElement>(null);
  const [etat] = useState(() => ({ graine: graineDe(p.clubId), couleurs: [...p.pyramid.clubs[p.clubId]!.colors] as [string, string], club: p.pyramid.clubs[p.clubId]!.short, pro: enPro(p), lui: autrui(p, `fidele:${p.clubId}`, f.nom, 'supporter', {}, 79) }));
  useEffect(() => { if (!retour || film !== 'entre') return; const t = setTimeout(() => setFilm('place'), 11500); return () => clearTimeout(t); }, [film]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [film]);
  const st = etatOuvrage(p, o), a = p.abords, aide = aideAcces(p), avec = coutOuvrage(p, o, true), sans = coutOuvrage(p, o, false), public_ = assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect, grandi = a?.familles?.part === part ? a.familles.habitues : 0.1;
  const faire = (r: Resultat) => { setMot(r.texte); if (r.ok) onChange(); };
  const aller = (x: Onglet) => { setVu(x); setMot(''); };
  const quitter = () => { if (!retour && abordsAProposer(p)) { abordsPlusTard(p); onChange(); } onFin(); };
  const ouvrage = (x: Ouvrage): Fait => { const e = etatOuvrage(p, x); return e === 'rien' && !retour && vu === 'acces' && o === x ? 'projet' : e; };
  const reglage: ReglageDevant = {
    rampe: ouvrage('rampe'), places: ouvrage('places'), toilettes: ouvrage('toilettes'), velos: a?.velos ? 'fait' : vu === 'route' && !retour ? 'projet' : 'rien', navette: nav !== 'jamais' && !retour ? (nav === a?.navette ? 'fait' : 'projet') : 'rien',
    familles: part === 0.2 ? 2 : part ? 1 : 0, habitues: a?.familles?.part === part ? a.familles.habitues : 0.15, lucien: retour ? (film === 'entre' ? 'entre' : 'place') : a?.revenu ? 'place' : 'dehors',
  };
  const vue = retour ? (film === 'entre' ? 'acces' : 'places') : vu === 'acces' ? (o === 'rampe' ? 'acces' : o) : vu;
  const corps = retour ? (
    <>
      <div className="mots-haut"><div><strong>{film === 'entre' ? `${f.prenom} est de retour` : `La place de ${f.prenom}`}</strong></div>{film === 'salue' && <button onClick={onFin}>Fermer</button>}</div>
      <div className="mots-bas">
        {film === 'entre' ? <><h3>{f.nom} prend la rampe. Il n’était plus venu depuis des mois.</h3><button className="passer" onClick={() => setFilm('place')}>Passer</button></>
          : film === 'place' ? <><h3>« {f.places} ans que je viens ici. On m’avait gardé une place, alors ? »</h3><button ref={bouton} className="v2-primary" onClick={() => { setMot(saluerFidele(p)); clameur(true); setFilm('salue'); onChange(); }}>Lui serrer la main</button></>
            : <><h3 role="status">{mot}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Retour au club</button></>}
      </div>
    </>
  ) : (
    <>
      <div className="mots-haut"><div><strong>Devant le stade</strong></div><button onClick={quitter}>Fermer</button></div>
      <div className="mots-bas entree devant">
        <div className="live-places" role="tablist" aria-label="Devant le stade">{([['acces', 'fauteuil', 'Accès'], ['route', 'velo', 'Venir'], ['familles', 'public', 'Familles']] as const).map(([k, i, n]) => <button key={k} role="tab" aria-selected={vu === k} className={vu === k ? 'on' : ''} onClick={() => aller(k)}><Icone n={i} />{n}</button>)}</div>
        {vu === 'acces' ? (
          <>
            <p role="status">{mot || motAbords(p)}</p>
            <div className="entree-choix trois" role="radiogroup" aria-label="L’accès pour tous">{OUVRAGES.map((x) => { const e = etatOuvrage(p, x); return <button key={x} role="radio" aria-checked={o === x} className={o === x ? 'on' : ''} onClick={() => { setO(x); setMot(''); }}><strong>{nomOuvrage[x]}</strong><small>{e === 'fait' ? 'C’est fait' : e === 'chantier' ? `Le ${dateCourte(a!.acces[x]!.fin)}` : euros(coutOuvrage(p, x, false).total)}</small></button>; })}</div>
            {st === 'rien' ? (
              <div className="devant-payer">
                {aide > 0 ? <button className="v2-primary" onClick={() => faire(lancerOuvrage(p, o, true))}>Avec l’aide publique<small>{euros(avec.nous)} pour nous, fini dans {avec.jours} jours</small></button> : <p className="zone-ciel">Sans l’appui de la commune, pas d’aide publique.</p>}
                <button className={aide ? 'clair' : 'v2-primary'} onClick={() => faire(lancerOuvrage(p, o, false))}>Tout payer nous-mêmes<small>{euros(sans.nous)}, fini dans {sans.jours} jours</small></button>
              </div>
            ) : <p className="zone-ciel">{st === 'fait' ? 'C’est ouvert à tous.' : a!.acces[o]!.aide ? `Aide publique : ${euros(a!.acces[o]!.aide)}` : 'Les ouvriers sont là.'}</p>}
          </>
        ) : vu === 'route' ? (
          <>
            {a?.velos ? <p className="zone-ciel" role="status">{mot || `${nb(placesVelo(p))} places pour les vélos, toujours prises.`}</p> : <button className="v2-primary" onClick={() => faire(installerVelos(p))}>Poser {nb(placesVelo(p))} places pour vélos, {euros(coutVelos(p))}</button>}
            <div className="entree-choix trois" role="radiogroup" aria-label="La navette">{([['jamais', 'Pas de navette', 'On vient en voiture'], ['derbys', 'Les derbys', 'Quand ça bouchonne'], ['toujours', 'Chaque match', 'Depuis la gare']] as const).map(([v, n, t]) => <button key={v} role="radio" aria-checked={nav === v} className={nav === v ? 'on' : ''} onClick={() => { setNav(v); setMot(''); }}><strong>{n}</strong><small>{t}</small></button>)}</div>
            <div className="zone-bilan" aria-live="polite">{nav === 'jamais' ? <span>Le parking déborde les jours de derby.</span> : <><span><b>− {euros(coutNavette(p, public_))}</b> par match</span><span>Qui ne conduit pas reste boire un verre.</span></>}</div>
            {nav !== (a?.navette ?? 'jamais') && <button className="v2-primary" onClick={() => faire(choisirNavette(p, nav))}>{nav === 'jamais' ? 'Arrêter la navette' : 'Lancer la navette'}</button>}
            {mot && !a?.velos && <p role="status" className="panne-mot">{mot}</p>}
          </>
        ) : (
          <>
            <p role="status">{mot || (a?.familles ? (grandi >= 1 ? 'Les mêmes familles reviennent à chaque match.' : 'De match en match, les familles prennent leurs habitudes.') : 'Demi-tarif, des jus au lieu de la bière. Les parents hésiteront moins.')}</p>
            <div className="entree-choix trois" role="radiogroup" aria-label="La tribune des familles">{([[0, 'Aucune', 'Tout le monde mélangé'], [0.1, 'Un coin', `${nb(public_ * 0.1)} personnes`], [0.2, 'Deux blocs', `${nb(public_ * 0.2)} personnes`]] as const).map(([v, n, t]) => <button key={v} role="radio" aria-checked={part === v} className={part === v ? 'on' : ''} onClick={() => { setPart(v); setMot(''); }}><strong>{n}</strong><small>{t}</small></button>)}</div>
            {part > 0 && (() => { const deb = prevoirFamilles(p, { part: part as 0.1, habitues: grandi }, public_), plein = prevoirFamilles(p, { part: part as 0.1, habitues: 1 }, public_); return <div className="zone-bilan" aria-live="polite"><span><b>{signe(deb.net)}</b> par match {a?.familles ? 'aujourd’hui' : 'au début'}</span>{grandi < 1 && <span><b>{signe(plein.net)}</b> une fois pleine</span>}</div>; })()}
            {part !== (a?.familles?.part ?? 0) && <button className="v2-primary" onClick={() => faire(choisirFamilles(p, part))}>{part ? (a?.familles ? 'Changer la taille' : 'Ouvrir la tribune des familles') : 'Fermer la tribune des familles'}</button>}
          </>
        )}
      </div>
    </>
  );
  return (
    <div className={`relief-balade mots ${retour ? 'foule' : ''}`} role="dialog" aria-modal="true" aria-label={retour ? `Le retour de ${f.nom}` : 'Devant le stade'} onKeyDown={(k) => { if (k.key === 'Escape') quitter(); }}>
      <Scene<MondeDevant> famille="devant" cle={JSON.stringify(etat)} creer={(u) => u.creerDevant(etat)} regler={(m) => { monde.current = m; m.regler(reglage); m.eclairer(vue === 'places' || vue === 'familles' ? 'tribune' : 'rue'); }} vue={(m) => m.vues[vue]!} cleVue={vue}
        label={vue === 'familles' ? 'La tribune des familles' : vue === 'places' ? 'Les places pour fauteuils, au bord du terrain' : vue === 'route' ? 'La rue devant le stade' : 'L’entrée du stade et ses marches'} className="relief-plein" marge={() => (innerWidth < 900 ? [0, retour ? 150 : 300] : [retour ? 0 : -460, retour ? 110 : 0])} repli={corps}>{corps}</Scene>
    </div>
  );
}
