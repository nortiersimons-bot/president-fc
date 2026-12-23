/** Ce qui attache un joueur : les enfants du mercredi, le logement de celui qui arrive, la rue des gens d'ici et le préparateur mental. */
import { useEffect, useRef, useState } from 'react';
import {
  aAccueillir, accueillir, assurerJeunes, coachDe, confierEnfants, equipesACoacher, INDICES_LOGEMENT, envieLogement, JEUX, joueursDuCru, jouerMercredi, LOGEMENTS, mercrediAVoir, motDe, MOTS_APPRIS, parrainsPossibles, patientsMentaux, portraitOf, prixLogement, rueAVisiter, RUE_MAX, saluerRue, seanceMentale, seanceMentalePossible, SOUFFLES, voisinDe,
  type CategorieJeunes, type JeuEnfants, type Logement, type MotAppris, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable } from '../ui.tsx';
import type { EtatAppart, MondeAppart } from './appart.ts';
import type { EtatDivan, MondeDivan } from './divan.ts';
import type { EtatMercredi, MondeMercredi } from './mercredi.ts';
import type { EtatRue, MondeRue } from './rue.ts';
import { graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';

interface Props { p: Partie; onChange: (t?: string) => void; onFin: () => void }
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [-460, 0]);
const deux = (c: readonly [string, string]): [string, string] => [c[0], c[1]];
const traits = (p: Partie, id: string) => traitsDe(portraitOf(`${p.seed}:${id}`, { kind: 'player' }));
const TAILLES: Partial<Record<CategorieJeunes, number>> = { U7: .56, U9: .64, U11: .73, U13: .83 };

/* ---------- Le mercredi ---------- */
export function MercrediEcran({ p, id: choisi, onChange, onFin }: Props & { id?: string }) {
  const [id] = useState(() => choisi ?? mercrediAVoir(p)), j = id ? p.players[id] : null, confier = !!choisi, l = equipesACoacher(p), [cat, setCat] = useState<CategorieJeunes>(() => (id ? p.racines?.coachs[id]?.cat : undefined) ?? l.find((e) => !coachDe(p, e.cat))?.cat ?? l[0]?.cat ?? 'U9'), [jeu, setJeu] = useState<JeuEnfants | null>(null), [fin, setFin] = useState(''), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!j || !l.length) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]); useEffect(() => { if (!jeu || !id) return; const t = setTimeout(() => { setFin(jouerMercredi(p, id, jeu).texte); onChange(); }, animationsReduites() ? 0 : 5200); return () => clearTimeout(t); }, [jeu]);
  if (!j || !id || !l.length) return null; const e = assurerJeunes(p).equipes.find((x) => x.cat === cat), pris = coachDe(p, cat), etat: EtatMercredi = { graine: graineDe(`${p.clubId}:${cat}`), couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), enfants: Math.min(14, e?.enfants ?? 10), taille: TAILLES[cat] ?? .7, lui: traits(p, id), moi: moiDe(p) };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>{confier ? 'Le mercredi, 14 h' : `Avec les ${cat}`}</b></div>{!fin && !jeu && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree table">
        {fin ? <><h3 role="status">{insecable(fin)}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>{confier ? 'Les laisser jouer' : 'Rendre le ballon'}</button></>
          : confier ? <><h3 role="status">{insecable(pris === id ? 'C’est déjà son équipe.' : pris ? `Aujourd’hui, c’est ${p.players[pris]!.lastName} qui s’en occupe.` : `${e?.enfants ?? 0} enfants le regardent comme s’il jouait en finale.`)}</h3><div className="live-places corps" role="tablist" aria-label="Quelle équipe">{l.map((x) => <button key={x.cat} role="tab" aria-selected={x.cat === cat} className={x.cat === cat ? 'on' : ''} onClick={() => setCat(x.cat)}>{x.cat}<small>{coachDe(p, x.cat) ? p.players[coachDe(p, x.cat)!]!.lastName : 'libre'}</small></button>)}</div><button className="v2-primary" disabled={pris === id} onClick={() => { const r = confierEnfants(p, id, cat); setFin(r.texte); onChange(); }}>Lui confier les {cat}</button></>
            : jeu ? <h3 role="status">{JEUX[jeu].nom} !</h3> : <><h3>{insecable('« Président ! On joue à quoi ? »')}</h3><div className="entree-choix trois">{(Object.keys(JEUX) as JeuEnfants[]).map((x) => <button key={x} onClick={() => setJeu(x)}><strong>{JEUX[x].nom}</strong><small>{JEUX[x].note}</small></button>)}</div></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`${j.lastName} et les enfants`}>
      <Scene<MondeMercredi> famille="mercredi" cle={JSON.stringify(etat)} creer={(u) => u.creerMercredi(etat)} regler={(m) => m.jouer(jeu, !!fin)} vif vue={(m) => m.vues[jeu === 'tirs' ? 'but' : 'pre']!} cleVue={jeu === 'tirs' ? 'but' : 'pre'} label="Le terrain des enfants" className="relief-plein" marge={marge(230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'accueil ---------- */
export function AccueilLoinEcran({ p, onChange, onFin }: Props) {
  const [id] = useState(() => aAccueillir(p)), [pas, setPas] = useState<'toit' | 'parrain' | 'mots'>('toit'), [toit, setToit] = useState<Logement>('famille'), [parrain, setParrain] = useState<string | null>(null), [mots, setMots] = useState<MotAppris[]>([]), [dit, setDit] = useState<string | null>(null), [fin, setFin] = useState(''), [refus, setRefus] = useState(''), bouton = useRef<HTMLButtonElement>(null), [amis] = useState(() => (id ? parrainsPossibles(p, id) : [])), [indice] = useState(() => (id ? INDICES_LOGEMENT[envieLogement(p, id)] : ''));
  useEffect(() => { if (!id) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]); if (!id) return null; const j = p.players[id]!, etat: EtatAppart = { graine: graineDe(id), couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), logement: toit, lui: traits(p, id), moi: moiDe(p), hote: autrui(p, `monique:${p.clubId}`, 'Monique', 'supporter', {}, 66).traits };
  const finir = (l: MotAppris[]) => { const r = accueillir(p, id, toit, parrain ?? amis[0] ?? '', l); if (!r.ok) { setRefus(r.texte); setPas('toit'); setMots([]); setDit(null); return; } setFin(r.texte); onChange(); };
  const apprendre = (m: MotAppris) => { if (mots.includes(m) || fin) return; const l = [...mots, m]; setMots(l); setDit(motDe(p, m)); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>Vient d’arriver</b></div>{!fin && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree table">
        {fin ? <><h3 role="status">{insecable(fin)}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Lui laisser les clés</button></>
          : pas === 'toit' ? <><h3 role="status">{insecable(refus || indice)}</h3><div className="entree-choix trois">{(Object.keys(LOGEMENTS) as Logement[]).map((l) => <button key={l} className={toit === l ? 'on' : ''} aria-pressed={toit === l} onClick={() => { setToit(l); setRefus(''); }}><strong>{LOGEMENTS[l].nom}</strong><small>{LOGEMENTS[l].note}, {prixLogement(p, l) ? euros(prixLogement(p, l)) : 'gratuit'}</small></button>)}</div><button className="v2-primary" onClick={() => setPas('parrain')}>Poser la valise ici</button></>
            : pas === 'parrain' ? <><h3>Qui viendra le chercher demain matin ?</h3><div className="entree-choix trois">{amis.map((a) => <button key={a} className={parrain === a ? 'on' : ''} aria-pressed={parrain === a} onClick={() => setParrain(a)}><strong>{p.players[a]!.lastName}</strong><small>{p.players[a]!.nationality === j.nationality ? 'Parle sa langue' : 'Connaît tout le monde'}</small></button>)}</div><button className="v2-primary" disabled={!parrain} onClick={() => setPas('mots')}>Les présenter</button></>
              : <><h3 role="status">{mots.length === 3 ? 'Il répète dans sa tête, les lèvres bougent.' : mots.length ? `Encore ${mots.length === 2 ? 'une phrase' : 'deux phrases'}` : 'Apprenez-lui trois phrases pour demain'}</h3>{mots.length < 3 ? <div className="phrases">{(Object.keys(MOTS_APPRIS) as MotAppris[]).map((m) => <button key={m} disabled={mots.includes(m)} onClick={() => apprendre(m)}>{motDe(p, m)}</button>)}</div> : <button className="v2-primary" onClick={() => finir(mots)}>Ça suffira pour demain</button>}</>}
      </div>
    </>
  );
  const vue = pas === 'mots' && !fin ? 'lui' : 'piece', ami = parrain ? traits(p, parrain) : null;
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Accueillir ${j.lastName}`}>
      <Scene<MondeAppart> famille="appart" cle={JSON.stringify(etat)} creer={(u) => u.creerAppart(etat)} regler={(m) => m.regler(fin ? null : dit, ami)} vif vue={(m) => m.vues[vue]!} cleVue={vue} label={LOGEMENTS[toit].nom} className="relief-plein" marge={marge(fin ? 190 : pas === 'mots' ? 330 : 280)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La rue ---------- */
export function RueEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => { if (!rueAVisiter(p)) return null; const l = joueursDuCru(p).slice(0, RUE_MAX), etat: EtatRue = { graine: graineDe(p.clubId), couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), gens: l.map((id) => ({ nom: p.players[id]!.lastName, lui: traits(p, id) })), moi: moiDe(p) }; return { l, etat }; });
  const [vus, setVus] = useState<number[]>([]), [sel, setSel] = useState<number | null>(null), [fin, setFin] = useState(''), bouton = useRef<HTMLButtonElement>(null); useEffect(() => { if (!init) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]); if (!init) return null; const { l, etat } = init, nom = (i: number) => p.players[l[i]!]!.lastName;
  const sonner = (i: number) => { setSel(i); setVus((v) => (v.includes(i) ? v : [...v, i])); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>Leur rue</strong><b>{vus.length} porte{vus.length > 1 ? 's' : ''} sur {l.length}</b></div>{!fin && !vus.length && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree table">
        {fin ? <><h3 role="status">{insecable(fin)}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Rentrer au club</button></> : (
          <>
            <h3 role="status">{insecable(sel === null ? 'Ils ont grandi ici, à dix minutes du terrain. À quelle porte sonner ?' : voisinDe(p, l[sel]!))}</h3>
            <div className="live-places corps" role="group" aria-label="Les portes">{l.map((id, i) => <button key={id} className={sel === i ? 'on' : ''} onClick={() => sonner(i)}>{nom(i)}<small>{vus.includes(i) ? 'salués' : 'sonner'}</small></button>)}</div>
            <button className="v2-primary" disabled={!vus.length} onClick={() => { setSel(null); setFin(saluerRue(p, vus.map((i) => l[i]!)).texte); onChange(); }}>Les inviter au prochain match</button>
          </>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La rue des joueurs du coin">
      <Scene<MondeRue> famille="rue" cle={JSON.stringify(etat)} creer={(u) => u.creerRue(etat)} regler={(m) => m.regler(vus, sel)} vif vue={(m) => (sel === null ? m.vues.rue! : m.vueDe(sel))} cleVue={sel === null ? 'rue' : `m${sel}`} label="La rue" className="relief-plein" marge={marge(270)} repli={corps}
        reperes={sel === null && !fin ? l.map((id, i) => ({ id, ton: 'or' as const, at: (m: MondeRue) => m.atM[i]!, label: `Sonner chez ${nom(i)}`, contenu: <span className="r"><Icone n="maison" /></span>, onClick: () => sonner(i) })) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le préparateur mental ---------- */
export function MentalEcran({ p, onChange, onFin }: Props) {
  const [l] = useState(() => (seanceMentalePossible(p) ? patientsMentaux(p) : [])), [i, setI] = useState(0), [ph, setPh] = useState<'choix' | 'souffle' | 'fin'>('choix'), [faits, setFaits] = useState<boolean[]>([]), [fin, setFin] = useState(''), monde = useRef<MondeDivan | null>(null), bouton = useRef<HTMLButtonElement>(null), id = l[i], j = id ? p.players[id] : null, m0 = p.racines?.mental;
  const bons = faits.filter(Boolean).length, finir = (n: number) => { setFin(seanceMentale(p, id!, n).texte); setPh('fin'); onChange(); };
  useEffect(() => { if (!j) onFin(); }, []); useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [ph]); useEffect(() => { if (faits.length < SOUFFLES || ph !== 'souffle') return; const t = setTimeout(() => finir(bons), 900); return () => clearTimeout(t); }, [faits.length]); if (!j || !id || !m0) return null; const etat: EtatDivan = { graine: graineDe(m0.nom), couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), lui: traits(p, id), doc: autrui(p, `mental:${m0.nom}`, m0.nom.split(' ')[0]!, 'staff') };
  const lancer = () => { if (animationsReduites()) { finir(4); return; } setFaits([]); setPh('souffle'); monde.current?.regler('souffle', 0); monde.current?.quandPasse(setFaits); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{m0.nom}</strong><b>Avec {j.lastName}</b></div>{ph === 'choix' && <button onClick={onFin}>Sortir</button>}</div>
      <div className="mots-bas entree table">
        {ph === 'fin' ? <><h3 role="status">{insecable(fin)}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Refermer la porte doucement</button></>
          : ph === 'souffle' ? <><h3>Relâchez quand la sphère touche l’anneau</h3><div className="travail-dix" role="img" aria-label={`${bons} justes`}>{Array.from({ length: SOUFFLES }, (_, k) => <i key={k} className={k < faits.length ? (faits[k] ? 'bon' : 'rate') : ''} />)}</div><button ref={bouton} className="v2-primary patron-geste" onPointerDown={(e) => { e.preventDefault(); monde.current?.souffler(); }} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); monde.current?.souffler(); } }}>Souffler</button></>
            : <><h3>{insecable(j.form <= -2 ? '« Je rate des choses que je faisais les yeux fermés. »' : j.morale < 50 ? '« Je dors mal. Le bruit du stade me suit à la maison. »' : '« Tout va bien. » Son genou bouge tout seul.')}</h3><div className="live-places corps" role="tablist" aria-label="Qui vient aujourd’hui">{l.map((x, k) => <button key={x} role="tab" aria-selected={k === i} className={k === i ? 'on' : ''} onClick={() => setI(k)}>{p.players[x]!.lastName}<small>moral {Math.round(p.players[x]!.morale)}</small></button>)}</div><button className="v2-primary" onClick={lancer}>Respirer avec lui</button></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Séance avec ${m0.nom}`}>
      <Scene<MondeDivan> famille="divan" cle={JSON.stringify(etat)} creer={(u) => u.creerDivan(etat)} regler={(m) => { monde.current = m; m.regler(ph, ph === 'fin' ? 1 : bons / SOUFFLES); }} vif vue={(m) => m.vues[ph === 'souffle' ? 'souffle' : 'piece']!} cleVue={ph === 'souffle' ? 'souffle' : 'piece'} label="La pièce sans téléphone" className="relief-plein" marge={marge(ph === 'fin' ? 190 : 250)} repli={corps}>{corps}</Scene>
    </div>
  );
}
