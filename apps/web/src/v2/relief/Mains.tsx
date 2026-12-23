/** Le président met la main à la pâte : la pompe à bière, la ronde du soir, le terrain à dégager, le kicker et le chien. */
import { useEffect, useRef, useState } from 'react';
import {
  aKicker, assurerBuvette, attraperChien, brasDeblai, chienDehors, chienPropose, deblaiPossible, enPro, finirRonde, jouerKicker, kickerPossible, MISES_KICKER, noterVerre, NOMS_CHIEN, OUBLIS, OUBLIS_SOIR, oublisDuSoir, pompePossible, repondreChien, rivauxKicker, robeChien, rondePossible, sauverMatch, servirAuBar, SEUIL_DEBLAI, VERRES_SOIR,
  type MiseKicker, type OubliSoir, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { Card, insecable } from '../ui.tsx';
import { vibrer } from '../vibration.ts';
import type { EtatBabyfoot, MondeBabyfoot } from './babyfoot.ts';
import type { EtatChien, MondeChien } from './chien.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatRaclette, MondeRaclette } from './raclette.ts';
import { Scene } from './Relief.tsx';
import type { EtatRonde, MondeRonde } from './ronde.ts';
import type { EtatTirage, MondeTirage } from './tirage.ts';

/* ---------- La pompe ---------- */
const VERRE = { biere: 0, mousse: 0, coule: false, depuis: 0, calme: 0, deborde: false, t: 0 };
export function PompeEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => pompePossible(p)), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [notes, setNotes] = useState<number[]>([]), [dit, setDit] = useState(''), [fin, setFin] = useState(''), [conf, setConf] = useState<string[]>([]), [k, setK] = useState(0);
  const v = useRef({ ...VERRE }), monde = useRef<MondeTirage | null>(null), n = useRef<number[]>([]), jauge = useRef<HTMLElement>(null); useEffect(() => { if (!ok) onFin(); }, []);
  const finir = (l: number[]) => { const r = servirAuBar(p, l); setPh('fini'); setConf(r.confidences); setFin(r.texte); onChange(); };
  const servir = () => { const q = v.current, note = noterVerre(q.biere, q.mousse); vibrer(note >= .8 ? 'bon' : note ? 'toc' : 'rate'); setDit(note === 0 ? 'Tout est sur le comptoir. Et sur vos chaussures.' : note >= .9 ? '« Ça, c’est un verre. »' : note >= .8 ? '« Santé, président ! »' : q.biere + q.mousse < .85 ? '« Il a rétréci, votre verre ? »' : '« Je voulais une bière, pas une mousse à raser. »'); n.current = [...n.current, note]; setNotes(n.current); v.current = { ...VERRE, t: q.t }; if (n.current.length >= VERRES_SOIR) finir(n.current); };
  useEffect(() => {
    if (ph !== 'jeu') return; let vu = performance.now(), id = 0;
    const pas = (now: number) => { const dt = Math.min(.05, (now - vu) / 1000), q = v.current, vite = 1 + n.current.length * .09; vu = now; id = requestAnimationFrame(pas);
      if (q.coule) { q.depuis += dt; q.calme = 0; q.biere += dt * .36 * vite; q.mousse += dt * (q.depuis < .5 ? .15 : .06) * vite; } else if (q.biere) { q.calme += dt; q.mousse = Math.max(q.biere > .1 ? .05 : 0, q.mousse - dt * .012); }
      if (q.biere + q.mousse > 1.03 && !q.deborde) { q.deborde = true; q.coule = false; q.calme = -.35; vibrer('rate'); }
      monde.current?.regler({ biere: q.biere, mousse: q.mousse, coule: q.coule, servis: n.current, deborde: q.deborde }); if (jauge.current) jauge.current.style.width = `${Math.min(100, (q.biere + q.mousse) * 97)}%`;
      if (!q.coule && q.calme > .75 && q.biere + q.mousse > .5) servir(); };
    id = requestAnimationFrame(pas); return () => cancelAnimationFrame(id);
  }, [ph]); if (!ok) return null;
  const ouvrir = (x: boolean) => { const q = v.current; if (ph !== 'jeu' || q.deborde) return; if (x && !q.coule) q.depuis = 0; q.coule = x; }, etat: EtatTirage = { graine: graineDe(p.clubId + p.date), couleurs: couleurs(p) }, bons = notes.filter((x) => x >= .8).length;
  const corps = (
    <Cadre titre={ph === 'fini' ? 'La soirée' : 'Derrière la pompe'} sous={ph === 'avant' ? `${VERRES_SOIR} assoiffés` : `${bons} bien servi${bons > 1 ? 's' : ''} sur ${notes.length}`} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={conf.length > k ? '' : fin} bouton="Rendre le tablier" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable('Vendredi, vingt et une heures. Josiane vous tend son tablier : « À vous. »')}</h3><p className="mots-note">Restez appuyé pour tirer, lâchez au bord du verre.</p><button className="v2-primary" onClick={() => { if (animationsReduites()) finir([1, .9, .8, .9, .5, .9]); else setPh('jeu'); }}>Nouer le tablier</button></>
        : ph === 'jeu' ? <><h3 role="status">{insecable(dit || 'Ils vous regardent tous. Surtout le verre.')}</h3><div className="barre-tonte" aria-hidden="true"><i ref={jauge} style={{ width: 0 }} /></div><button className="v2-primary patron-geste" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ouvrir(true); }} onPointerUp={() => ouvrir(false)} onPointerCancel={() => ouvrir(false)} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); ouvrir(true); } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); ouvrir(false); } }}>Tirer</button></>
          : <><h3 role="status">{insecable(conf[k] ?? '')}</h3><button className="v2-primary" onClick={() => setK(k + 1)}>{k + 1 < conf.length ? 'Tendre l’autre oreille' : 'Essuyer le comptoir'}</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Servir au bar">
      <Scene<MondeTirage> famille="tirage" cle={JSON.stringify(etat)} creer={(u) => u.creerTirage(etat)} regler={(m) => { monde.current = m; if (ph !== 'jeu') m.regler({ biere: 0, mousse: 0, coule: false, servis: notes, deborde: false }); }} vif vue={(m) => m.vues.pompe!} cleVue="pompe" label="La pompe, un verre, et la file" className="relief-plein" marge={marge(ph === 'jeu' ? 230 : 200)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La ronde ---------- */
const TEMPS_RONDE = 35;
export function RondeEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => rondePossible(p)), [l] = useState(() => oublisDuSoir(p)), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [regles, setRegles] = useState<OubliSoir[]>([]), [s, setS] = useState(TEMPS_RONDE), [dit, setDit] = useState(''), [fin, setFin] = useState(''), dernier = useRef(regles); dernier.current = regles;
  useEffect(() => { if (!ok) onFin(); }, []); const finir = () => { const r = finirRonde(p, dernier.current); setPh('fini'); setFin(r.texte); onChange(); };
  useEffect(() => { if (ph !== 'jeu' || animationsReduites()) return; const t0 = performance.now(), t = setInterval(() => { const r = Math.max(0, Math.ceil(TEMPS_RONDE - (performance.now() - t0) / 1000)); setS(r); if (!r) { clearInterval(t); finir(); } }, 250); return () => clearInterval(t); }, [ph]);
  useEffect(() => { if (ph !== 'jeu' || regles.length < OUBLIS_SOIR) return; const t = setTimeout(finir, 1100); return () => clearTimeout(t); }, [regles.length]); if (!ok) return null;
  const toucher = (x: OubliSoir | null) => { if (ph !== 'jeu' || !x || regles.includes(x)) return; if (l.includes(x)) { vibrer('bon'); setRegles([...regles, x]); setDit(OUBLIS[x].regle); } else setDit('Ici, tout est en ordre.'); }, etat: EtatRonde = { graine: graineDe(p.clubId), couleurs: couleurs(p), oublis: l };
  const corps = (
    <Cadre titre="La ronde du soir" sous={ph === 'avant' ? 'Vingt-trois heures' : `${regles.length} sur ${OUBLIS_SOIR}${ph === 'jeu' && !animationsReduites() ? ` · ${s} s` : ''}`} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Tourner la clé" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable('Tout le monde est parti. Presque tout est éteint.')}</h3><p className="mots-note">Glissez le doigt pour éclairer, touchez ce qui cloche.</p><button className="v2-primary" onClick={() => setPh('jeu')}>Allumer la lampe</button></>
        : <><h3 role="status">{insecable(dit || 'Écoutez. Quelque chose goutte, ou ronronne.')}</h3><button className="v2-ghost clair" disabled={ph !== 'jeu' || regles.length >= OUBLIS_SOIR} onClick={finir}>C’est bon, on ferme</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La ronde du soir">
      <Scene<MondeRonde> famille="ronde" cle={JSON.stringify(etat)} creer={(u) => u.creerRonde(etat)} regler={(m) => m.regler({ regles, fini: ph === 'fini' })} vif glisser={(m, x, z) => { if (ph === 'jeu') m.eclairer(x, z); }} viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues.nuit!} cleVue="nuit" label="Le club dans le noir" className="relief-plein" marge={marge(190)} repli={<>{ph === 'jeu' && <div className="live-places corps">{(Object.keys(OUBLIS) as OubliSoir[]).map((x) => <button key={x} onClick={() => toucher(x)}>{l.includes(x) && !regles.includes(x) ? OUBLIS[x].nom : `${OUBLIS[x].nom.split(' ').slice(0, 2).join(' ')} : en ordre`}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le terrain à dégager ---------- */
const TEMPS_DEBLAI = 40;
export function DeblaiEcran({ p, onChange, onFin }: Props) {
  const [d] = useState(() => deblaiPossible(p)), [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [part, setPart] = useState(0), [s, setS] = useState(TEMPS_DEBLAI), [fin, setFin] = useState(''), monde = useRef<MondeRaclette | null>(null), [bras] = useState(() => brasDeblai(p)); useEffect(() => { if (!d) onFin(); }, []);
  const finir = (x: number) => { const r = sauverMatch(p, x); setPart(x); setPh('fini'); vibrer(x >= SEUIL_DEBLAI ? 'victoire' : 'rate'); setTimeout(() => setFin(r.texte), animationsReduites() ? 0 : 1700); onChange(); };
  useEffect(() => { if (ph !== 'jeu') return; let vu = performance.now(), passe = 0; const t = setInterval(() => { const n = performance.now(); passe += Math.min(260, n - vu); vu = n; const r = Math.max(0, TEMPS_DEBLAI - passe / 1000), q = monde.current?.part() ?? 0; setS(Math.ceil(r)); setPart(q); if (!r || q > .93) { clearInterval(t); finir(q); } }, 200); return () => clearInterval(t); }, [ph]); if (!d) return null;
  const neige = d.type === 'neige', etat: EtatRaclette = { graine: graineDe(p.clubId + d.jour), couleurs: couleurs(p), type: d.type, bras, moi: moiDe(p) };
  const corps = (
    <Cadre titre={neige ? 'Vingt centimètres' : 'Le terrain flotte'} sous={ph === 'jeu' ? `${s} s` : ph === 'avant' ? 'Le match est remis' : `Dégagé à ${Math.round(part * 100)} %`} sortie={ph === 'avant' ? 'Laisser remis' : undefined} fin={fin} bouton={part >= SEUIL_DEBLAI ? 'Chercher des chaussettes sèches' : 'Rentrer au chaud'} onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable(`L’inspecteur repasse à l’aube. ${bras > 1 ? `${bras} bénévoles attendent` : 'Un bénévole attend'} avec ${neige ? 'des pelles' : 'des raclettes'}.`)}</h3><p className="mots-note">Glissez le doigt pour pousser {neige ? 'la neige' : 'l’eau'} hors des lignes.</p><button className="v2-primary" onClick={() => { if (animationsReduites()) finir(.8); else setPh('jeu'); }}>{neige ? 'Prendre une pelle' : 'Prendre une raclette'}</button></>
        : <><h3 role="status">{ph === 'fini' ? 'Il pose le ballon à hauteur d’épaule. Il lâche.' : part < .25 ? 'Poussez vers le bord, pas vers le milieu.' : part < SEUIL_DEBLAI ? 'On revoit du vert.' : 'Ça jouerait déjà.'}</h3><div className="barre-tonte" role="progressbar" aria-valuenow={Math.round(part * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${part * 100}%` }} /></div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Dégager le terrain">
      <Scene<MondeRaclette> famille="raclette" cle={JSON.stringify(etat)} creer={(u) => u.creerRaclette(etat)} regler={(m) => { monde.current = m; m.regler({ actif: ph === 'jeu', fini: ph === 'fini' ? part >= SEUIL_DEBLAI : null }); }} vif glisser={(m, x, z, q) => m.aller(x, z, q)} vue={(m) => m.vues.haut!} cleVue="haut" label={neige ? 'Le terrain sous la neige' : 'Le terrain sous l’eau'} className="relief-plein" marge={marge(ph === 'avant' ? 210 : 160)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le kicker ---------- */
const BUTS = 3;
export function KickerEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => kickerPossible(p)), [l] = useState(() => rivauxKicker(p)), [mise, setMise] = useState<MiseKicker>('tournee'), [ph, setPh] = useState<'avant' | 'jeu' | 'entre' | 'fini'>('avant'), [i, setI] = useState(0), [score, setScore] = useState<[number, number]>([0, 0]), [fin, setFin] = useState(''), monde = useRef<MondeBabyfoot | null>(null), sc = useRef<[number, number]>([0, 0]), joue = useRef(false);
  useEffect(() => { if (!ok) onFin(); }, []); if (!ok) return null; const x = l[i]!, finir = (n: number) => { const r = jouerKicker(p, n, mise); setPh('fini'); setFin(r.texte); vibrer(n === 3 ? 'victoire' : 'toc'); onChange(); };
  const but = (qui: 0 | 1) => { if (!joue.current) return; const s: [number, number] = [...sc.current]; s[qui]++; sc.current = s; setScore(s); vibrer(qui ? 'contre' : 'but'); if (s[qui] < BUTS) return; joue.current = false; if (qui) setTimeout(() => finir(i), 900); else if (i === 2) setTimeout(() => finir(3), 900); else setPh('entre'); };
  const lancer = (k: number) => { if (animationsReduites()) { finir(2); return; } sc.current = [0, 0]; setScore([0, 0]); setI(k); joue.current = true; setPh('jeu'); }, etat: EtatBabyfoot = { graine: graineDe(p.clubId + p.date) + i, couleurs: couleurs(p), rouge: '#d8d2c2', rival: autrui(p, x.id ?? `kicker:${x.nom}`, x.nom.split(' ')[0]!, x.id ? 'player' : 'supporter', x.id ? { type: 'training', haut: couleurs(p)[0] } : {}), force: x.force };
  const corps = (
    <Cadre titre={ph === 'avant' ? 'Le tournoi de kicker' : x.nom} sous={ph === 'avant' ? 'Trois adversaires' : `${score[0]} - ${score[1]}`} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Remettre sa veste" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable(`${l[2]!.nom} n’a jamais perdu ici. Qu’est-ce qu’on joue ?`)}</h3><div className="entree-choix deux">{(Object.keys(MISES_KICKER) as MiseKicker[]).map((k) => <button key={k} className={mise === k ? 'on' : ''} aria-pressed={mise === k} onClick={() => setMise(k)}><strong>{MISES_KICKER[k].nom}</strong><small>{MISES_KICKER[k].note}</small></button>)}</div><p className="mots-note">Glissez le doigt : vos barres suivent. Trois buts pour passer.</p><button className="v2-primary" onClick={() => lancer(0)}>Cracher dans ses mains</button></>
        : ph === 'entre' ? <><h3 role="status">{insecable(i ? `Il ne reste que ${l[2]!.nom}. Le bar s’est rapproché.` : `Un de moins. ${l[1]!.nom} retrousse ses manches.`)}</h3><button className="v2-primary" onClick={() => lancer(i + 1)}>Au suivant</button></>
          : <><h3 role="status">{score[0] === score[1] ? (score[0] ? 'Égalité. Plus personne ne boit.' : 'La balle est lancée.') : score[0] > score[1] ? 'Vous menez. Ils font semblant de rire.' : '« On vous laisse une chance, président. »'}</h3></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le tournoi de kicker">
      <Scene<MondeBabyfoot> famille="babyfoot" cle={JSON.stringify(etat)} creer={(u) => u.creerBabyfoot(etat)} regler={(m) => { monde.current = m; m.regler({ joue: ph === 'jeu' && joue.current, score, quand: but }); }} vif glisser={(m, a) => m.glisser(a)} vue={(m) => m.vues.table!} cleVue="table" label="La table de kicker" className="relief-plein" marge={marge(ph === 'jeu' ? 110 : ph === 'avant' ? 290 : 180)} repli={ph === 'jeu' ? <button className="v2-primary" onClick={() => finir(1)}>Jouer la partie</button> : corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le chien ---------- */
const TEMPS_CHIEN = 40, SAUCISSES = 6;
export function ChienEcran(x: Props) { const [m] = useState(() => (chienPropose(x.p) ? 'parking' : chienDehors(x.p) ? 'terrain' : null)); useEffect(() => { if (!m) x.onFin(); }, []); return m === 'parking' ? <Adopter {...x} /> : m ? <Attraper {...x} /> : null; }
function Adopter({ p, onChange, onFin }: Props) {
  const [nom, setNom] = useState<string>(NOMS_CHIEN[0]), [fin, setFin] = useState(''), [garde, setGarde] = useState(false), etat: EtatChien = { graine: graineDe(p.clubId), couleurs: couleurs(p), robe: robeChien(p), collier: garde, mode: 'parking', moi: moiDe(p) }, dire = (x: string | null) => { setGarde(!!x); setFin(repondreChien(p, x).texte); onChange(); };
  const corps = (
    <Cadre titre="Sans collier" sous="Devant la buvette" sortie="Plus tard" fin={fin} bouton={garde ? 'Lui lancer un ballon' : 'Rentrer'} onFin={onFin}>
      <h3>{insecable('Il est là depuis trois jours. Il a déjà mangé deux saucisses et une chaussette.')}</h3><div className="entree-choix deux">{NOMS_CHIEN.map((k) => <button key={k} className={nom === k ? 'on' : ''} aria-pressed={nom === k} onClick={() => setNom(k)}><strong>{k}</strong></button>)}</div><button className="v2-primary" onClick={() => dire(nom)}>« Viens, {nom} »</button><button className="v2-ghost clair" onClick={() => dire(null)}>Lui trouver une famille</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le chien du parking">
      <Scene<MondeChien> famille="chien" cle={JSON.stringify(etat)} creer={(u) => u.creerChien(etat)} regler={(m) => m.regler({ joue: false, adopte: garde, quand: null })} vif vue={(m) => m.vues.parking!} cleVue="parking" label="Un chien assis devant la buvette" className="relief-plein" marge={marge(fin ? 190 : 310)} repli={corps}>{corps}</Scene>
    </div>
  );
}
function Attraper({ p, onChange, onFin }: Props) {
  const c = p.mains!.chien!, [ph, setPh] = useState<'avant' | 'jeu' | 'fini'>('avant'), [n, setN] = useState(SAUCISSES), [s, setS] = useState(TEMPS_CHIEN), [fin, setFin] = useState(''), etat: EtatChien = { graine: graineDe(p.clubId + p.date), couleurs: couleurs(p), robe: c.robe, collier: true, mode: 'terrain', moi: moiDe(p) }, clos = useRef(false);
  const finir = (x: boolean) => { if (clos.current) return; clos.current = true; const r = attraperChien(p, x); vibrer(x ? 'victoire' : 'toc'); setPh('fini'); setFin(r.texte); onChange(); };
  useEffect(() => { if (ph !== 'jeu') return; const t0 = performance.now(), t = setInterval(() => { const r = Math.max(0, Math.ceil(TEMPS_CHIEN - (performance.now() - t0) / 1000)); setS(r); if (!r) { clearInterval(t); finir(false); } }, 250); return () => clearInterval(t); }, [ph]);
  const corps = (
    <Cadre titre={`${c.nom} est sur le terrain`} sous={ph === 'jeu' ? `${n} saucisse${n > 1 ? 's' : ''} · ${s} s` : 'Il a le ballon'} sortie={ph === 'avant' ? 'Il rentrera' : undefined} fin={fin} bouton="Saluer la tribune" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable('L’arbitre regarde sa montre. La tribune, elle, a choisi son camp.')}</h3><p className="mots-note">Touchez le terrain pour lancer une saucisse : il s’arrête, vous l’attrapez.</p><button className="v2-primary" onClick={() => { if (animationsReduites()) finir(true); else setPh('jeu'); }}>Prendre les saucisses</button></> : <h3 role="status">{n === SAUCISSES ? 'Lancez près de lui, et pas trop loin de vous.' : n ? 'Il a senti quelque chose.' : 'Plus de saucisse. Il le sait.'}</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Rattraper ${c.nom}`}>
      <Scene<MondeChien> famille="chien" cle={JSON.stringify(etat)} creer={(u) => u.creerChien(etat)} regler={(m) => m.regler({ joue: ph === 'jeu', adopte: true, quand: () => finir(true) })} vif toucher={(m, a, b) => { if (ph === 'jeu' && n > 0 && m.lancer(a, b)) { setN(n - 1); vibrer('toc'); } }} vue={(m) => m.vues.haut!} cleVue="haut" label="Le chien court avec le ballon" className="relief-plein" marge={marge(ph === 'jeu' ? 120 : 200)} repli={ph === 'jeu' ? <button className="v2-primary" onClick={() => finir(true)}>L’appeler</button> : corps}>{corps}</Scene>
    </div>
  );
}

/** Ce que le président fait de ses mains, et ce que ça a donné. */
export function MainsCarte({ p }: { p: Partie }) {
  if (enPro(p)) return null; const m = p.mains, c = m?.confidences?.at(-1), pils = assurerBuvette(p).stock.pils, gardee = m?.fermee && p.date <= m.fermee;
  return (
    <Card title="De vos mains">
      <ul className="v2-ecoles">
        {deblaiPossible(p) && <li><div><strong>Le terrain à dégager</strong><small>Le match de demain peut encore se jouer</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'deblai' })}>Y aller</button></li>}
        <li><div><strong>La pompe à bière</strong><small>{insecable(pompePossible(p) ? 'Ce soir, on vous tend le tablier' : c ? c.texte : pils < VERRES_SOIR ? 'Il n’y a plus de pils en cave' : 'Le vendredi soir, une semaine sur deux')}</small></div><button className="v2-ghost" disabled={!pompePossible(p)} onClick={() => allerA({ quoi: 'pompe' })}>Servir</button></li>
        <li><div><strong>La ronde du soir</strong><small>{insecable(`${m?.economise ? `${euros(m.economise)} de factures en moins` : m?.economies ? `${euros(m.economies)} de moins le mois prochain` : 'Éteindre, fermer, écouter'}${gardee ? '. La porte du fond est barrée' : ''}`)}</small></div><button className="v2-ghost" disabled={!rondePossible(p)} onClick={() => allerA({ quoi: 'ronde' })}>{rondePossible(p) ? 'Faire le tour' : 'C’est fait'}</button></li>
        <li><div><strong>Le tournoi de kicker</strong><small>{insecable(!aKicker(p) ? 'Il faut d’abord un kicker dans la salle' : m?.kicker ? `Champion en titre : ${m.kicker.tenant === 'Vous' ? 'vous' : m.kicker.tenant}${m.kicker.titres ? `. ${m.kicker.titres} titre${m.kicker.titres > 1 ? 's' : ''} pour vous` : ''}` : 'La table vous attend')}</small></div><button className="v2-ghost" disabled={aKicker(p) && !kickerPossible(p)} onClick={() => allerA({ quoi: aKicker(p) ? 'kicker' : 'salle' })}>{!aKicker(p) ? 'La salle' : kickerPossible(p) ? 'Jouer' : 'Le mois prochain'}</button></li>
        {(m?.chien || chienPropose(p)) && <li><div><strong>{m?.chien?.nom ?? 'Un chien sans collier'}</strong><small>{insecable(!m?.chien ? 'Devant la buvette, depuis trois jours' : m.chien.fugues ? `${m.chien.fugues} entrée${m.chien.fugues > 1 ? 's' : ''} sur le terrain, toutes applaudies` : 'Dort dans le rond central, aboie la nuit')}</small></div><button className="v2-ghost" disabled={!!m?.chien && !chienDehors(p)} onClick={() => allerA({ quoi: 'chien' })}>{chienPropose(p) ? 'Aller voir' : chienDehors(p) ? 'L’attraper' : 'Il dort'}</button></li>}
      </ul>
    </Card>
  );
}
