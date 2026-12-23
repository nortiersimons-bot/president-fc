/** Le staff, de près : l'entretien d'un entraîneur, le mur du clubhouse, la table du lundi, la dispute, le stagiaire et le cours de secours. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  accueillirStagiaire, assurerMemoire, autourDeLaTable, bureauDe, candidatsCoach, choisirStyle, coeurClub, coursPossible, demanderAuCoach, engagerSurPromesse, finirStage, lireDesaccord, LIEUX_STAGE, lundiPossible, malaiseEnCours, MASSAGES, niveau, phraseStage, posees, prixCours, prixReste, PROMESSES, QUESTIONS_COACH, QUESTIONS_MAX, refuserStagiaire, secourir, stagiaireAccueil, stagiaireFin, stylePossible, STYLES, suivreCours, tenirLundi, trancherDesaccord,
  type LieuStage, type Partie, type QuestionCoach, type StyleClub, type TraitCoach, type Tranche,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable, Stars } from '../ui.tsx';
import type { EtatEntretien, MondeEntretien } from './entretien.ts';
import type { EtatMur, MondeMur } from './mur.ts';
import type { EtatReunion, MondeReunion } from './reunion.ts';
import type { EtatSecours, MondeSecours } from './secours.ts';
import { graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';

export interface Props { p: Partie; onChange: (t?: string) => void; onFin: () => void }
export const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [-460, 0]);
const deux = (c: readonly [string, string]): [string, string] => [c[0], c[1]];
export const couleurs = (p: Partie) => deux(p.pyramid.clubs[p.clubId]!.colors);
/** Le bandeau, le panneau du bas, et le bouton de sortie quand tout est dit. */
export function Cadre({ titre, sous, sortie, fin, bouton, onFin, children }: { titre: string; sous: string; sortie?: string | undefined; fin: string; bouton: string; onFin: () => void; children: ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null); useEffect(() => { if (fin) ref.current?.focus({ preventScroll: true }); }, [fin]);
  return <><div className="mots-haut"><div><strong>{titre}</strong><b>{sous}</b></div>{!fin && sortie && <button onClick={onFin}>{sortie}</button>}</div><div className="mots-bas entree table">{fin ? <><h3 role="status">{insecable(fin)}</h3><button ref={ref} className="v2-primary" onClick={onFin}>{bouton}</button></> : children}</div></>;
}

/* ---------- Les candidats ---------- */
export function CandidatsEcran({ p, onChange, onFin }: Props) {
  const [l] = useState(() => candidatsCoach(p).slice(0, 3)), [i, setI] = useState(0), [dit, setDit] = useState(''), [phase, setPhase] = useState<'questions' | 'promesse'>('questions'), [fin, setFin] = useState<{ t: string; ok: boolean } | null>(null), [, voir] = useState(0), c = l[i];
  useEffect(() => { if (!l.length) onFin(); }, []); if (!c) return null;
  const club = p.pyramid.clubs[p.clubId]!, b = bureauDe(p), mois = Number(p.date.slice(5, 7)), faites = posees(p, c.id), reste = QUESTIONS_MAX - faites.length;
  const etat: EtatEntretien = { fort: true, lui: autrui(p, c.id, c.nom.split(' ')[0]!, 'staff'), bureau: { graine: graineDe(p.clubId) + 3, couleurs: deux(club.colors), rang: b.decor, club: club.short, plis: 1, appels: 0, trophees: Math.min(8, assurerMemoire(p).trophees.length), fanions: Math.min(5, b.fanions), photos: (p.photos ?? []).slice(-4), ...moiDe(p), nuit: mois >= 11 || mois <= 2 } };
  const poserQ = (q: QuestionCoach) => { const r = demanderAuCoach(p, c.id, q); if (r) { setDit(r); voir((n) => n + 1); onChange(); } };
  const signer = (t: TraitCoach) => { const r = engagerSurPromesse(p, c.id, t); setFin({ t: r.texte, ok: r.ok }); onChange(); };
  const vue = fin || dit ? 'reponse' : 'parler';
  const corps = (
    <Cadre titre={c.nom} sous={c.mensuel ? `${euros(c.exigence)} par mois` : 'Bénévole'} sortie="Réfléchir" fin={fin?.t ?? ''} bouton={fin?.ok ? 'Lui montrer le vestiaire' : 'Tant pis'} onFin={onFin}>
      {phase === 'promesse' ? (
        <><h3>Sur quoi vous serrez-vous la main ?</h3><div className="entree-choix horaire">{(Object.keys(PROMESSES) as TraitCoach[]).map((t) => <button key={t} onClick={() => signer(t)}><strong>{PROMESSES[t].nom}</strong><small>{PROMESSES[t].note}</small></button>)}</div><button className="v2-ghost clair" onClick={() => setPhase('questions')}>Encore une question</button></>
      ) : (
        <>
          <h3 role="status">{insecable(dit || 'Il attend votre première question.')}</h3>
          <div className="live-places corps" role="tablist" aria-label="Les candidats">{l.map((x, k) => <button key={x.id} role="tab" aria-selected={k === i} className={k === i ? 'on' : ''} onClick={() => { setI(k); setDit(''); }}>{x.nom.split(' ')[0]}<small><Stars value={3 + (x.competence - club.strength) * 0.6} /></small></button>)}</div>
          {reste > 0 ? <div className="phrases">{(Object.keys(QUESTIONS_COACH) as QuestionCoach[]).map((q) => <button key={q} className={faites.includes(q) ? 'dite' : ''} onClick={() => poserQ(q)}>{QUESTIONS_COACH[q]}</button>)}</div> : <p className="mots-note">Il regarde l’heure. Vous en savez assez.</p>}
          <button className="v2-primary" disabled={!faites.length} onClick={() => setPhase('promesse')}>Je le veux</button>
        </>
      )}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Entretien avec ${c.nom}`}>
      <Scene<MondeEntretien> famille="entretien" cle={JSON.stringify(etat)} creer={(u) => u.creerEntretien(etat)} regler={(m) => m.jouer(fin ? (fin.ok ? 'content' : 'froid') : null)} vif vue={(m) => m.vues[vue]!} cleVue={vue} label="Un candidat devant votre bureau" className="relief-plein" marge={marge(fin ? 190 : 360)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le mur ---------- */
const LIGNES: Record<StyleClub, string[]> = { offensif: ['ICI', 'ON', 'ATTAQUE'], solide: ['ICI', 'ON NE', 'LÂCHE', 'RIEN'], jeunes: ['ICI', 'ON FAIT', 'GRANDIR'] };
const COUCHES = 6;
export function MurEcran({ p, onChange, onFin }: Props) {
  const [possible] = useState(() => stylePossible(p)), [x, setX] = useState<StyleClub>(() => p.vieStaff?.style?.choix ?? 'offensif'), [n, setN] = useState(0), [fin, setFin] = useState(''), club = p.pyramid.clubs[p.clubId]!;
  useEffect(() => { if (!possible) onFin(); }, []); useEffect(() => { if (n < COUCHES || fin) return; const t = setTimeout(() => { setFin(choisirStyle(p, x).texte); onChange(); }, animationsReduites() ? 0 : 1300); return () => clearTimeout(t); }, [n]); if (!possible) return null;
  const etat: EtatMur = { graine: graineDe(p.clubId), couleurs: deux(club.colors), club: club.short, mots: LIGNES[x], moi: moiDe(p) }, peindre = () => setN((k) => (animationsReduites() ? COUCHES : Math.min(COUCHES, k + 1)));
  const corps = (
    <Cadre titre="Le mur du clubhouse" sous="Pour toute la saison" sortie={n ? undefined : 'Plus tard'} fin={fin} bouton="Rendre l’échelle" onFin={onFin}>
      <h3 role="status">{n ? 'La peinture coule un peu. Continuez.' : 'Qu’est-ce que les gens liront en arrivant ?'}</h3>
      {!n && <div className="entree-choix trois">{(Object.keys(STYLES) as StyleClub[]).map((s) => <button key={s} className={x === s ? 'on' : ''} aria-pressed={x === s} onClick={() => setX(s)}><strong>{STYLES[s].nom}</strong><small>{STYLES[s].note}</small></button>)}</div>}
      <button className="v2-primary patron-geste" disabled={n >= COUCHES} onClick={peindre}>{n ? 'Un coup de rouleau' : 'Tremper le rouleau'}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Peindre la phrase du club">
      <Scene<MondeMur> famille="mur" cle={JSON.stringify(etat)} creer={(u) => u.creerMur(etat)} regler={(m) => m.regler(fin ? 1 : n / COUCHES)} vif vue={(m) => m.vues[fin ? 'fini' : 'mur']!} cleVue={fin ? 'fini' : 'mur'} label={STYLES[x].mur} className="relief-plein" marge={marge(fin ? 190 : n ? 200 : 260)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le lundi ---------- */
export function LundiEcran({ p, onChange, onFin }: Props) {
  const [l] = useState(() => (lundiPossible(p) ? autourDeLaTable(p) : [])), [sel, setSel] = useState<number | null>(null), [vus, setVus] = useState<string[]>([]), [fin, setFin] = useState(''); useEffect(() => { if (!l.length) onFin(); }, []);
  const [etat] = useState<EtatReunion>(() => ({ graine: graineDe(p.date), couleurs: couleurs(p), pro: niveau(p) <= 3, mode: 'lundi', gens: l.map((q) => autrui(p, q.id, q.nom.split(' ')[0]!, 'staff')), moi: moiDe(p), mot: 'Cette semaine' })); if (!l.length) return null;
  const parler = (i: number) => { setSel(i); setVus((v) => (v.includes(l[i]!.id) ? v : [...v, l[i]!.id])); }, q = sel === null ? null : l[sel]!;
  const corps = (
    <Cadre titre={q ? q.nom : 'Lundi, 19 h'} sous={q ? q.titre : `${l.length} autour de la table`} sortie="Sans moi" fin={fin} bouton="Éteindre la lumière" onFin={onFin}>
      <h3 role="status">{insecable(q ? q.phrase : 'Le café est servi. Qui commence ?')}</h3>
      <div className="live-places corps" role="group" aria-label="Donner la parole">{l.map((x, i) => <button key={x.id} className={sel === i ? 'on' : ''} onClick={() => parler(i)}>{x.nom.split(' ').slice(1).join(' ') || x.nom}<small>{vus.includes(x.id) ? 'entendu' : 'à écouter'}</small></button>)}</div>
      <button className="v2-primary" disabled={!q} onClick={() => { setFin(tenirLundi(p, q!.id, vus).texte); setSel(null); onChange(); }}>{q ? 'On commence par ça' : 'Écoutez-les d’abord'}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La réunion du lundi">
      <Scene<MondeReunion> famille="reunion" cle={JSON.stringify(etat)} creer={(u) => u.creerReunion(etat)} regler={(m) => m.regler(sel, fin ? 2 : null)} vif vue={(m) => (sel === null ? m.vues.table! : m.vueDe(sel))} cleVue={sel === null ? 'table' : `g${sel}`} label="La table du lundi" className="relief-plein" marge={marge(fin ? 190 : 250)} repli={corps}
        reperes={sel === null && !fin ? l.map((x, i) => ({ id: x.id, ton: 'or' as const, at: (m: MondeReunion) => m.atM[i]!, label: `Écouter ${x.nom}`, contenu: <span className="r"><Icone n="chant" /></span>, onClick: () => parler(i) })) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- La dispute ---------- */
export function DisputeEcran({ p, onChange, onFin }: Props) {
  const [d] = useState(() => lireDesaccord(p)), [parle, setParle] = useState(0), [entendu, setEntendu] = useState(false), [fin, setFin] = useState<{ t: string; x: Tranche } | null>(null); useEffect(() => { if (!d) onFin(); }, []);
  const [etat] = useState<EtatReunion | null>(() => d && { graine: graineDe(d.idCoach), couleurs: couleurs(p), pro: niveau(p) <= 3, mode: 'dispute', gens: [autrui(p, d.idCoach, d.nomCoach.split(' ')[0]!, 'staff', { type: 'training', haut: couleurs(p)[0] }), autrui(p, d.idAutre, d.nomAutre.split(' ')[0]!, 'staff')], moi: moiDe(p), mot: 'Dimanche' }); if (!d || !etat) return null;
  const trancher = (x: Tranche) => { setFin({ t: trancherDesaccord(p, x).texte, x }); onChange(); }, nom = parle ? d.nomAutre : d.nomCoach;
  const corps = (
    <Cadre titre={nom} sous={parle ? 'En face' : 'Entraîneur'} sortie="Qu’ils s’arrangent" fin={fin?.t ?? ''} bouton="Reprendre un café" onFin={onFin}>
      <h3 role="status">{insecable(parle ? d.autre : d.coach)}</h3>
      {entendu ? <div className="entree-choix trois">{(['coach', 'milieu', 'autre'] as Tranche[]).map((x) => <button key={x} onClick={() => trancher(x)}><strong>{d.choix[x]}</strong><small>{x === 'milieu' ? 'Couper la poire' : (x === 'coach' ? d.nomCoach : d.nomAutre).split(' ').slice(1).join(' ')}</small></button>)}</div> : null}
      {entendu ? <button className="v2-ghost clair" onClick={() => setParle(parle ? 0 : 1)}>Réécouter {parle ? d.nomCoach : d.nomAutre}</button> : <button className="v2-primary" onClick={() => { setParle(1); setEntendu(true); }}>Et vous, {d.nomAutre.split(' ')[0]} ?</button>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Deux avis autour de la table">
      <Scene<MondeReunion> famille="reunion" cle={JSON.stringify(etat)} creer={(u) => u.creerReunion(etat)} regler={(m) => m.regler(fin ? null : parle, fin ? (fin.x === 'coach' ? 0 : fin.x === 'autre' ? 1 : 2) : null)} vif vue={(m) => (fin ? m.vues.table! : m.vueDe(parle))} cleVue={fin ? 'table' : `d${parle}`} label="La dispute" className="relief-plein" marge={marge(fin ? 190 : 280)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le stagiaire ---------- */
export function StageEcran({ p, onChange, onFin }: Props) {
  const [depart] = useState(() => !!stagiaireFin(p)), [s] = useState(() => stagiaireFin(p) ?? stagiaireAccueil(p)), [fin, setFin] = useState(''); useEffect(() => { if (!s) onFin(); }, []);
  const [etat] = useState<EtatReunion | null>(() => s && { graine: graineDe(s.id), couleurs: couleurs(p), pro: niveau(p) <= 3, mode: 'stage', gens: [autrui(p, s.id, s.nom.split(' ')[0]!, 'staff', { type: 'pull', haut: '#d9c48f' }, 21)], moi: moiDe(p), mot: depart ? 'Merci !' : 'Bienvenue' }); if (!s || !etat) return null;
  const garder = (x: boolean) => { setFin(finirStage(p, x).texte); onChange(); };
  const corps = (
    <Cadre titre={s.nom} sous={depart ? 'Dernier jour' : 'Premier jour'} sortie="Plus tard" fin={fin} bouton={depart ? 'Lui serrer la main' : 'Lui faire visiter'} onFin={onFin}>
      {depart ? <><h3>{insecable('« C’est mon dernier jour. J’ai rangé. Deux fois. »')}</h3><div className="entree-choix horaire"><button onClick={() => garder(true)}><strong>Restez</strong><small>{euros(prixReste(p))} par mois</small></button><button onClick={() => garder(false)}><strong>Bonne route</strong><small>Avec une lettre signée</small></button></div></>
        : <><h3 role="status">{insecable(phraseStage(s))}</h3><div className="entree-choix trois">{(Object.keys(LIEUX_STAGE) as LieuStage[]).map((x) => <button key={x} onClick={() => { setFin(accueillirStagiaire(p, x).texte); onChange(); }}><strong>{LIEUX_STAGE[x].nom}</strong><small>{LIEUX_STAGE[x].note}</small></button>)}</div><button className="v2-ghost clair" onClick={() => { refuserStagiaire(p); onChange(); onFin(); }}>Pas cette année</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Accueillir ${s.nom}`}>
      <Scene<MondeReunion> famille="reunion" cle={JSON.stringify(etat)} creer={(u) => u.creerReunion(etat)} regler={(m) => m.regler(0, fin ? 2 : null)} vif vue={(m) => m.vues.table!} cleVue="table" label="Le stagiaire et sa caisse" className="relief-plein" marge={marge(fin ? 190 : 270)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les gestes qui sauvent ---------- */
export function SecoursEcran({ p, onChange, onFin }: Props) {
  const [vrai] = useState(() => malaiseEnCours(p)), [ok] = useState(() => malaiseEnCours(p) || coursPossible(p)), [ph, setPh] = useState<'avant' | 'rythme' | 'fin'>('avant'), [faits, setFaits] = useState<boolean[]>([]), [fin, setFin] = useState(''), monde = useRef<MondeSecours | null>(null), bons = faits.filter(Boolean).length;
  const finir = (q: number) => { setFin((vrai ? secourir(p, q) : suivreCours(p, q)).texte); setPh('fin'); onChange(); };
  useEffect(() => { if (!ok) onFin(); }, []); useEffect(() => { if (faits.length < MASSAGES || ph !== 'rythme') return; const t = setTimeout(() => finir(bons / MASSAGES), 700); return () => clearTimeout(t); }, [faits.length]);
  const [etat] = useState<EtatSecours>(() => ({ graine: graineDe(p.date), couleurs: couleurs(p), cours: !vrai, appareil: !!coeurClub(p)?.appareil, lui: autrui(p, `malaise:${p.date}`, 'Roger', 'supporter', {}, 62), moi: moiDe(p) })); if (!ok) return null;
  const lancer = () => { if (animationsReduites()) { finir(0.8); return; } setFaits([]); setPh('rythme'); monde.current?.regler('rythme'); monde.current?.quandPasse(setFaits); };
  const corps = (
    <Cadre titre={vrai ? 'En tribune' : 'Le cours du soir'} sous={vrai ? 'L’ambulance est en route' : 'Douze voisins'} sortie={ph === 'avant' && !vrai ? 'Plus tard' : undefined} fin={fin} bouton={vrai ? 'S’asseoir un instant' : 'Ranger le mannequin'} onFin={onFin}>
      {ph === 'rythme' ? <><h3>Poussez quand le cœur se remplit</h3><div className="travail-dix secours" role="img" aria-label={`${bons} en rythme`}>{Array.from({ length: MASSAGES }, (_, k) => <i key={k} className={k < faits.length ? (faits[k] ? 'bon' : 'rate') : ''} />)}</div><button className="v2-primary patron-geste" autoFocus onPointerDown={(e) => { e.preventDefault(); monde.current?.pousser(); }} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); monde.current?.pousser(); } }}>Pousser</button></>
        : <><h3>{vrai ? 'Un homme est tombé sur les marches. Les gens s’écartent.' : insecable('« Fort, et en rythme. Comme une chanson que vous aimez. »')}</h3><button className="v2-primary patron-geste" onClick={lancer}>{vrai ? 'S’agenouiller près de lui' : `Commencer, ${euros(prixCours(p))} pour le groupe`}</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={vrai ? 'Porter secours' : 'Le cours de secours'}>
      <Scene<MondeSecours> famille="secours" cle={JSON.stringify(etat)} creer={(u) => u.creerSecours(etat)} regler={(m) => { monde.current = m; m.regler(ph); }} vif vue={(m) => m.vues[ph === 'rythme' ? 'pres' : 'large']!} cleVue={ph === 'rythme' ? 'pres' : 'large'} label={vrai ? 'La tribune' : 'Le cours de secours'} className="relief-plein" marge={marge(fin ? 190 : 220)} repli={corps}>{corps}</Scene>
    </div>
  );
}
