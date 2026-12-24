/** Le stade sert à autre chose : la série et sa salle de montage, le concert de juin, le tapis à brosser. */
import { useEffect, useRef, useState } from 'react';
import {
  cachetGroupe, cachetSerie, changerTapis, concertPropose, EPISODES_SERIE, finirConcert, GROUPES, montageDuJour, monterEpisode, organiserConcert, prixPlancher, prixTapis, repondreSerie, serieProposee, soirDeConcert, TAPIS, tapisARefaire,
  type AccesSerie, type Groupe, type Partie, type Rush, type Tapis,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { clameur, huees } from '../son.ts';
import { Card, insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import type { EtatBrosse, MondeBrosse } from './brosse.ts';
import type { EtatConcert, MondeConcert } from './concert.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatMontage, MondeMontage } from './montage.ts';
import { Scene } from './Relief.tsx';

/* ---------- La série ---------- */
/** La phrase dure 2,6 s, un silence, puis ce qu'il ne fallait pas entendre. */
const PHRASE = 2.6, SILENCE = 1.15, SUITE = 1.5;
export function SerieEcran({ p, onChange, onFin }: Props) {
  const [offre] = useState(() => serieProposee(p)), [l] = useState(() => montageDuJour(p)), [i, setI] = useState<number | null>(null), [t, setT] = useState<number | null>(null), [coupe, setCoupe] = useState(false), [fin, setFin] = useState(''), T0 = useRef(0); useEffect(() => { if (!offre && !l?.length) onFin(); }, []);
  const [etat] = useState<EtatMontage>(() => { const c = couleurs(p), j = (p.squads[p.clubId] ?? []).slice(0, 6), joueur = (k: number) => autrui(p, j[k] ?? 'x', p.players[j[k] ?? '']?.firstName ?? 'Tom', 'player', { type: 'joueur', haut: c[0], bas: c[1] }), qui: Record<Rush, () => EtatMontage['moi']> = { colere: () => autrui(p, 'coach', 'Luc', 'staff', { type: 'training', haut: c[0] }, 48), larmes: () => joueur(0), rire: () => joueur(1), lessive: () => autrui(p, 'lingere', 'Josiane', 'supporter', { type: 'pull', haut: '#7a6fb0' }, 63), gamin: () => autrui(p, 'petit', 'Noah', 'player', { type: 'joueur', haut: c[0], bas: c[1] }, 18), doute: () => moiDe(p) }; return { couleurs: c, titre: `ÉPISODE ${(p.plateau?.serie?.episodes.length ?? 0) + 1}`, moi: moiDe(p), monteuse: autrui(p, 'monteuse', 'Inès', 'staff', { type: 'pull', haut: '#d8a23a' }, 34), rushes: (l ?? (['larmes', 'rire', 'lessive'] as Rush[]).map((id) => ({ id }))).map((r) => ({ id: r.id, qui: qui[r.id](), petit: r.id === 'gamin' })) }; });
  const r = i === null || !l ? null : l[i]!, finir = (s: number) => { if (!r || coupe) return; const gaffe = s > PHRASE + SILENCE, k = s < PHRASE ? Math.max(0, s / PHRASE - .35) : 1 - Math.max(0, (s - PHRASE) / SILENCE) * .3; setCoupe(true); setT(null); const q = monterEpisode(p, r.id, k, gaffe); setFin(q.texte); vibrer(gaffe ? 'rate' : k >= .7 ? 'victoire' : 'toc'); onChange(); };
  useEffect(() => { if (t === null || coupe) return; const h = setInterval(() => { const s = (performance.now() - T0.current) / 1000; setT(s); if (s >= PHRASE + SILENCE + SUITE) { clearInterval(h); finir(s); } }, 50); return () => clearInterval(h); }, [t === null, coupe]); if (!offre && !l?.length) return null;
  const lancer = () => { if (animationsReduites()) { finir(PHRASE + .1); return; } T0.current = performance.now(); setT(0); }, accepter = (a: AccesSerie | null) => { setFin(repondreSerie(p, a).texte); vibrer(a ? 'signature' : 'toc'); onChange(); };
  const dit = r && t !== null ? (t < PHRASE + SILENCE ? r.phrase.slice(0, Math.ceil((t / PHRASE) * r.phrase.length)) : `${r.phrase}, ${r.gaffe.slice(0, Math.ceil(((t - PHRASE - SILENCE) / (SUITE * .8)) * r.gaffe.length))}`) : '';
  const corps = (
    <Cadre titre={offre ? 'Une saison à l’écran' : r ? r.titre : 'Au montage'} sous={offre ? 'Cinq épisodes, une équipe de télé' : `Épisode ${(p.plateau?.serie?.episodes.length ?? 0) + (coupe ? 0 : 1)} sur ${EPISODES_SERIE}`} sortie={t === null ? 'Plus tard' : undefined} fin={fin} bouton={offre ? 'Se recoiffer' : 'Rallumer la lumière'} onFin={onFin}>
      {offre ? <><h3>{insecable('« On filme tout, toute la saison. Oubliez-nous. » La perche est déjà dans votre café.')}</h3><div className="entree-choix trois"><button onClick={() => accepter('tout')}><strong>Partout</strong><small>{euros(cachetSerie(p, 'tout'))}, même au vestiaire</small></button><button onClick={() => accepter('couloir')}><strong>Pas au vestiaire</strong><small>{euros(cachetSerie(p, 'couloir'))}, et une porte fermée</small></button><button onClick={() => accepter(null)}><strong>Non merci</strong><small>Le vestiaire souffle</small></button></div></>
        : !r ? <><h3 role="status">{insecable('Trois images, un seul épisode. La monteuse attend. Laquelle ?')}</h3><div className="entree-choix trois">{l!.map((x, k) => <button key={x.id} onClick={() => { setI(k); vibrer('bon'); }}><strong>{x.titre}</strong><small>{insecable(x.effet)}</small></button>)}</div></>
          : t === null ? <><h3 role="status">{insecable('Laissez finir la phrase, puis coupez. Vite. Après, il y a une suite.')}</h3><button className="v2-primary" onClick={lancer}>Lancer l’image</button><button className="v2-ghost clair" onClick={() => setI(null)}>Voir les autres</button></>
            : <><h3 role="status">{insecable(`« ${dit}`)}{t >= PHRASE && t < PHRASE + SILENCE ? '…' : ''}</h3><button className="v2-primary patron-geste" onPointerDown={(e) => { e.preventDefault(); finir((performance.now() - T0.current) / 1000); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finir((performance.now() - T0.current) / 1000); } }}>Coupez !</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={offre ? 'Une série sur le club' : 'Le montage de la série'}>
      <Scene<MondeMontage> famille="montage" cle={JSON.stringify(etat)} creer={(u) => u.creerMontage(etat)} regler={(w) => w.regler({ choisi: offre ? null : i, joue: t !== null, coupe })} vif viser={(w, x) => { const k = w.viser(x); if (k !== null && !offre && t === null && !fin) { setI(k); vibrer('toc'); } }} vue={(w) => w.vues[i === null || offre ? 'salle' : `e${i}`]!} cleVue={i === null || offre ? 'salle' : `e${i}`} label="Trois écrans dans la salle de montage" className="relief-plein" marge={marge(230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le concert ---------- */
const DUREE = 22, LARGE = 26;
export function ConcertEcran({ p, onChange, onFin }: Props) {
  const [offre] = useState(() => concertPropose(p)), [soir] = useState(() => soirDeConcert(p)), [g, setG] = useState<Groupe | null>(null), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [m, setM] = useState({ v: 20, bas: 45, s: DUREE, reveil: 0 }), [fin, setFin] = useState(''), S = useRef({ v: 20, t: 0, bon: 0, trop: 0 }), appui = useRef(false); useEffect(() => { if (!offre && !soir) onFin(); }, []);
  const qui = soir ?? g ?? 'rockeurs', noms = { fanfare: ['Louis', 'Marthe', 'Gaston', 'Zoé', 'Albert'], rockeurs: ['Pat', 'Rudy', 'Jeff'], vedette: ['Lola', 'Rudy', 'Zoé'] }[qui], etat: EtatConcert = { graine: graineDe(p.clubId), couleurs: couleurs(p), groupe: qui, nom: GROUPES[qui].nom, plancher: soir ? !!p.plateau?.concert?.plancher : false, jour: !soir, gens: noms.map((n, i) => autrui(p, `groupe:${n}`, n, 'supporter', {}, qui === 'rockeurs' ? 56 : 26 + i * 7)) }, [fige] = useState(etat);
  const clore = (k: number, trop: number) => { const r = finirConcert(p, k, trop); setPh('fini'); setFin(r.texte); if (k >= .6) clameur(true); else huees(); vibrer(k >= .6 ? 'victoire' : 'rate'); onChange(); };
  useEffect(() => { if (ph !== 'jeu') return; let av = performance.now(); const h = setInterval(() => { const n = performance.now(), dt = Math.min(.25, (n - av) / 1000), q = S.current; av = n; q.t += dt; q.v = Math.max(0, Math.min(100, q.v + (appui.current ? 44 : -34) * dt)); const bas = 42 + Math.sin(q.t * .62) * 17 + Math.sin(q.t * 1.7) * 5, haut = bas + LARGE; if (q.t > 2) { if (q.v >= bas && q.v <= haut) q.bon += dt; if (q.v > haut) q.trop += dt; } setM({ v: q.v, bas, s: Math.max(0, Math.ceil(DUREE - q.t)), reveil: Math.min(1, q.trop / 6) }); if (q.t >= DUREE) { clearInterval(h); clore(q.bon / (DUREE - 2), q.trop / (DUREE - 2)); } }, 60); return () => clearInterval(h); }, [ph]); if (!offre && !soir) return null;
  const e = soir ? fige : etat, etatV = m.v > m.bas + LARGE ? 'haut' : m.v < m.bas ? 'bas' : 'bon', tenir = (on: boolean) => () => { appui.current = on; if (on) vibrer('toc'); }, signer = (x: Groupe | null, pl: boolean) => { const r = organiserConcert(p, x, pl); setFin(r.texte); vibrer(r.ok && x ? 'signature' : 'toc'); onChange(); };
  const corps = (
    <Cadre titre={soir || g ? GROUPES[qui].nom : 'Un concert au stade ?'} sous={ph === 'jeu' ? `Encore ${m.s} s` : soir ? 'Le grand soir' : 'En juin, sur la pelouse'} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton={soir ? 'Éteindre la scène' : 'Prévenir le jardinier'} onFin={onFin}>
      {soir ? ph === 'avant' ? <><h3>{insecable('« Président, vous tenez le son ? » C’est un gros bouton. La foule en veut plus, la rue en veut moins.')}</h3><button className="v2-primary" onClick={() => { if (animationsReduites()) { clore(.8, 0); return; } setPh('jeu'); }}>« Bonsoir le stade ! »</button></>
        : <><h3 role="status" style={{ minHeight: '2.6em' }}>{etatV === 'haut' ? 'Une fenêtre s’allume. Puis deux.' : etatV === 'bas' ? 'On entend quelqu’un manger des chips.' : 'Tout le stade saute. Ne touchez plus à rien. Ou presque.'}</h3><div className="barre-tonte" role="meter" aria-label="Le volume" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(m.v)} data-bas={Math.round(m.bas)} style={{ position: 'relative' }}><i style={{ transition: 'none', width: `${m.v}%`, background: etatV === 'bon' ? '#3f9a4a' : etatV === 'haut' ? '#d2452f' : '#7f95a3' }} /><b style={{ position: 'absolute', top: 0, bottom: 0, left: `${m.bas}%`, width: `${LARGE}%`, border: '2px solid #ffc72c', borderRadius: 6, boxSizing: 'border-box' }} /></div><button className="v2-primary patron-geste" onPointerDown={tenir(true)} onPointerUp={tenir(false)} onPointerLeave={tenir(false)} onPointerCancel={tenir(false)} onKeyDown={(x) => { if (x.key === ' ' || x.key === 'Enter') { x.preventDefault(); appui.current = true; } }} onKeyUp={tenir(false)} onContextMenu={(x) => x.preventDefault()}>Tenir pour monter le son</button></>
        : !g ? <><h3>{insecable('Le stade est vide en juin. Quelqu’un propose de le remplir, avec une scène devant le but.')}</h3><div className="entree-choix trois">{(Object.keys(GROUPES) as Groupe[]).map((k) => <button key={k} onClick={() => { setG(k); vibrer('bon'); }}><strong>{GROUPES[k].nom}</strong><small>{insecable(`${GROUPES[k].note}. ${euros(cachetGroupe(p, k))}`)}</small></button>)}</div><button className="v2-ghost clair" onClick={() => signer(null, false)}>Pas de musique, merci</button></>
          : <><h3>{insecable('Le jardinier est entré sans frapper. Il tient une motte d’herbe contre lui.')}</h3><div className="entree-choix deux"><button onClick={() => signer(g, true)}><strong>Poser un plancher</strong><small>{euros(prixPlancher(p))}, et l’herbe respire</small></button><button onClick={() => signer(g, false)}><strong>Tout le monde sur l’herbe</strong><small>Elle mettra l’été à s’en remettre</small></button></div><button className="v2-ghost clair" onClick={() => setG(null)}>Changer de groupe</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le concert au stade">
      <Scene<MondeConcert> famille="concert" cle={JSON.stringify(e)} creer={(u) => u.creerConcert(e)} regler={(w) => w.regler({ son: ph === 'jeu' ? m.v / 100 : ph === 'fini' ? .5 : .25, reveil: m.reveil, bon: ph === 'jeu' && etatV === 'bon', joue: !!soir && ph !== 'fini' || !!g && !fin })} vif vue={(w) => w.vues[soir ? 'scene' : 'large']!} cleVue={soir ? 'scene' : 'large'} label="Une scène devant le but, la foule sur la pelouse" className="relief-plein" marge={marge(ph === 'jeu' ? 210 : 240)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le tapis ---------- */
const TEMPS = 40;
export function TapisEcran({ p, onChange, onFin }: Props) {
  const [ouvert] = useState(() => tapisARefaire(p)), [t, setT] = useState<Tapis | null>(null), [m, setM] = useState({ k: 0, s: TEMPS }), [fin, setFin] = useState(''), monde = useRef<MondeBrosse | null>(null); useEffect(() => { if (!ouvert) onFin(); }, []); const [etat] = useState<EtatBrosse>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), moi: moiDe(p) }));
  const clore = (x: Tapis, k: number) => { const r = changerTapis(p, x, k); setFin(r.texte); vibrer(r.ok && k >= .8 ? 'victoire' : 'toc'); onChange(); };
  useEffect(() => { if (!t || fin) return; const t0 = performance.now(), h = setInterval(() => { const s = (performance.now() - t0) / 1000, k = Math.min(1, (monde.current?.part() ?? .8) / .94); setM({ k, s: Math.max(0, Math.ceil(TEMPS - s)) }); if (k >= 1 || s >= TEMPS) { clearInterval(h); clore(t, k); } }, 150); return () => clearInterval(h); }, [t]); if (!ouvert) return null;
  const partir = (x: Tapis) => { if (!p.bacASable && (p.vie?.caisse ?? 0) < prixTapis(p, x)) { setFin('La caisse est vide. On garde l’idée pour plus tard.'); vibrer('rate'); return; } if (animationsReduites()) { clore(x, 1); return; } setT(x); vibrer('bon'); };
  const corps = (
    <Cadre titre="Les petits grains noirs" sous={t ? `${Math.round(m.k * 100)} % · ${m.s} s` : 'Le terrain synthétique'} sortie={t ? undefined : 'Plus tard'} fin={fin} bouton="Vider ses chaussures" onFin={onFin}>
      {!t ? <><h3>{insecable('On en trouve dans les chaussures, les voitures et parfois la soupe. En octobre 2031, ils seront interdits. Que met-on à la place ?')}</h3><div className="entree-choix deux">{(Object.keys(TAPIS) as Tapis[]).map((k) => <button key={k} onClick={() => partir(k)}><strong>{TAPIS[k].nom}</strong><small>{insecable(`${TAPIS[k].note}. ${euros(prixTapis(p, k))}`)}</small></button>)}</div></>
        : <><h3 role="status">{insecable(m.k > .75 ? 'Il en reste dans les coins. Il en reste toujours dans les coins.' : 'Glissez le doigt : le tracteur suit, la brosse aussi.')}</h3><div className="barre-tonte" role="meter" aria-label="Le terrain brossé" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(m.k * 100)}><i style={{ width: `${m.k * 100}%` }} /></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Changer les grains du synthétique">
      <Scene<MondeBrosse> famille="brosse" cle={JSON.stringify(etat)} creer={(u) => u.creerBrosse(etat)} regler={(w) => { monde.current = w; w.regler({ actif: !!t && !fin, matiere: t }); }} vif glisser={(w, x, z, d) => w.aller(x, z, d)} vue={(w) => w.vues[t ? 'haut' : 'bord']!} cleVue={t ? 'haut' : 'bord'} label="Le terrain synthétique et le petit tracteur" className="relief-plein" marge={marge(t ? 160 : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Dans Club › Stade ---------- */
export function PlateauCarte({ p }: { p: Partie }) {
  const x = p.plateau, s = x?.serie, c = x?.concert, soir = soirDeConcert(p), lien = (quoi: 'serie' | 'concert' | 'tapis', mot: string) => <button className="v2-ghost" onClick={() => allerA({ quoi })}>{mot}</button>; if (!s && !c && !tapisARefaire(p) && !x?.tapis) return null;
  return (
    <Card title="Autre chose que du foot">
      <ul className="v2-ecoles">
        {s && (s.acces || serieProposee(p)) && <li><div><strong>La série</strong><small>{insecable(!s.acces ? 'Une équipe de télé veut suivre la saison' : s.fin ? `${s.fin.regards.toLocaleString('fr-BE')} personnes l’ont regardée jusqu’au bout` : `${s.episodes.length} épisode${s.episodes.length > 1 ? 's' : ''} sur ${EPISODES_SERIE}, ${s.acces === 'tout' ? 'caméras partout' : 'vestiaire fermé'}`)}</small></div>{(serieProposee(p) || montageDuJour(p)) && lien('serie', s.acces ? 'Monter' : 'Répondre')}</li>}
        {c && (c.groupe || concertPropose(p)) && <li><div><strong>{c.groupe ? GROUPES[c.groupe].nom : 'Un concert'}</strong><small>{insecable(c.bilan ? `${euros(c.bilan.recette)} de recette, ${c.bilan.k >= .6 ? 'et tout le monde a chanté' : 'et beaucoup de chips'}` : c.groupe ? `En juin, ${c.plancher ? 'sur un plancher' : 'à même l’herbe'}` : 'Une scène devant le but, en juin')}</small></div>{(soir || concertPropose(p)) && lien('concert', soir ? 'Y aller' : 'Répondre')}</li>}
        {(tapisARefaire(p) || x?.tapis) && <li><div><strong>Le tapis synthétique</strong><small>{insecable(x?.tapis ? `Garni ${x.tapis.matiere === 'liege' ? 'de liège' : 'de brins serrés'}. Autorisé pour de bon` : 'Les grains noirs seront interdits en octobre 2031')}</small></div>{!x?.tapis && lien('tapis', 'Les changer')}</li>}
      </ul>
    </Card>
  );
}
