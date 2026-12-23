/** Autour de l'école des jeunes : l'album d'autocollants, l'éveil du samedi, le mercredi des filles et celui des gardiens. */
import { useEffect, useRef, useState } from 'react';
import {
  albumPossible, ATOUTS_FILLES, atoutsRestants, catGardien, COINS_GANTS, echangeAlbum, gaminFille, gaminGardien, habitant, jugerTir, lancerAlbum, lieuxAlbum, manquantesAlbum, MANCHES_EVEIL, mercrediFilles, mercrediGants, offrirAtout, ouvrirPochette, PAPIERS, passerEveil, passerGants, passerJongles, portraitOf, posesGants, prixAlbum, RECORD_ELLE, seanceEveilPossible, TIRS_GANTS, troquer,
  ageGamin, assurerGamins, type AtoutFilles, type LieuAlbum, type PapierAlbum, type Partie, type Vignette,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable } from '../ui.tsx';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { visageGamin } from './Gamins.tsx';
import { graineDe } from './etat.ts';
import type { EtatGants, MondeGants } from './gants.ts';
import type { EtatJongle, MondeJongle } from './jongle.ts';
import { Icone, Scene } from './Relief.tsx';
import type { EtatSoleil, MondeSoleil } from './soleil.ts';
import type { EtatVignettes, MondeVignettes, ReglageVignettes, VignetteVue } from './vignettes.ts';

const petit = (p: Partie, cle: string, fille: boolean) => ({ ...traitsDe(portraitOf(`${p.seed}:${cle}`, { kind: 'supporter', age: 17, ...(fille ? { femme: true } : {}) })), barbe: 'aucune' as const, ...(fille ? { coiffure: (graineDe(cle) % 2 ? 'long' : 'chignon') as 'long' | 'chignon' } : {}) });
/** Un geste au doigt ou à la barre d'espace, dès l'appui. */
const geste = (f: () => void) => ({ onPointerDown: (e: { preventDefault: () => void }) => { e.preventDefault(); f(); }, onKeyDown: (e: { key: string; repeat: boolean; preventDefault: () => void }) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); f(); } } });

/* ---------- L'album d'autocollants ---------- */
function visageVignette(p: Partie, v: Vignette): VignetteVue {
  const court = v.genre === 'joueur' || v.genre === 'ancien' ? v.nom.split(' ').slice(1).join(' ') || v.nom : v.genre === 'gamin' ? v.nom.split(' ')[0]! : v.nom, base = { genre: v.genre, nom: court }; if (v.genre === 'blason' || v.genre === 'stade') return base;
  if (v.genre === 'president') return { ...base, traits: moiDe(p).traits }; if (v.genre === 'gamin') { const g = assurerGamins(p).liste.find((x) => x.id === v.id); return { ...base, traits: g ? visageGamin(p, g) : petit(p, v.nom, false) }; }
  return { ...base, traits: v.id ? traitsDe(portraitOf(`${p.seed}:${v.id}`, { kind: 'player' })) : autrui(p, `ancien:${v.nom}`, v.nom.split(' ')[0]!, 'supporter', {}, 68).traits };
}
export function AlbumEcran({ p, onChange, onFin }: Props) {
  const [neuf, setNeuf] = useState(() => albumPossible(p)), [papier, setPapier] = useState<PapierAlbum>('beau'), [ou, setOu] = useState<LieuAlbum>('librairie'), [pas, setPas] = useState<'papier' | 'lieu'>('papier'), [dit, setDit] = useState(''), [etape, setEtape] = useState<ReglageVignettes['etape']>('album'), [tirage, setTirage] = useState<ReglageVignettes['tirage']>(null), [troc, setTroc] = useState<ReturnType<typeof echangeAlbum>>(null), [pris, setPris] = useState<0 | 1 | null>(null), [debout] = useState(() => innerWidth < innerHeight), a = p.ecoles?.album;
  useEffect(() => { if (!a && !neuf) onFin(); }, []); useEffect(() => { if (etape !== 'colle') return; const t = setTimeout(() => { setEtape('album'); setTirage(null); }, animationsReduites() ? 0 : 2300); return () => clearTimeout(t); }, [etape]);
  if (!a && !neuf) return null; const lieux = lieuxAlbum(p), ici = !neuf && a ? a : null, manque = ici ? manquantesAlbum(ici).length : 18, enfant = assurerGamins(p).liste.find((g) => g.prenom === troc?.nom) ?? assurerGamins(p).liste[0];
  const [vues] = useState<{ cle: string; l: VignetteVue[] }>({ cle: '', l: [] }), cleV = ici ? `${ici.annee}` : 'neuf'; if (vues.cle !== cleV) { vues.cle = cleV; vues.l = ici ? ici.vignettes.map((v) => visageVignette(p, v)) : Array.from({ length: 18 }, () => ({ genre: 'blason' as const, nom: '' })); }
  const etat: EtatVignettes = { graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, annee: ici?.annee ?? p.pyramid.year, beau: (ici?.papier ?? papier) === 'beau', debout, vignettes: vues.l, enfant: enfant ? visageGamin(p, enfant) : petit(p, 'album', false), tailleEnfant: enfant ? Math.min(1, .52 + (Math.max(5, ageGamin(p, enfant)) - 5) * .038) : .7 };
  const lancer = () => { const r = lancerAlbum(p, papier, ou); setDit(r.texte); if (r.ok) { setNeuf(false); onChange(); } else setPas('papier'); }, dechirer = () => { if (!ici) return; const avant = [...ici.jeu], l = ouvrirPochette(p); if (!l.length) return; setTirage({ l, neufs: l.map((i) => !avant[i]) }); setEtape('eventail'); setDit(''); onChange(); };
  const choisir = (k: 0 | 1) => { if (pris !== null) return; setPris(k); const t = troquer(p, k); setDit(t.texte); onChange(); setTimeout(() => { setTroc(null); setPris(null); }, animationsReduites() ? 0 : 1300); }, offert = ici && etape === 'album' && !troc ? echangeAlbum(p) : null, nom = (i: number) => (ici ? ici.vignettes[i]!.nom : ''), nNeuf = tirage?.neufs.filter(Boolean).length ?? 0;
  const vue = troc ? 'echange' : etape === 'eventail' || etape === 'pochette' ? 'eventail' : 'album', reg: ReglageVignettes = { jeu: ici ? [...ici.jeu] : Array.from({ length: 18 }, () => 0), tirage, etape, echange: troc ? { offre: troc.offre, veut: troc.veut, pris } : null };
  const corps = (
    <Cadre titre="L’album du club" sous={ici ? (manque ? `${18 - manque} sur 18` : 'Complet') : 'À imprimer'} sortie={troc ? undefined : ici ? 'Ranger' : 'Pas cette saison'} fin="" bouton="" onFin={onFin}>
      {!ici ? (pas === 'papier'
        ? <><h3 role="status">{insecable(dit || 'Dix-huit cases. Toute la cour d’école va vouloir la même.')}</h3><div className="entree-choix">{(Object.keys(PAPIERS) as PapierAlbum[]).map((x) => <button key={x} className={papier === x ? 'on' : ''} aria-pressed={papier === x} onClick={() => setPapier(x)}><strong>{PAPIERS[x].nom}</strong><small>{PAPIERS[x].note}, {euros(prixAlbum(p, x))}</small></button>)}</div><button className="v2-primary" onClick={() => setPas('lieu')}>Choisir ce papier</button></>
        : <><h3>Qui garde les pochettes sous le comptoir ?</h3><div className="entree-choix trois">{(Object.keys(lieux) as LieuAlbum[]).map((x) => <button key={x} className={ou === x ? 'on' : ''} aria-pressed={ou === x} onClick={() => setOu(x)}><strong>{lieux[x].nom}</strong><small>{lieux[x].note}</small></button>)}</div><button className="v2-primary" onClick={lancer}>Lancer l’impression</button></>)
        : troc ? <><h3 role="status">{insecable(pris === null ? `${troc.nom} : ${troc.dit}` : dit)}</h3><p className="mots-note">{insecable(`${troc.fille ? 'Elle' : 'Il'} veut votre double : ${nom(troc.veut)}.`)}</p><div className="entree-choix">{([0, 1] as const).map((k) => <button key={k} disabled={pris !== null} onClick={() => choisir(k)}><strong>{nom(troc.offre[k])}</strong><small>{pris === null ? (ici.jeu[troc.offre[k]] ? 'Vous l’avez déjà' : 'Il vous manque') : ' '}</small></button>)}</div>{pris === null && <button className="v2-ghost clair" onClick={() => setTroc(null)}>Garder mon double</button>}</>
          : etape === 'pochette' ? <><h3>Elle sent l’encre et la colle.</h3><button className="v2-primary patron-geste" onClick={dechirer}>Déchirer</button></>
            : etape === 'eventail' ? <><h3 role="status">{insecable(nNeuf ? `${nNeuf} nouvelle${nNeuf > 1 ? 's' : ''}${nNeuf < 5 ? `, ${5 - nNeuf} double${nNeuf < 4 ? 's' : ''}` : ''} !` : 'Cinq doubles. Même le marchand a mal pour vous.')}</h3><button className="v2-primary" onClick={() => setEtape('colle')}>{nNeuf ? 'Coller bien droit' : 'Garder pour échanger'}</button></>
              : <><h3 role="status">{insecable(dit || (ici.fini ? 'Complet. Vous le montrez à tout le monde, même au facteur.' : manque <= 3 ? `Il manque ${ici.jeu.flatMap((n, i) => (n ? [] : [ici.vignettes[i]!.genre === 'president' ? 'vous' : nom(i)])).join(', ')}. Toujours les mêmes.` : `${ici.ouvertes} pochette${ici.ouvertes > 1 ? 's' : ''} ouverte${ici.ouvertes > 1 ? 's' : ''}, ${manque} cases vides.`))}</h3>
                {ici.recette > 0 && <p className="mots-note">{lieux[ici.ou].nom}, déjà {euros(ici.recette)} pour le club</p>}
                {etape === 'album' && (ici.pochettes > 0 || offert) && <div className="entree-choix">{ici.pochettes > 0 && <button onClick={() => { setDit(''); setEtape('pochette'); }}><strong>Ouvrir une pochette</strong><small>{ici.pochettes} sous le comptoir</small></button>}{offert && <button onClick={() => { setDit(''); setTroc(offert); }}><strong>Échanger avec {offert.nom}</strong><small>{offert.fille ? 'Elle' : 'Il'} attend depuis la récré</small></button>}</div>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’album d’autocollants du club">
      <Scene<MondeVignettes> famille="vignettes" cle={JSON.stringify(etat)} creer={(u) => u.creerVignettes(etat)} regler={(m) => m.regler(reg)} vif vue={(m) => m.vues[vue]!} cleVue={vue} label={ici ? `Album, ${18 - manque} vignettes sur 18` : 'Album vide'} className="relief-plein" marge={marge(troc || !ici ? 270 : 230)} repli={corps}
        reperes={troc && pris === null ? ([0, 1] as const).map((k) => ({ id: `o${k}`, ton: 'or' as const, at: (m: MondeVignettes) => m.offreA[k], label: `Prendre ${nom(troc.offre[k])}`, contenu: <span className="r"><Icone n="billet" /></span>, onClick: () => choisir(k) })) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'éveil du samedi ---------- */
const DUREES = [4.4, 3.5, 2.8];
export function EveilEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => seanceEveilPossible(p)), [ph, setPh] = useState<'attente' | 'court' | 'fige' | 'fini'>('attente'), [tour, setTour] = useState(0), [l, setL] = useState<boolean[]>([]), [dit, setDit] = useState(''), [fin, setFin] = useState(''), t0 = useRef(0); useEffect(() => { if (!ok) onFin(); }, []);
  const duree = DUREES[tour] ?? 3, juger = (bon: boolean, texte: string) => { setL((x) => [...x, bon]); setDit(texte); setPh('fige'); };
  useEffect(() => { if (ph === 'court') { t0.current = performance.now(); const t = setTimeout(() => juger(false, 'Le goûter ! Tous sur le goûter !'), duree * 1500); return () => clearTimeout(t); } if (ph === 'fige') { const t = setTimeout(() => { if (tour + 1 >= MANCHES_EVEIL) { setFin(passerEveil(p, l.filter(Boolean).length).texte); setPh('fini'); onChange(); } else { setTour(tour + 1); setPh('attente'); } }, 2300); return () => clearTimeout(t); } return undefined; }, [ph]);
  if (!ok) return null; const e = p.ecoles!.eveil!, [petits] = [Array.from({ length: Math.min(8, e.enfants) }, (_, i) => petit(p, `eveil:${i}`, i % 2 === 1))], etat: EtatSoleil = { graine: graineDe(p.clubId), couleurs: couleurs(p), petits, moi: moiDe(p) };
  const soleil = () => { if (ph !== 'court') return; const u = (performance.now() - t0.current) / 1000 / duree; if (u < .74) juger(false, 'Trop tôt. Ils repartent en riant.'); else if (u <= 1.08) juger(true, 'Statues ! Une seule respire. Fort.'); else juger(false, 'Trop tard : ils ont vu le goûter.'); }, partir = () => { if (animationsReduites()) { setFin(passerEveil(p, 2).texte); setPh('fini'); onChange(); } else { setDit(''); setPh('court'); } };
  const corps = (
    <Cadre titre="Un, deux, trois…" sous={`${e.enfants} petits, 9 h`} sortie={ph === 'attente' && !l.length ? 'Plus tard' : undefined} fin={fin} bouton="Aller boire un café" onFin={onFin}>
      <h3 role="status">{insecable(ph === 'court' ? 'Quand ils sont dans les cerceaux…' : dit || 'Ils ont trois ans, quatre ans, et aucun lacet.')}</h3>
      <div className="travail-dix" role="img" aria-label={`${l.filter(Boolean).length} bonnes manches`}>{Array.from({ length: MANCHES_EVEIL }, (_, i) => <i key={i} className={i < l.length ? (l[i] ? 'bon' : 'rate') : ''} />)}</div>
      {ph === 'court' ? <button key="s" className="v2-primary patron-geste" autoFocus {...geste(soleil)}>Soleil !</button> : <button key="p" className="v2-primary" disabled={ph !== 'attente'} onClick={partir}>Tourner le dos</button>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’éveil au ballon">
      <Scene<MondeSoleil> famille="soleil" cle={JSON.stringify(etat)} creer={(u) => u.creerSoleil(etat)} regler={(m) => m.regler({ phase: ph, tour, duree, bon: !!l.at(-1) })} vif vue={(m) => m.vues.pre!} cleVue="pre" label="Les petits et leurs cerceaux" className="relief-plein" marge={marge(fin ? 190 : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le mercredi des filles ---------- */
const periodeDe = (n: number) => Math.max(.56, 1.2 * .968 ** n);
export function FillesEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => mercrediFilles(p)), [ph, setPh] = useState<'pret' | 'jongle' | 'rate' | 'choix' | 'fini'>('pret'), [n, setN] = useState(0), [dit, setDit] = useState(''), [fin, setFin] = useState(''), t0 = useRef(0), nb = useRef(0), minuteur = useRef<ReturnType<typeof setTimeout>>(undefined), [f0] = useState(() => ({ atouts: [...(p.ecoles?.filles?.atouts ?? [])], n: p.ecoles?.filles?.joueuses ?? 8 })); useEffect(() => { if (!ok) onFin(); return () => clearTimeout(minuteur.current); }, []);
  if (!ok && !fin) return null; const g = gaminFille(p), prenom = g?.prenom ?? 'Manon', elle = g ? visageGamin(p, g) : petit(p, 'filles:manon', true), atouts = p.ecoles!.filles!.atouts, etat: EtatJongle = { graine: graineDe(p.clubId), couleurs: couleurs(p), elle, taille: g ? Math.min(1, .52 + (ageGamin(p, g) - 5) * .038) : .78, moi: moiDe(p), joueuses: f0.n, vestiaire: atouts.includes('vestiaire'), maillots: atouts.includes('maillots'), entraineuse: atouts.includes('entraineuse') ? autrui(p, 'filles:coach', 'Sophie', 'staff', { type: 'training', haut: couleurs(p)[0], bas: '#23303a' }, 38) : null };
  const tomber = () => { clearTimeout(minuteur.current); setPh('rate'); setDit(passerJongles(p, nb.current).texte); onChange(); }, armer = () => { t0.current = performance.now(); clearTimeout(minuteur.current); minuteur.current = setTimeout(tomber, periodeDe(nb.current) * 1230); };
  const lancer = () => { if (animationsReduites()) { nb.current = 8; setN(8); tomber(); return; } nb.current = 0; setN(0); setPh('jongle'); armer(); }, taper = () => { if (ph !== 'jongle') return; const u = (performance.now() - t0.current) / 1000 / periodeDe(nb.current); if (u < .74) { if (u > .16) tomber(); return; } nb.current++; setN(nb.current); armer(); };
  const reste = atoutsRestants(p), choisir = (x: AtoutFilles) => { const r = offrirAtout(p, x); if (!r.ok) { setDit(r.texte); return; } setFin(r.texte); setPh('fini'); onChange(); }, suite = () => { if (reste.length) { setDit(''); setPh('choix'); } else onFin(); }, vue = ph === 'choix' || ph === 'fini' ? 'groupe' : 'duel';
  const corps = (
    <Cadre titre="Le mercredi des filles" sous={ph === 'jongle' || ph === 'rate' ? `${n} jongle${n > 1 ? 's' : ''}` : `${p.ecoles!.filles!.joueuses} joueuses`} sortie={ph === 'pret' ? 'Plus tard' : ph === 'choix' ? 'Une autre fois' : undefined} fin={fin} bouton="Leur laisser le terrain" onFin={onFin}>
      {ph === 'pret' ? <><h3>{insecable(`${prenom} : « Mon record, c’est ${RECORD_ELLE}. Et vous ? »`)}</h3><button className="v2-primary" onClick={lancer}>Relever le défi</button></>
        : ph === 'jongle' ? <><h3>Tapez quand le ballon touche l’anneau</h3><button className="v2-primary patron-geste" autoFocus {...geste(taper)}>Et hop</button></>
          : ph === 'rate' ? <><h3 role="status">{insecable(dit)}</h3><button className="v2-primary" onClick={suite}>{reste.length ? 'Leur demander ce qu’il manque' : 'Rendre le ballon'}</button></>
            : <><h3 role="status">{insecable(dit || 'Elles ont fait une liste. Au feutre violet.')}</h3><div className={`entree-choix${reste.length > 2 ? ' trois' : ''}`}>{reste.map((x) => <button key={x} onClick={() => choisir(x)}><strong>{ATOUTS_FILLES[x].nom}</strong><small>{ATOUTS_FILLES[x].note}, {euros(ATOUTS_FILLES[x].prix)}</small></button>)}</div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le mercredi des filles">
      <Scene<MondeJongle> famille="jongle" cle={JSON.stringify(etat)} creer={(u) => u.creerJongle(etat)} regler={(m) => m.regler({ phase: ph, coup: n, periode: periodeDe(n) })} vif vue={(m) => m.vues[vue]!} cleVue={vue} label={`${prenom} et vous, un ballon chacun`} className="relief-plein" marge={marge(fin ? 190 : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le mercredi des gardiens ---------- */
const NOMS_COINS = ['En bas à gauche', 'En haut à gauche', 'Au milieu', 'En haut à droite', 'En bas à droite'], SUITES = { facile: ['Dans les bras. Il bâille.', 'Trop facile. Il regarde un avion.'], bout: ['Du bout des gants !', 'Il l’a touchée ! Il n’y croit pas.', 'Quel plongeon. Il a de la boue dans l’oreille.'], loin: ['Hors de portée. Il fixe ses gants.', 'But. Vous n’êtes pas fier.'] } as const;
export function GantsEcran({ p, onChange, onFin }: Props) {
  const [poses] = useState(() => (mercrediGants(p) ? posesGants(p) : [])), [n, setN] = useState(0), [vers, setVers] = useState<number | null>(null), [l, setL] = useState<('facile' | 'bout' | 'loin')[]>([]), [fin, setFin] = useState(''); useEffect(() => { if (!poses.length) onFin(); }, []);
  useEffect(() => { if (vers === null) return; const t = setTimeout(() => { if (l.length >= TIRS_GANTS) { setFin(passerGants(p, l.filter((x) => x === 'bout').length).texte); onChange(); } else { setN(n + 1); setVers(null); } }, animationsReduites() ? 300 : 2100); return () => clearTimeout(t); }, [vers]);
  if (!poses.length) return null; const g = gaminGardien(p), nom = g?.prenom ?? 'Noé', anc = habitant(p, 'ancien'), pose = poses[Math.min(n, poses.length - 1)]!, etat: EtatGants = { graine: graineDe(p.clubId), couleurs: couleurs(p), lui: g ? visageGamin(p, g) : petit(p, 'gants:noe', false), taille: g ? Math.max(.66, Math.min(.95, .52 + (ageGamin(p, g) - 5) * .038)) : .74, ancien: autrui(p, `gants:${anc.nom}`, 'Roger', 'staff', { type: 'training', haut: '#2f4a3d', bas: '#23303a' }, 63), moi: moiDe(p), coins: COINS_GANTS };
  const tirer = (k: number) => { if (vers !== null || fin) return; setL((x) => [...x, jugerTir(pose, k)]); setVers(k); }, issue = vers === null ? null : l.at(-1)!, bons = l.filter((x) => x === 'bout').length;
  const corps = (
    <Cadre titre="L’école des gardiens" sous={`${nom}, ${catGardien(p)}`} sortie={!l.length ? 'Plus tard' : undefined} fin={fin} bouton="Rendre les gants" onFin={onFin}>
      <h3 role="status">{insecable(issue ? SUITES[issue][l.length % SUITES[issue].length]! : 'Visez juste au bout de ses gants. Ni sur lui, ni trop loin.')}</h3>
      <div className="travail-dix" role="img" aria-label={`${bons} ballons du bout des gants`}>{Array.from({ length: TIRS_GANTS }, (_, i) => <i key={i} className={i < l.length ? (l[i] === 'bout' ? 'bon' : 'rate') : ''} />)}</div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’école des gardiens">
      <Scene<MondeGants> famille="gants" cle={JSON.stringify(etat)} creer={(u) => u.creerGants(etat)} regler={(m) => m.regler({ n, x: pose.x, vers, issue, fini: !!fin })} vif vue={(m) => m.vues.but!} cleVue="but" label={`${nom} dans le petit but`} className="relief-plein" marge={marge(190)} repli={corps}
        reperes={vers === null && !fin ? COINS_GANTS.map((_, k) => ({ id: `c${k}`, ton: 'or' as const, at: (m: MondeGants) => m.coinsA[k]!, label: NOMS_COINS[k]!, contenu: <span className="r"><Icone n="ballon" /></span>, onClick: () => tirer(k) })) : []}>{corps}</Scene>
    </div>
  );
}
