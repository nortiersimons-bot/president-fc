/** Autour de la pelouse : les sangliers et la lampe, la nuit sous tente, la boîte à idées. */
import { useEffect, useRef, useState } from 'react';
import {
  ACTIVITES_TENTES, boiteProposee, butsAVoter, choisirIdee, degatsSangliers, garderNuit, GENRES_BUT, IDEES, matchAnciens, papiersBoite, passerNuit, poserBoite, prixBoite, prixCloture, prixIdee, prixTentes, repondreSangliers, ROUTES_CHAR, tentesPossibles, titreAFeter,
  type ActiviteTentes, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { Card, insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatNuit, MondeNuit, ReglageNuit } from './nuitdehors.ts';
import type { EtatPapiers, MondePapiers } from './papiers.ts';
import { Scene } from './Relief.tsx';

const RIEN: ReglageNuit = { vus: [], fuis: [], trous: [], lampe: null, veillee: null, matin: false, cloture: false }, PRENOMS = ['Noah', 'Lina', 'Arthur', 'Emma'];
const nuitDe = (p: Partie, mode: EtatNuit['mode']): EtatNuit => { const c = p.pyramid.clubs[p.clubId]!.colors; return { graine: graineDe(p.date), mode, couleurs: couleurs(p), moi: moiDe(p), enfants: mode === 'tentes' ? PRENOMS.map((n, i) => autrui(p, `tente${i}`, n, 'player', { type: 'training', haut: i % 2 ? c[0] : ['#e9a23b', '#7a6fb0'][i >> 1]!, bas: '#2b333a' }, 18)) : [] }; };

/* ---------- Les sangliers ---------- */
const PASSAGES = 9, RYTHME = 1450;
export function SangliersEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => degatsSangliers(p)), [garde, setGarde] = useState(false), [R, setR] = useState<ReglageNuit>({ ...RIEN, trous: [0, 2, 3] }), [fin, setFin] = useState(''), jeu = useRef({ passe: 0, chasses: 0, ou: -1 }), [reste, setReste] = useState(PASSAGES); useEffect(() => { if (!x) onFin(); }, []); const [etat] = useState(() => nuitDe(p, 'sangliers'));
  const conclure = (k: number) => { const r = garderNuit(p, k); setR((v) => ({ ...v, vus: [], matin: true })); setFin(r.texte); vibrer(k >= .75 ? 'victoire' : 'rate'); onChange(); };
  useEffect(() => {
    if (!garde || fin) return; const J = jeu.current, tour = () => {
      if (J.ou >= 0) { const o = J.ou; setR((v) => (v.vus.includes(o) ? { ...v, vus: v.vus.filter((i) => i !== o), trous: [...new Set([...v.trous, o])] } : v)); }
      if (J.passe >= PASSAGES) { clearInterval(h); conclure(J.chasses / PASSAGES); return; } let n = Math.floor(Math.random() * 6); if (n === J.ou) n = (n + 1) % 6; J.ou = n; J.passe++; setReste(PASSAGES - J.passe); setR((v) => ({ ...v, vus: [n], fuis: v.fuis.filter((i) => i !== n) })); vibrer('toc');
    }, h = setInterval(tour, RYTHME); return () => clearInterval(h);
  }, [garde]);
  if (!x) return null;
  const veiller = () => { if (animationsReduites()) { conclure(.8); return; } setR(RIEN); setGarde(true); }, eclairer = (i: number | null) => { if (!garde || fin || i === null) return; setR((v) => { if (!v.vus.includes(i)) return { ...v, lampe: i }; jeu.current.chasses++; vibrer('bon'); return { ...v, lampe: i, vus: v.vus.filter((k) => k !== i), fuis: [...v.fuis, i] }; }); };
  const repondre = (q: 'cloture' | 'boucher') => { const r = repondreSangliers(p, q); if (r.ok) setR({ ...RIEN, matin: q === 'boucher', cloture: q === 'cloture', trous: q === 'boucher' ? [2] : [] }); setFin(r.texte); vibrer(r.ok ? 'bon' : 'rate'); onChange(); };
  const corps = (
    <Cadre titre={garde ? 'La garde' : x.encore ? 'Ils sont revenus' : 'De la visite, cette nuit'} sous={garde ? (fin ? 'Le petit matin' : `Encore ${reste}`) : 'Des trous'} sortie={garde ? undefined : 'Plus tard'} fin={fin} bouton={garde ? 'Aller dormir' : 'Rentrer'} onFin={onFin}>
      {garde ? <h3 role="status">{insecable('Deux yeux brillent, puis ça grogne. Touchez la bête : la lumière la fait filer.')}</h3> : <>
        <h3>{insecable(x.encore ? 'Cette fois, ils ont fait le rond central. En plus rond.' : 'Une famille de sangliers a labouré le terrain. Ils cherchaient des vers. Ils en ont trouvé.')}</h3>
        <div className="entree-choix trois"><button onClick={veiller}><strong>Les attendre</strong><small>Vous, une lampe, un thermos</small></button><button onClick={() => repondre('cloture')}><strong>Trois fils électriques</strong><small>{euros(prixCloture(p))}, et c’est réglé</small></button><button onClick={() => repondre('boucher')}><strong>Reboucher</strong><small>Et croiser les doigts</small></button></div>
      </>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Des sangliers sur le terrain">
      <Scene<MondeNuit> famille="nuitdehors" cle={JSON.stringify(etat)} creer={(u) => u.creerNuit(etat)} regler={(w) => w.regler(R)} vif viser={(w, r) => eclairer(w.viser(r))} vue={(w) => w.vues.scene!} cleVue="scene" label="Le terrain la nuit, des yeux qui brillent" className="relief-plein" marge={marge(garde ? 140 : 240)} repli={<>{garde && !fin && <button className="v2-primary" onClick={() => eclairer(R.vus[0] ?? null)}>Éclairer</button>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- La nuit sous tente ---------- */
const NUIT = 17, DIT: Record<ActiviteTentes, string> = { histoire: '« … et depuis, chaque nuit, on entend ses crampons dans le couloir. » Plus personne ne respire.', lampes: 'Le ballon est introuvable, et le score aussi. Quarante partout, d’après les deux équipes.', etoiles: '« Celle-là, c’est la Grande Louche ? » Vous dites oui. Vous n’en savez rien.' };
export function TentesEcran({ p, onChange, onFin }: Props) {
  const [ouvert] = useState(() => tentesPossibles(p)), [a, setA] = useState<ActiviteTentes | null>(null), [dodo, setDodo] = useState(false), [vus, setVus] = useState([0, 1, 2, 3, 4, 5]), [s, setS] = useState(0), [fin, setFin] = useState(''), V = useRef(vus); V.current = vus; useEffect(() => { if (!ouvert) onFin(); }, []); const [etat] = useState(() => nuitDe(p, 'tentes'));
  const conclure = (k: number) => { const r = passerNuit(p, a!, k); if (r.ok) setVus([]); setFin(r.texte); vibrer(k >= .7 ? 'victoire' : 'rate'); onChange(); };
  useEffect(() => { if (!dodo || fin) return; if (animationsReduites()) { conclure(1); return; } const t0 = performance.now(); let rire = 3; const h = setInterval(() => { const t = (performance.now() - t0) / 1000; setS(Math.min(1, t / NUIT)); if (t >= NUIT) { clearInterval(h); conclure(1 - V.current.length / 6); return; } if (t > rire && t < NUIT - 2.2) { rire = t + 1.5 + Math.random() * 1.1; const l = [0, 1, 2, 3, 4, 5].filter((i) => !V.current.includes(i)); if (l.length) setVus([...V.current, l[Math.floor(Math.random() * l.length)]!]); } }, 100); return () => clearInterval(h); }, [dodo]); if (!ouvert) return null;
  const calmer = (i: number | null) => { if (!dodo || fin || i === null || !V.current.includes(i)) return; V.current = V.current.filter((x) => x !== i); setVus(V.current); vibrer('toc'); }, h = 22 * 60 + Math.round(s * 120);
  const corps = (
    <Cadre titre="Tous sous la tente" sous={dodo ? (fin ? 'Le lendemain' : `${Math.floor(h / 60) % 24} h ${String(h % 60).padStart(2, '0')}`) : 'Douze sacs de couchage'} sortie={a ? undefined : 'Une autre fois'} fin={fin} bouton="Plier les tentes" onFin={onFin}>
      {!a ? <><h3>{insecable('Les petits veulent dormir sur la pelouse. Pour de vrai. Avec vous.')}</h3><div className="entree-choix trois">{(Object.keys(ACTIVITES_TENTES) as ActiviteTentes[]).map((k) => <button key={k} onClick={() => { setA(k); vibrer('bon'); }}><strong>{ACTIVITES_TENTES[k].nom}</strong><small>{ACTIVITES_TENTES[k].note}</small></button>)}</div><p className="mots-note">{insecable(`${euros(prixTentes(p))} de saucisses et de piles.`)}</p></>
        : !dodo ? <><h3 role="status">{insecable(DIT[a])}</h3><button className="v2-primary" onClick={() => setDodo(true)}>« Au lit, tout le monde ! »</button></>
          : <><h3 role="status">{insecable(vus.length ? 'Ça chuchote, ça glousse. Touchez les tentes allumées.' : 'Plus un bruit. Méfiez-vous.')}</h3><div className="barre-tonte" role="meter" aria-label="La nuit avance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s * 100)}><i style={{ width: `${s * 100}%` }} /></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La nuit sous tente">
      <Scene<MondeNuit> famille="nuitdehors" cle={JSON.stringify(etat)} creer={(u) => u.creerNuit(etat)} regler={(w) => w.regler({ ...RIEN, vus: dodo ? vus : [], veillee: dodo ? null : a ?? 'etoiles', matin: !!fin && dodo })} vif viser={(w, r) => calmer(w.viser(r))} vue={(w) => w.vues[dodo ? 'scene' : 'feu']!} cleVue={dodo ? 'scene' : 'feu'} label="Six tentes sur la pelouse, la nuit" className="relief-plein" marge={marge(dodo ? 170 : 240)} repli={<>{dodo && !fin && <button className="v2-primary" onClick={() => calmer(vus[0] ?? null)}>« Chut ! »</button>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- La boîte à idées ---------- */
export function BoiteEcran({ p, onChange, onFin }: Props) {
  const [neuve, setNeuve] = useState(() => boiteProposee(p)), [l, setL] = useState(() => papiersBoite(p)), [ouverts, setOuverts] = useState<number[]>([]), [i, setI] = useState<number | null>(null), [issue, setIssue] = useState<'oui' | 'non' | null>(null), [fin, setFin] = useState(''); useEffect(() => { if (!neuve && !l.length) onFin(); }, []);
  const etat: EtatPapiers = { couleurs: couleurs(p), moi: moiDe(p), gens: ['Marcel', 'Josiane'].map((n, k) => autrui(p, `boite${k}`, n, 'supporter', { echarpe: k === 0 }, 58)), mots: l.map((x) => IDEES[x].mot) }; if (!neuve && !l.length) return null;
  const x = i === null ? null : l[i]!, poser = () => { const r = poserBoite(p, true); if (!r.ok) { setFin(r.texte); return; } vibrer('bon'); setNeuve(false); setL(papiersBoite(p)); onChange(); }, ouvrir = (k: number | null) => { if (k === null || fin || !l.length) return; setI(k); if (!ouverts.includes(k)) { setOuverts([...ouverts, k]); vibrer('toc'); } };
  const garder = (oui: boolean) => { const r = choisirIdee(p, oui ? x : null); if (r.ok) setIssue(oui ? 'oui' : 'non'); setFin(r.texte); vibrer(!r.ok ? 'rate' : oui ? 'signature' : 'toc'); onChange(); };
  const corps = (
    <Cadre titre="La boîte à idées" sous={neuve ? 'Sur le comptoir' : `${ouverts.length} papier${ouverts.length > 1 ? 's' : ''} sur ${l.length}`} sortie="Plus tard" fin={fin} bouton="Retourner au bar" onFin={onFin}>
      {neuve ? <><h3>{insecable('« Nous, on aurait des idées. Si quelqu’un les lisait. »')}</h3><div className="entree-choix deux"><button onClick={poser}><strong>Poser une boîte</strong><small>{euros(prixBoite(p))}, et du courage</small></button><button onClick={() => { setFin(poserBoite(p, false).texte); vibrer('toc'); onChange(); }}><strong>{insecable('« Dites-le en face »')}</strong><small>Ils le feront</small></button></div></>
        : !x ? <><h3 role="status">{insecable('Trois papiers pliés en quatre. Touchez-en un.')}</h3><button className="v2-ghost clair" onClick={() => ouvrir(0)}>Ouvrir le premier</button></>
          : <><h3 role="status">{insecable(`« ${IDEES[x].mot}. »`)}</h3><p className="mots-note">{insecable(`${IDEES[x].signe}. ${IDEES[x].effet}.`)}</p><button className="v2-primary" onClick={() => garder(true)}>{insecable(`${IDEES[x].nom}${prixIdee(p, x) ? ` · ${euros(prixIdee(p, x))}` : ''}`)}</button>{ouverts.length < l.length ? <button className="v2-ghost clair" onClick={() => ouvrir(l.findIndex((_, k) => !ouverts.includes(k)))}>Ouvrir le suivant</button> : <button className="v2-ghost clair" onClick={() => garder(false)}>Tout remettre dans la boîte</button>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La boîte à idées">
      <Scene<MondePapiers> famille="papiers" cle={JSON.stringify(etat)} creer={(u) => u.creerPapiers(etat)} regler={(w) => w.regler({ ouverts, choisi: i, issue })} vif viser={(w, r) => ouvrir(w.viser(r))} vue={(w) => w.vues.bar!} cleVue="bar" label="Une boîte à chaussures sur le comptoir" className="relief-plein" marge={marge(x && !fin ? 270 : 220)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Dans Club › Public › Supporters ---------- */
export function DehorsCarte({ p }: { p: Partie }) {
  const d = p.dehors, h = p.honneurs, b = d?.boite, char = titreAFeter(p), buts = butsAVoter(p), der = h?.chars?.at(-1);
  if (!b && !boiteProposee(p) && !degatsSangliers(p) && !d?.cloture && !d?.tentes && !tentesPossibles(p) && !char && !buts && !h?.affiche && !h?.anciens && !matchAnciens(p) && !der) return null;
  const lien = (quoi: 'boite' | 'sangliers' | 'tentes' | 'char' | 'butannee' | 'anciens', mot: string) => <button className="v2-ghost" onClick={() => allerA({ quoi })}>{mot}</button>;
  return (
    <Card title="Ce que le village raconte">
      <ul className="v2-ecoles">
        {char && <li><div><strong>Le tour du village</strong><small>{insecable(`${char} : le tracteur est prêt`)}</small></div>{lien('char', 'Monter')}</li>}
        {der && !char && <li><div><strong>Le char de {der.annee}</strong><small>{insecable(`${der.titre}. ${ROUTES_CHAR[der.route].nom}`)}</small></div></li>}
        {(buts || h?.affiche) && <li><div><strong>Le but de l’année</strong><small>{insecable(buts ? 'Trois buts, une urne : la buvette vote' : `${GENRES_BUT[h!.affiche!.genre]}, par ${h!.affiche!.nom}. L’affiche a rapporté ${euros(h!.affiche!.ventes)}`)}</small></div>{buts && lien('butannee', 'Voir')}</li>}
        {(matchAnciens(p) || h?.anciens) && <li><div><strong>Le match des anciens</strong><small>{insecable(matchAnciens(p) ? 'Il leur manque un attaquant : vous' : h!.anciens!.buts ? `Vous avez marqué ${h!.anciens!.buts} fois en ${h!.anciens!.annee}` : `Vous n’avez pas marqué en ${h!.anciens!.annee}. On vous le rappelle`)}</small></div>{(matchAnciens(p) || h?.anciens?.attend) && lien('anciens', matchAnciens(p) ? 'Jouer' : 'Répondre')}</li>}
        {(b || boiteProposee(p)) && <li><div><strong>La boîte à idées</strong><small>{insecable(!b ? 'Les supporters aimeraient être lus' : b.faites.length ? b.faites.slice(-4).map((x) => IDEES[x.id].nom).join(' · ') : 'Rien de fait pour l’instant')}</small></div>{(!b || papiersBoite(p).length > 0) && lien('boite', b ? 'Ouvrir' : 'Répondre')}</li>}
        {b?.faites.slice(-3).map((x) => <li key={x.id}><div><strong>{IDEES[x.id].nom}</strong><small>{insecable(IDEES[x.id].effet)}</small></div></li>)}
        {(tentesPossibles(p) || d?.tentes) && <li><div><strong>La nuit sous tente</strong><small>{insecable(tentesPossibles(p) ? 'Les petits ont déjà leurs lampes' : `${d!.tentes!.nuits} fois déjà. ${d!.tentes!.calme >= .7 ? 'La dernière, tout le monde a dormi' : 'La dernière, personne n’a dormi'}`)}</small></div>{tentesPossibles(p) && lien('tentes', 'Y aller')}</li>}
        {(degatsSangliers(p) || d?.cloture) && <li><div><strong>Les sangliers</strong><small>{insecable(d?.cloture ? 'Trois fils électriques les tiennent dehors' : 'Le terrain est plein de trous')}</small></div>{degatsSangliers(p) && lien('sangliers', 'Voir')}</li>}
      </ul>
    </Card>
  );
}
