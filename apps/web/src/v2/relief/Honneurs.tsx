/** Les honneurs de l'été : le char des champions, le but de l'année, le match des anciens. */
import { useEffect, useRef, useState } from 'react';
import {
  butsAVoter, finirAnciens, finirChar, garderGloire, GENRES_BUT, matchAnciens, prixChar, ROUTES_CHAR, titreAFeter, vieillesGloires, voisinPrefere, voterBut,
  type Partie, type PlaceAncien, type RouteChar,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { clameur, occasion } from '../son.ts';
import { insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import type { EtatBeauBut, MondeBeauBut } from './beaubut.ts';
import type { EtatChar, MondeChar } from './char.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatGlorieux, MondeGlorieux, ReglageGlorieux } from './glorieux.ts';
import { adverse } from './pre.ts';
import { Icone, Scene } from './Relief.tsx';

const joueur = (p: Partie, id: string, c: [string, string], age?: number) => autrui(p, id, p.players[id]?.firstName ?? 'Tom', 'player', { type: 'joueur', haut: c[0], bas: c[1] }, age);
/** Un ancien : le même maillot, des cheveux gris. */
const vieux = (p: Partie, id: string, c: [string, string], n: number) => { const x = joueur(p, id, c, 58); return { ...x, traits: { ...x.traits, cheveux: ['#cfccc4', '#8d8a84', '#e4e1d8', '#a59f96'][n % 4]! } }; };

/* ---------- Le char ---------- */
const GENS = 14, TOUR = 20.5;
export function CharEcran({ p, onChange, onFin }: Props) {
  const [titre] = useState(() => titreAFeter(p)), [route, setRoute] = useState<RouteChar | null>(null), [servis, setServis] = useState<number[]>([]), [roule, setRoule] = useState(false), [fin, setFin] = useState(''), S = useRef(servis); S.current = servis; useEffect(() => { if (!titre) onFin(); }, []);
  const [base] = useState(() => { const v = voisinPrefere(p), sq = (p.squads[p.clubId] ?? []).slice(0, 5), c = couleurs(p), rc = v ? p.pyramid.clubs[v]!.colors : c; return { c, rival: [rc[0], rc[1]] as [string, string], equipe: sq.map((id) => joueur(p, id, c)) }; });
  const r = route ?? 'repos', etat: EtatChar = { graine: graineDe(p.date), route: r, couleurs: base.c, rival: base.rival, equipe: base.equipe, moi: moiDe(p), bandeau: titre?.startsWith('Champion') ? 'CHAMPIONS !' : titre?.startsWith('Montée') ? 'ON MONTE !' : 'ON L’A GAGNÉE !', gens: Array.from({ length: GENS }, (_, i) => autrui(p, `rue${r}${i}`, i % 2 ? 'Marcel' : 'Josiane', 'supporter', r === 'rival' ? { echarpe: true, echarpeDe: base.rival } : i % 3 ? {} : { echarpe: true }, r === 'repos' ? 78 : r === 'ecole' ? 18 : 45)) };
  const conclure = (k: number) => { const x = finirChar(p, route!, k); setRoule(false); setFin(x.texte); vibrer(x.ok ? 'victoire' : 'rate'); if (x.ok) clameur(true); onChange(); };
  useEffect(() => { if (!route || fin) return; if (animationsReduites()) { conclure(1); return; } setRoule(true); const h = setTimeout(() => conclure(Math.min(1, S.current.length / 11)), TOUR * 1000); return () => clearTimeout(h); }, [route]); if (!titre) return null;
  const lancer = (i: number | null) => { if (i === null || !roule || S.current.includes(i)) return; S.current = [...S.current, i]; setServis(S.current); vibrer('bon'); if (S.current.length % 4 === 0) occasion(); };
  const corps = (
    <Cadre titre="Le tour du village" sous={roule || fin ? `${servis.length} servi${servis.length > 1 ? 's' : ''}` : titre} sortie={route ? undefined : 'Plus tard'} fin={fin} bouton="Descendre du char" onFin={onFin}>
      {!route ? <><h3>{insecable('Le tracteur de Firmin, la remorque à foin, et quarante kilos de bonbons. On passe par où ?')}</h3><div className="entree-choix trois">{(Object.keys(ROUTES_CHAR) as RouteChar[]).map((k) => <button key={k} onClick={() => { setRoute(k); vibrer('toc'); }}><strong>{ROUTES_CHAR[k].nom}</strong><small>{ROUTES_CHAR[k].note}</small></button>)}</div><p className="mots-note">{insecable(`${euros(prixChar(p))} de bonbons et de mazout. Firmin ne boit que de l’eau.`)}</p></>
        : <h3 role="status">{insecable(servis.length ? (route === 'rival' ? 'Ils ouvrent la bouche pour râler. Le bonbon entre.' : 'Encore ! Personne ne doit rentrer les mains vides.') : 'Des bras se lèvent des deux côtés. Touchez les gens pour leur lancer des bonbons.')}</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le tour du village sur un char">
      <Scene<MondeChar> famille="char" cle={JSON.stringify(etat)} creer={(u) => u.creerChar(etat)} regler={(w) => w.regler({ roule, servis, fin: !!fin })} vif viser={(w, x) => lancer(w.viser(x))} vue={(w) => w.vues.rue!} cleVue="rue" label="Une remorque décorée, une rue pleine de monde" className="relief-plein" marge={marge(route && !fin ? 140 : 240)} repli={<>{roule && <button className="v2-primary" onClick={() => lancer(servis.length)}>Lancer des bonbons</button>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le but de l'année ---------- */
const BOUCLE = 4600;
export function ButAnneeEcran({ p, onChange, onFin }: Props) {
  const [l] = useState(() => butsAVoter(p)), [i, setI] = useState(0), [k, setK] = useState(animationsReduites() ? .6 : 0), [auto, setAuto] = useState(!animationsReduites()), [res, setRes] = useState<{ gagnant: number; voix: number[]; texte: string } | null>(null); useEffect(() => { if (!l) onFin(); }, []);
  useEffect(() => { if (!auto || res) return; let raf = 0, t0 = 0; const pas = (t: number) => { t0 ||= t; setK(Math.min(1, ((t - t0) % (BOUCLE * 1.15)) / BOUCLE)); raf = requestAnimationFrame(pas); }; raf = requestAnimationFrame(pas); return () => cancelAnimationFrame(raf); }, [auto, i, !!res]); if (!l) return null;
  const n = res ? res.gagnant : i, b = l[n]!, c = couleurs(p), eux = adverse(c), voir = (j: number) => { setI(j); setK(0); setAuto(!animationsReduites()); vibrer('toc'); }, voter = () => { const r = voterBut(p, i); setRes(r); vibrer('victoire'); clameur(true); onChange(); };
  const etat: EtatBeauBut = { graine: graineDe(`${b.id}${b.minute}`), genre: b.genre, couleurs: c, eux: [eux, '#26303a'], lui: joueur(p, b.id, c), autres: [0, 1, 2, 3].map((j) => autrui(p, `mur${b.id}${j}`, 'Tom', 'player', { type: 'joueur', haut: j ? eux : '#3b3f45', bas: '#26303a' })) };
  const corps = (
    <Cadre titre="Le but de l’année" sous={res ? `${res.voix[n]} bulletins` : `${n + 1} sur 3`} sortie={res ? undefined : 'Plus tard'} fin={res ? `${b.nom}, ${GENRES_BUT[b.genre].toLowerCase()} : ${[...res.voix].sort((x, y) => y - x).join(' voix, ')} voix. ${res.texte}` : ''} bouton="Accrocher l’affiche" onFin={onFin}>
      <h3>{insecable(`${GENRES_BUT[b.genre]}. ${b.nom}, contre ${b.contre}, à la ${b.minute}e.`)}</h3>
      <label className="ralenti-barre"><Icone n="ballon" /><input type="range" min={0} max={1000} value={Math.round(k * 1000)} aria-label="Avancer ou reculer le ralenti" onPointerDown={() => setAuto(false)} onChange={(e) => { setAuto(false); setK(Number(e.target.value) / 1000); }} /></label>
      <div className="entree-choix trois" role="group" aria-label="Les trois buts">{l.map((x, j) => <button key={j} aria-pressed={j === i} onClick={() => voir(j)}><strong>{x.nom}</strong><small>{GENRES_BUT[x.genre]}</small></button>)}</div>
      <button className="v2-primary" onClick={voter}>Voter pour {b.nom}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le but de l’année">
      <Scene<MondeBeauBut> famille="beaubut" cle={JSON.stringify(etat)} creer={(u) => u.creerBeauBut(etat)} regler={(w) => w.regler({ k, trophee: !!res })} vif vue={(w) => w.vues[res ? 'lui' : 'but']!} cleVue={res ? 'lui' : 'but'} label="Le but, revu au ralenti" className="relief-plein" marge={marge(res ? 220 : 310)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le match des anciens ---------- */
const ACTIONS = 3;
export function AnciensEcran({ p, onChange, onFin }: Props) {
  const [ouvert] = useState(() => matchAnciens(p)), [attend, setAttend] = useState(() => p.honneurs?.anciens?.attend ?? null), [noms] = useState(() => vieillesGloires(p)), [joue, setJoue] = useState(false), [n, setN] = useState(0), [buts, setButs] = useState(0), [mot, setMot] = useState(''), [bilan, setBilan] = useState(''), [fin, setFin] = useState(''), occupe = useRef(false), pose = useRef<number[]>([]), [R, setR] = useState<ReglageGlorieux>({ etape: 'passe', libre: 1, passe: null, tir: null, fete: false, assis: false });
  useEffect(() => { if (!ouvert && !attend) onFin(); return () => pose.current.forEach(clearTimeout); }, []); const apres = (ms: number, f: () => void) => { pose.current.push(window.setTimeout(f, ms)); };
  useEffect(() => { if (!joue || R.etape !== 'passe' || R.passe || bilan) return; const h = setInterval(() => setR((v) => (v.passe ? v : { ...v, libre: (v.libre + 1 + Math.floor(Math.random() * 2)) % 3 })), Math.max(850, 1350 - n * 170)); return () => clearInterval(h); }, [joue, R.etape, !!R.passe, n, !!bilan]);
  const [etat] = useState<EtatGlorieux>(() => { const c = couleurs(p), eux = adverse(c), sq = p.squads[p.clubId] ?? [], m = moiDe(p); return { graine: graineDe(p.date), couleurs: c, eux: [eux, '#26303a'], moi: { ...m, habit: { type: 'joueur', haut: c[0], bas: c[1] } }, amis: [0, 1, 2].map((i) => vieux(p, noms[i]!.id ?? sq[i] ?? 'x', c, i)), rivaux: [0, 1, 2, 3].map((i) => vieux(p, `vieux${i}`, [i === 3 ? '#3b3f45' : eux, '#26303a'], i + 1)) }; }); if (!ouvert && !attend) return null;
  const terminer = (b: number) => { const r = finirAnciens(p, b); setBilan(r.texte); setAttend(p.honneurs?.anciens?.attend ?? null); if (!p.honneurs?.anciens?.attend) setFin(r.texte); setR((v) => ({ ...v, etape: 'passe', passe: null, tir: null, fete: b > 0, assis: true })); vibrer(b ? 'victoire' : 'rate'); onChange(); };
  const suite = (b: number) => apres(1500, () => { occupe.current = false; if (n + 1 >= ACTIONS) { terminer(b); return; } setN(n + 1); setMot(''); setR({ etape: 'passe', libre: Math.floor(Math.random() * 3), passe: null, tir: null, fete: false, assis: false }); });
  const jouer = (x: { ami: number } | { x: number; y: number; gardien: number } | null) => {
    if (!x || !joue || occupe.current || bilan) return; occupe.current = true;
    if ('ami' in x) { const ok = x.ami === R.libre; setR({ ...R, passe: { i: x.ami, ok } }); vibrer(ok ? 'bon' : 'contre'); setMot(ok ? `${noms[x.ami]!.nom} vous la remet. Au but !` : `${noms[x.ami]!.nom} était marqué. Et essoufflé.`); if (ok) apres(1000, () => { occupe.current = false; setMot(''); setR((v) => ({ ...v, etape: 'tir', passe: null })); }); else suite(buts); return; }
    const dedans = Math.abs(x.x) < 2.62 && x.y < 2.3 && x.y > 0, ecart = Math.abs(x.x - x.gardien), but = dedans && ecart > (x.y > 1.55 ? .75 : 1.15); setR({ ...R, tir: { x: x.x, y: Math.max(.2, x.y), but } }); if (but) { setButs(buts + 1); apres(650, () => { vibrer('but'); clameur(true); setR((v) => ({ ...v, fete: true })); setMot('Buuut ! Vous courez les bras en l’air. Six mètres. Puis vous marchez.'); }); } else apres(650, () => { vibrer(dedans ? 'contre' : 'poteau'); occasion(); setMot(dedans ? 'Le gardien a soixante et un ans, et une main énorme.' : 'Le ballon est dans le potager. Le chien le garde.'); }); suite(buts + (but ? 1 : 0));
  };
  const garder = (r: PlaceAncien | null) => { setFin(garderGloire(p, r).texte); vibrer(r ? 'signature' : 'toc'); onChange(); }, demande = !!attend && (!ouvert || !!bilan);
  const corps = (
    <Cadre titre="Le match des anciens" sous={joue && !bilan ? `Action ${n + 1} sur ${ACTIONS} · ${buts} but${buts > 1 ? 's' : ''}` : demande ? attend.nom : 'Dimanche matin'} sortie={joue ? undefined : 'Plus tard'} fin={fin} bouton="À la douche" onFin={onFin}>
      {demande ? <><h3 role="status">{insecable(`${bilan} ${attend.nom} n’a pas envie de rentrer chez lui.`)}</h3><div className="entree-choix trois"><button onClick={() => garder('formateur')}><strong>Les jeunes</strong><small>Il les entraîne</small></button><button onClick={() => garder('terrain')}><strong>La pelouse</strong><small>Il la soigne</small></button><button onClick={() => garder(null)}><strong>« À l’an prochain »</strong><small>Il range ses chaussures</small></button></div></>
        : !joue ? <><h3>{insecable(`${noms[0]!.nom} s’est fait mal en laçant ses chaussures. Il vous tend son maillot.`)}</h3><button className="v2-primary" onClick={() => { if (animationsReduites()) { setJoue(true); setButs(1); terminer(1); return; } setJoue(true); vibrer('toc'); }}>Enfiler le maillot</button></>
          : <h3 role="status">{insecable(mot || (R.etape === 'passe' ? 'Un copain lève le bras quand il est seul. Touchez-le, vite.' : 'Le gardien se balance. Touchez le coin qu’il oublie.'))}</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le match des anciens">
      <Scene<MondeGlorieux> famille="glorieux" cle={JSON.stringify(etat)} creer={(u) => u.creerGlorieux(etat)} regler={(w) => w.regler(R)} vif viser={(w, x) => jouer(w.viser(x))} vue={(w) => w.vues[R.etape === 'tir' ? 'tir' : 'jeu']!} cleVue={R.etape === 'tir' ? 'tir' : 'jeu'} label="Vous, un ballon, et des anciens essoufflés" className="relief-plein" marge={marge(demande ? 240 : 140)} repli={<>{joue && !bilan && <button className="v2-primary" onClick={() => jouer(R.etape === 'passe' ? { ami: R.libre } : { x: 2.2, y: 1.8, gardien: 0 })}>{R.etape === 'passe' ? 'Passer' : 'Tirer'}</button>}{corps}</>}>{corps}</Scene>
    </div>
  );
}
