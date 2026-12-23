/** Le centre d'entraînement : choisir le terrain, poser les bâtiments, y passer une matinée. */
import { useEffect, useState } from 'react';
import {
  acheterLieu, BATIMENTS, batimentsDe, batirCentre, centrePossible, entretienCentre, joursBatiment, LIEUX_CENTRE, LISTE_BATIMENTS, matineePossible, matineesOuvertes, MATINEES, passerMatinee, peutPayer, prixBatiment, prixLieu, voisinsCentre,
  type Batiment, type LieuCentre, type Matinee, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { EtatCentreSite, MondeCentreSite } from './centresite.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { Scene } from './Relief.tsx';

export function CentreEcran({ p, onChange, onFin }: Props) {
  const [ouvert] = useState(() => !!p.centre || centrePossible(p)), [lieu, setLieu] = useState<LieuCentre>(p.centre?.lieu ?? 'gare'), [place, setPlace] = useState<number | null>(null), [b, setB] = useState<Batiment | null>(null), [mode, setMode] = useState<'site' | 'matin'>('site'), [m, setM] = useState<Matinee | null>(null), [dit, setDit] = useState(''), [, voir] = useState(0); useEffect(() => { if (!ouvert) onFin(); }, []); if (!ouvert) return null;
  const c = p.centre, places = c?.places ?? [null, null, null, null, null, null], travaux = c?.travaux ?? [], etat: EtatCentreSite = { graine: graineDe(p.clubId), couleurs: couleurs(p), lieu: c?.lieu ?? lieu, places: [...places], travaux: travaux.map(({ b, place }) => ({ b, place })), moi: moiDe(p), nu: !c };
  const libres = c && mode === 'site' ? places.flatMap((x, i) => (!x && !travaux.some((t) => t.place === i) ? [i] : [])) : [], futur = places.map((x, i) => x ?? travaux.find((t) => t.place === i)?.b ?? (i === place ? b : null)), aides: [number, number][] = [];
  for (const v of voisinsCentre(futur)) { const i = futur.findIndex((x, i) => x && v.a.includes(x) && futur.some((y, j) => y && v.b.includes(y) && Math.abs(i % 3 - j % 3) + Math.abs(Math.floor(i / 3) - Math.floor(j / 3)) === 1)), j = futur.findIndex((y, j) => y && v.b.includes(y) && Math.abs(i % 3 - j % 3) + Math.abs(Math.floor(i / 3) - Math.floor(j / 3)) === 1); if (i >= 0 && j >= 0) aides.push([i, j]); }
  const avant = voisinsCentre(places.map((x, i) => x ?? travaux.find((t) => t.place === i)?.b ?? null)), neuf = b && place !== null ? voisinsCentre(futur).find((v) => !avant.includes(v)) : undefined;
  const acheter = () => { const r = acheterLieu(p, lieu); setDit(r.texte); if (r.ok) { voir((n) => n + 1); onChange(); } }, batir = () => { if (!b || place === null) return; const r = batirCentre(p, place, b); setDit(r.texte); if (r.ok) { setPlace(null); setB(null); onChange(); } }, matin = (x: Matinee) => { const r = passerMatinee(p, x); if (r.ok) { setM(x); setDit(r.texte); onChange(); } }, toucher = (i: number | null) => { if (i === null || !c || mode !== 'site') return; setDit(''); setB(null); if (libres.includes(i)) setPlace(i); else { setPlace(null); const x = places[i], t = travaux.find((k) => k.place === i); setDit(x ? `${BATIMENTS[x].nom}. ${BATIMENTS[x].effet}.` : t ? `${BATIMENTS[t.b].nom} : prêt le ${dateCourte(t.fin)}.` : ''); } };
  const l = LIEUX_CENTRE[lieu], corps = (
    <Cadre titre={c ? 'Le centre' : 'Le terrain'} sous={c ? (c.ferme ? 'Fermé, faute d’argent' : `${euros(entretienCentre(p))} par mois`) : euros(prixLieu(p, lieu))} sortie="Sortir" fin="" bouton="Sortir" onFin={onFin}>
      {!c ? <><h3 role="status">{insecable(dit || l.effet)}</h3><div className="entree-choix trois">{(Object.keys(LIEUX_CENTRE) as LieuCentre[]).map((x) => <button key={x} aria-pressed={lieu === x} onClick={() => { setLieu(x); setDit(''); }}><strong>{LIEUX_CENTRE[x].nom}</strong><small>{euros(prixLieu(p, x))}</small></button>)}</div><button className="v2-primary" disabled={!peutPayer(p, prixLieu(p, lieu))} onClick={acheter}>{peutPayer(p, prixLieu(p, lieu)) ? 'Acheter ce terrain' : 'Trop cher pour la caisse'}</button></>
        : mode === 'matin' ? <><h3 role="status">{insecable(m ? dit : 'Les joueurs vous regardent. On travaille quoi, ce matin ?')}</h3>{m ? <button className="v2-primary" onClick={() => { setMode('site'); setM(null); setDit(''); }}>Rendre le sifflet</button> : <><div className="entree-choix trois">{matineesOuvertes(p).map((x) => <button key={x} onClick={() => matin(x)}><strong>{MATINEES[x].nom}</strong><small>{MATINEES[x].effet}</small></button>)}</div><button className="v2-ghost clair" onClick={() => setMode('site')}>Les laisser faire</button></>}</>
          : place !== null ? <><h3 role="status">{insecable(b ? `${BATIMENTS[b].effet}.` : 'Que met-on ici ?')}</h3>{b && <p className="mots-note">{insecable(neuf ? `${neuf.dit}.` : `Prêt en ${joursBatiment(p, b)} jours.`)}</p>}<div className="entree-choix trois">{LISTE_BATIMENTS.map((x) => { const plein = batimentsDe(p, x) >= BATIMENTS[x].max; return <button key={x} aria-pressed={b === x} disabled={plein} onClick={() => setB(x)}><strong>{BATIMENTS[x].nom}</strong><small>{plein ? 'Déjà là' : euros(prixBatiment(p, x))}</small></button>; })}</div><div className="entree-choix deux"><button onClick={() => { setPlace(null); setB(null); }}><strong>Un autre carré</strong></button><button disabled={!b || !peutPayer(p, prixBatiment(p, b))} onClick={batir}><strong>{b && !peutPayer(p, prixBatiment(p, b)) ? 'Trop cher' : 'Creuser'}</strong></button></div></>
            : <><h3 role="status">{insecable(dit || (libres.length ? 'Touchez un carré de boue.' : 'Plus un carré de libre. Un vrai centre.'))}</h3>{libres.length > 0 && <div className="live-places corps" role="group" aria-label="Les carrés libres">{libres.map((i) => <button key={i} onClick={() => toucher(i)}>Carré {i + 1}</button>)}</div>}{matineePossible(p) && <button className="v2-primary" onClick={() => { setMode('matin'); setDit(''); }}>Rester pour l’entraînement</button>}</>}
    </Cadre>
  );
  const vue = !c ? 'lieu' : mode === 'matin' ? 'matin' : 'site';
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le centre d’entraînement">
      <Scene<MondeCentreSite> famille="centresite" cle={JSON.stringify(etat)} creer={(u) => u.creerCentreSite(etat)} regler={(w) => w.regler({ libres, choisi: place, aides, matin: m })} vif viser={(w, r) => toucher(w.viser(r))} vue={(w) => w.vues[vue]!} cleVue={vue} label="Les six carrés du centre d’entraînement" className="relief-plein" marge={marge(place !== null ? 350 : !c ? 290 : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** Dans Club, Stade : le second site. */
export function CentreCarte({ p }: { p: Partie }) {
  const c = p.centre; if (!c && !centrePossible(p)) return null; const l = (c?.places ?? []).filter((x): x is Batiment => !!x);
  return (
    <Card title="Le centre d’entraînement">
      <ul className="v2-ecoles"><li><div><strong>{c ? LIEUX_CENTRE[c.lieu].nom : 'Un terrain à vous'}</strong><small>{insecable(c ? (c.ferme ? 'Fermé ce mois-ci, faute d’argent' : l.length ? l.map((x) => BATIMENTS[x].nom).join(', ') : 'Six carrés de boue') : 'Un second site pour s’entraîner, se soigner et former')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'centre' })}>{c ? 'Y aller' : 'Visiter'}</button></li>
        {c?.travaux.map((t) => <li key={t.place}><div><strong>{BATIMENTS[t.b].nom}</strong><small>{insecable(`Prêt le ${dateCourte(t.fin)}`)}</small></div></li>)}</ul>
    </Card>
  );
}
