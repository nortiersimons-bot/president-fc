/** Ce qui arrête un match : le joueur sonné, le cri, les objets sur la pelouse, la fin sans public. Et le contrôle, après. */
import { useEffect, useRef, useState } from 'react';
import {
  choisirReprise, controlePossible, finirControle, PLANS_REPRISE, repriseDuJour, viseParLeCri,
  type IssueIncident, type MatchJoue, type Partie, type PlanReprise, type Sonne, type TestSonne,
} from '@president-fc/engine';
import { autrui, moiDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { clameur, huees, sifflet } from '../son.ts';
import { insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import type { EtatBuveur, EtatControle, MondeControle } from './controle.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatGradins, MondeGradins } from './gradins.ts';
import { Scene } from './Relief.tsx';
import type { EtatSonne, MondeSonne } from './sonne.ts';

const PLACES = 35, RIEN = { cherche: false, faux: [] as number[], trouve: false, debout: [] as number[], tombes: 0, fini: false };
const joueurDe = (p: Partie, id: string, c: readonly [string, string]) => autrui(p, id, p.players[id]?.firstName ?? 'Tom', 'player', { type: 'joueur', haut: c[0], bas: c[1] });

/* ---------- Un joueur sonné ---------- */
export function SonneEcran({ p, m, sonne, onFin }: { p: Partie; m: MatchJoue; sonne: Sonne; onFin: (sorti: boolean) => void }) {
  const [test, setTest] = useState<TestSonne | null>(null), [vus, setVus] = useState<TestSonne[]>([]), [issue, setIssue] = useState<'sort' | 'reste' | null>(null), j = p.players[sonne.id]!, club = p.pyramid.clubs[p.clubId]!, dom = m.homeId === p.clubId, adv = p.pyramid.clubs[dom ? m.awayId : m.homeId]!, but = (s: 'home' | 'away') => m.result.events.filter((e) => e.type === 'goal' && e.side === s && e.minute <= sonne.minute).length;
  const [etat] = useState<EtatSonne>(() => ({ graine: graineDe(m.date), couleurs: couleurs(p), affiche: `${p.pyramid.clubs[m.homeId]!.short} · ${p.pyramid.clubs[m.awayId]!.short}`.toUpperCase(), score: `${but('home')} - ${but('away')}`, joueur: joueurDe(p, sonne.id, club.colors), soigneur: autrui(p, 'soigneur', 'Luc', 'staff', { type: 'training', haut: '#d23c32', bas: '#2b333a' }), moi: moiDe(p), grave: sonne.grave })), rep = sonne.reponses.find((x) => x.cle === test), entre = p.players[sonne.entre]?.lastName ?? 'Un remplaçant'; void adv;
  useEffect(() => { sifflet(1); vibrer('rate'); }, []); const tester = (c: TestSonne) => { setTest(c); if (!vus.includes(c)) setVus([...vus, c]); vibrer('toc'); }, decider = (x: 'sort' | 'reste') => { setIssue(x); vibrer(x === 'sort' ? 'bon' : 'toc'); };
  const corps = (
    <Cadre titre={j.lastName} sous={`${sonne.minute}e minute`} fin={issue === 'sort' ? `${j.lastName} râle, puis s’assoit. ${entre} retire son training.` : issue ? `${j.lastName} repart en trottinant. À peu près droit.` : ''} bouton="Reprendre le match" onFin={() => onFin(issue === 'sort')}>
      <h3 role="status">{insecable(rep ? rep.dit : 'Deux têtes, un ballon. Le ballon va bien. L’arbitre vous laisse une minute.')}</h3>
      <div className="live-places corps">{sonne.reponses.map((x) => <button key={x.cle} className={test === x.cle ? 'on' : ''} onClick={() => tester(x.cle)}>{x.question}</button>)}</div>
      <div className="entree-choix deux"><button disabled={!vus.length} onClick={() => decider('sort')}><strong>Il sort</strong><small>{entre} entre</small></button><button disabled={!vus.length} onClick={() => decider('reste')}><strong>Il reste</strong><small>Il dit que ça va</small></button></div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Un joueur sonné">
      <Scene<MondeSonne> famille="sonne" cle={JSON.stringify(etat)} creer={(u) => u.creerSonne(etat)} regler={(w) => w.regler({ test, lampeRate: !sonne.reponses.find((x) => x.cle === 'doigt')!.juste, issue })} vif vue={(w) => w.vues[test === 'doigt' && !issue ? 'pres' : 'bord']!} cleVue={test === 'doigt' && !issue ? 'pres' : 'bord'} label="Le joueur, le soigneur et le tableau d’affichage" className="relief-plein" marge={marge(issue ? 190 : 290)} repli={<><p className="mots-note">{etat.affiche} : {etat.score}</p>{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Un cri dans la tribune ---------- */
const ESSAIS = 3;
export function CriEcran({ p, m, minute, onFin }: { p: Partie; m: MatchJoue; minute: number; onFin: (x: IssueIncident) => void }) {
  const [vise] = useState(() => viseParLeCri(p, m, minute)!), [ph, setPh] = useState<'choix' | 'cherche' | 'joueur'>('choix'), [faux, setFaux] = useState<number[]>([]), [trouve, setTrouve] = useState(false), [mots, setMots] = useState<'choix' | 'jouer' | null>(null), [signale, setSignale] = useState(false), [fin, setFin] = useState('');
  const j = p.players[vise.id]!, cote = m.result.lineups.home.starters.some((x) => x.playerId === vise.id) ? m.homeId : m.awayId, club = p.pyramid.clubs[cote]!; const [etat] = useState<EtatGradins>(() => ({ graine: graineDe(m.date), mode: 'cri', couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, moi: moiDe(p), joueur: joueurDe(p, vise.id, club.colors), maillot: [club.colors[0], club.colors[1]], coupable: 8 + graineDe(`${p.seed}${m.date}`) % 19 }));
  useEffect(() => { huees(); vibrer('contre'); }, []); const perdu = faux.length >= ESSAIS;
  const designer = (i: number | null) => { if (ph !== 'cherche' || trouve || perdu || i === null || faux.includes(i)) return; if (i === etat.coupable) { setTrouve(true); vibrer('bon'); clameur(true); } else { setFaux([...faux, i]); vibrer('rate'); } }, parler = (x: 'choix' | 'jouer') => { setMots(x); vibrer('bon'); setFin(x === 'choix' ? `${j.lastName} regarde les autres. Les vingt et un sont debout derrière lui. « On joue. »` : `${j.lastName} remet son maillot dans son short. Il ne vous regarde pas.`); };
  const corps = (
    <Cadre titre={ph === 'choix' ? 'Le match s’est arrêté' : ph === 'cherche' ? 'Qui a crié ?' : j.lastName} sous={ph === 'cherche' ? (trouve ? 'Dehors' : `${ESSAIS - faux.length} essai${ESSAIS - faux.length > 1 ? 's' : ''}`) : `${minute}e minute`} fin={fin} bouton="Reprendre le match" onFin={() => onFin({ type: 'cri', id: vise.id, anous: vise.anous, signale, trouve, mots })}>
      {ph === 'choix' ? <><h3>{insecable(`Quelqu’un a insulté ${j.lastName} pour sa couleur de peau. Tout le monde a entendu. Tout le monde regarde ses chaussures.`)}</h3><div className="entree-choix deux"><button onClick={() => { setSignale(true); setPh('cherche'); sifflet(2); if (animationsReduites()) setTrouve(true); }}><strong>Prévenir l’arbitre</strong><small>On arrête, et on cherche</small></button><button onClick={() => setFin('L’arbitre siffle. Le jeu reprend. Le silence, lui, reste.')}><strong>Laisser jouer</strong><small>Faire comme si de rien</small></button></div></>
        : ph === 'cherche' ? <><h3 role="status">{insecable(trouve ? 'C’est lui. Deux stewards, une sortie, et toute la tribune debout.' : perdu ? 'Les équipes rentrent au vestiaire. Il est parti par le parking, la capuche sur la tête.' : faux.length ? 'Pas lui. Regardez vers qui les autres se tournent.' : 'Il recommence. Ses voisins, eux, savent très bien qui c’est.')}</h3>{(trouve || perdu) && <button className="v2-primary" onClick={() => setPh('joueur')}>Aller vers {j.lastName}</button>}</>
          : <><h3>{insecable(`${j.lastName} a les mains sur les hanches. Il attend quelque chose de vous.`)}</h3><div className="entree-choix deux"><button onClick={() => parler('choix')}><strong>« C’est vous qui décidez. »</strong><small>On vous suit</small></button><button onClick={() => parler('jouer')}><strong>« Il faut finir le match. »</strong><small>L’heure tourne</small></button></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Un cri dans la tribune">
      <Scene<MondeGradins> famille="gradins" cle={JSON.stringify(etat)} creer={(u) => u.creerGradins(etat)} regler={(w) => w.regler({ ...RIEN, cherche: ph === 'cherche', faux, trouve, fini: !!fin && mots === 'choix' })} vif viser={(w, r) => designer(w.viser(r))} vue={(w) => w.vues[ph === 'cherche' ? 'large' : 'joueur']!} cleVue={ph === 'cherche' ? 'large' : 'joueur'} label="La tribune, visage par visage" className="relief-plein" marge={marge(ph === 'cherche' ? 150 : 240)} repli={<>{ph === 'cherche' && !trouve && !perdu && <button className="v2-primary" onClick={() => setTrouve(true)}>Demander aux voisins</button>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Des objets sur la pelouse ---------- */
const TEMPS_CALME = 22, TOMBES_MAX = 4, VIE = 1750;
export function CalmeEcran({ p, m, minute, onFin }: { p: Partie; m: MatchJoue; minute: number; onFin: (calme: boolean) => void }) {
  const [ph, setPh] = useState<'choix' | 'jeu' | 'calme' | 'arret'>('choix'), [debout, setDebout] = useState<{ i: number; t: number }[]>([]), [tombes, setTombes] = useState(0), [s, setS] = useState(TEMPS_CALME), vif = useRef<{ i: number; t: number }[]>([]), chutes = useRef(0);
  const [etat] = useState<EtatGradins>(() => ({ graine: graineDe(m.date), mode: 'calme', couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, moi: moiDe(p) })); useEffect(() => { huees(); vibrer('contre'); }, []);
  useEffect(() => { if (ph !== 'jeu') return; const t0 = performance.now(); let prochain = 500, n = 0; const h = setInterval(() => { const t = performance.now() - t0, tard = vif.current.filter((x) => t - x.t > VIE); if (tard.length) { chutes.current += tard.length; vibrer('rate'); setTombes(chutes.current); vif.current = vif.current.filter((x) => t - x.t <= VIE); } if (t > prochain && vif.current.length < 5) { let i = (n * 17 + 5 + Math.floor(Math.random() * 9)) % PLACES; while (vif.current.some((x) => x.i === i)) i = (i + 1) % PLACES; vif.current = [...vif.current, { i, t }]; n++; prochain = t + Math.max(620, 1500 - n * 55); } setDebout(vif.current); setS(Math.max(0, Math.ceil(TEMPS_CALME - t / 1000))); if (chutes.current >= TOMBES_MAX) { setPh('arret'); sifflet(3); } else if (t > TEMPS_CALME * 1000) { vif.current = []; setDebout([]); setPh('calme'); clameur(true); vibrer('victoire'); } }, 90); return () => clearInterval(h); }, [ph]);
  const calmer = (i: number | null) => { if (ph !== 'jeu' || i === null || !vif.current.some((x) => x.i === i)) return; vibrer('toc'); vif.current = vif.current.filter((x) => x.i !== i); setDebout(vif.current); };
  const corps = (
    <Cadre titre="Ça vole" sous={ph === 'jeu' ? `${s} s · ${tombes} sur la pelouse` : `${minute}e minute`} fin={ph === 'calme' ? '« Merci. » Quatre-vingts personnes se rassoient en même temps. Même le vendeur de frites.' : ph === 'arret' ? 'L’arbitre prend le ballon sous le bras. C’est fini pour aujourd’hui.' : ''} bouton={ph === 'arret' ? 'Rentrer au club' : 'Reprendre le match'} onFin={() => onFin(ph === 'calme')}>
      {ph === 'choix' ? <><h3>{insecable('Un gobelet sur la pelouse. Puis deux. Puis une chaussure. L’arbitre regarde sa montre, et vous.')}</h3><div className="entree-choix deux"><button onClick={() => { if (animationsReduites()) { setPh('calme'); return; } setPh('jeu'); }}><strong>Prendre le micro</strong><small>Leur parler, un par un</small></button><button onClick={() => { sifflet(3); setPh('arret'); }}><strong>On arrête là</strong><small>La fin un autre soir, sans public</small></button></div></> : <h3 role="status">Touchez ceux qui lèvent le bras, avant qu’ils ne lancent.</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Des objets sur la pelouse">
      <Scene<MondeGradins> famille="gradins" cle={JSON.stringify(etat)} creer={(u) => u.creerGradins(etat)} regler={(w) => w.regler({ ...RIEN, debout: debout.map((x) => x.i), tombes, fini: ph === 'calme' })} vif viser={(w, r) => calmer(w.viser(r))} vue={(w) => w.vues.large!} cleVue="large" label="La tribune en colère" className="relief-plein" marge={marge(ph === 'jeu' ? 120 : 240)} repli={<>{ph === 'jeu' && <button className="v2-primary" onClick={() => setPh('calme')}>Parler à tout le monde</button>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- La fin, sans public ---------- */
export function RepriseEcran({ p, onChange, onFin }: Props) {
  const [a] = useState(() => { const x = repriseDuJour(p); return x ? { ...x } : null; }), [fin, setFin] = useState(''); useEffect(() => { if (!a) onFin(); }, []); if (!a) return null;
  const n = p.pyramid.rounds[p.seriesId]![a.k]!.matches.find((x) => x[0] === p.clubId || x[1] === p.clubId)!, [etat] = useState<EtatGradins>(() => ({ graine: graineDe(a.date), mode: 'vide', couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, moi: moiDe(p) }));
  const corps = (
    <Cadre titre={`${p.pyramid.clubs[n[0]]!.short} ${a.score[0]}-${a.score[1]} ${p.pyramid.clubs[n[1]]!.short}`} sous={`${a.minute}e minute`} sortie="Plus tard" fin={fin} bouton="Ouvrir la grille aux joueurs" onFin={onFin}>
      <h3>{insecable('Onze minutes à jouer. On entend les crampons, le frigo du bar, et un pigeon.')}</h3><div className="entree-choix trois">{(Object.keys(PLANS_REPRISE) as PlanReprise[]).map((k) => <button key={k} onClick={() => { const r = choisirReprise(p, k); setFin(r.texte); vibrer('bon'); onChange(); }}><strong>{PLANS_REPRISE[k].nom}</strong><small>{PLANS_REPRISE[k].note}</small></button>)}</div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La fin du match arrêté">
      <Scene<MondeGradins> famille="gradins" cle={JSON.stringify(etat)} creer={(u) => u.creerGradins(etat)} regler={(w) => w.regler(RIEN)} vif vue={(w) => w.vues.large!} cleVue="large" label="La tribune vide" className="relief-plein" marge={marge(250)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le contrôle ---------- */
export function DopageEcran({ p, onChange, onFin }: Props) {
  const [c] = useState(() => { const x = controlePossible(p); return x ? { ...x } : null; }), [ph, setPh] = useState<'avant' | 'eau' | 'secret' | 'fini'>('avant'), [etats, setEtats] = useState<EtatBuveur[]>(['soif', 'soif', 'soif']), [dit, setDit] = useState(''), [fin, setFin] = useState(''), verres = useRef([0, 0, 0]), trop = useRef<string[]>([]), minuteries = useRef<ReturnType<typeof setTimeout>[]>([]), E = useRef(etats); E.current = etats;
  useEffect(() => { if (!c) onFin(); return () => minuteries.current.forEach(clearTimeout); }, []); const clore = (d: boolean | null) => { const r = finirControle(p, trop.current, d); setPh('fini'); setFin(r.texte); vibrer('signature'); onChange(); };
  useEffect(() => { if (ph !== 'eau' || !etats.every((x) => x === 'fait')) return; const h = setTimeout(() => { if (c?.secret) setPh('secret'); else clore(null); }, 900); return () => clearTimeout(h); }, [etats, ph]); if (!c) return null;
  const club = p.pyramid.clubs[p.clubId]!, besoin = c.joueurs.map((id) => 1 + graineDe(id + c.date) % 3), nom = (i: number) => p.players[c.joueurs[i]!]?.lastName ?? 'Lui'; const [etat] = useState<EtatControle>(() => ({ couleurs: couleurs(p), joueurs: c.joueurs.map((id) => autrui(p, id, p.players[id]?.firstName ?? 'Tom', 'player', { type: 'training', haut: club.colors[0], bas: '#2b333a' })), medecin: autrui(p, 'medecin-controle', 'Anne', 'staff', { type: 'veste', haut: '#f3f6f4', bas: '#54616a' }), moi: moiDe(p) }));
  const mettre = (i: number, x: EtatBuveur) => { E.current = E.current.map((y, k) => (k === i ? x : y)); setEtats(E.current); }, apres = (ms: number, f: () => void) => { minuteries.current.push(setTimeout(f, ms)); };
  const toucher = (i: number | null) => {
    if (ph !== 'eau' || i === null) return; const x = E.current[i]!; if (x === 'fait' || x === 'boit') return;
    if (x === 'pret') { mettre(i, 'fait'); vibrer('bon'); setDit(`${nom(i)} revient avec son flacon, très droit, comme avec un trophée.`); return; }
    if (x === 'attend') { if (!trop.current.includes(c.joueurs[i]!)) trop.current.push(c.joueurs[i]!); verres.current[i] = 0; mettre(i, 'boit'); vibrer('rate'); setDit(`Un verre de trop : trop clair, dit le médecin. ${nom(i)} recommence.`); apres(1700, () => mettre(i, 'soif')); return; }
    vibrer('toc'); const n = ++verres.current[i]!; mettre(i, 'boit'); setDit(`${nom(i)} boit.`); apres(1500, () => { if (n >= besoin[i]!) { mettre(i, 'attend'); setDit(`${nom(i)} : « Attendez… attendez… »`); apres(2300, () => { if (E.current[i] === 'attend') { mettre(i, 'pret'); vibrer('toc'); } }); } else { mettre(i, 'soif'); setDit(`${nom(i)} : « Rien. Le Sahara. »`); } });
  };
  const secret = c.secret, qui = secret ? c.joueurs.indexOf(secret.id) : -1;
  const corps = (
    <Cadre titre="Le contrôle" sous={ph === 'eau' ? `${etats.filter((x) => x === 'fait').length} flacon${etats.filter((x) => x === 'fait').length > 1 ? 's' : ''} sur 3` : 'Après le match'} sortie={ph === 'avant' ? 'Laisser le soigneur' : undefined} fin={fin} bouton="Éteindre la lumière" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable(`Le médecin a tiré trois noms : ${nom(0)}, ${nom(1)} et ${nom(2)}. Il a trois flacons, et toute la nuit.`)}</h3><button className="v2-primary" onClick={() => { if (animationsReduites()) { setEtats(['fait', 'fait', 'fait']); } setPh('eau'); }}>Ouvrir les bouteilles</button></>
        : ph === 'eau' ? <h3 role="status">{insecable(dit || 'Touchez un joueur pour lui servir un verre. Quand il lève le bras, c’est le moment.')}</h3>
          : <><h3>{insecable(secret?.quoi === 'sirop' ? `${nom(qui)}, tout bas : « Président… j’ai pris le sirop de ma fille. À la fraise. »` : `${nom(qui)}, tout bas : « Président… samedi, chez mon cousin, j’ai fait une bêtise. »`)}</h3><div className="entree-choix deux"><button onClick={() => clore(true)}><strong>Tout dire au médecin</strong><small>{secret?.quoi === 'sirop' ? 'Il l’écrira sur la feuille' : 'Il sera puni, moins longtemps'}</small></button><button onClick={() => clore(false)}><strong>Se taire</strong><small>Peut-être que rien ne se verra</small></button></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le contrôle antidopage">
      <Scene<MondeControle> famille="controle" cle={JSON.stringify(etat)} creer={(u) => u.creerControle(etat)} regler={(w) => w.regler({ etats, murmure: ph === 'secret' ? qui : null })} vif viser={(w, r) => toucher(w.viser(r))} vue={(w) => w.vues.salle!} cleVue="salle" label="Trois joueurs, un médecin, trois flacons" className="relief-plein" marge={marge(ph === 'eau' ? 150 : 230)} repli={<>{ph === 'eau' && <div className="live-places corps">{[0, 1, 2].map((i) => <button key={i} onClick={() => toucher(i)}>{nom(i)}<small>{etats[i] === 'pret' ? 'lève le bras' : etats[i] === 'fait' ? 'c’est fait' : etats[i] === 'attend' ? 'attend' : 'a soif'}</small></button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}
