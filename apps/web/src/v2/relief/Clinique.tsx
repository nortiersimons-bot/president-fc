/** Le corps des joueurs : la visite médicale, l'hôpital, le retour d'un blessé, les gardiens et le dernier match. */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  adieuDuJour, ADIEUX, ageDe, alHopital, annoncerGardiens, arretsSurDix, assurerMemoire, assurerVie, avisKine, CADEAUX, conclureVisite, deciderRetour, direAdieu, essayerRetour, examiner, EXAMENS_MAX, ESSAIS_MAX, enPro, EXERCICES, faiblesseVue, gardiensDuClub, hierarchie, LISTE_ZONES, membre, monEffectif, MOTS_HOPITAL, numeroDe,
  ouvrirVisite, portraitOf, prixAdieu, quiRevient, visiterHopital, ZONES, type Adieu, type Cadeau, type Exercice, type MotHopital, type Partie, type ZoneCorps,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable, POSTES } from '../ui.tsx';
import type { EtatAdieu, MondeAdieu } from './adieu.ts';
import type { EtatCabinet, MondeCabinet } from './cabinet.ts';
import type { EtatChambre, MondeChambre } from './chambre.ts';
import type { EtatExercice, MondeExercice } from './exercice.ts';
import { graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';

interface Props { p: Partie; onChange: (t?: string) => void; onFin: () => void }
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [-460, 0]);
const deux = (c: readonly [string, string]): [string, string] => [c[0], c[1]];
const traits = (p: Partie, id: string) => traitsDe(portraitOf(`${p.seed}:${id}`, { kind: 'player' }));

/* ---------- La visite médicale ---------- */
export function VisiteMedicaleEcran({ p, id, onChange, onFin }: Props & { id: string }) {
  const [init] = useState(() => { const j = p.players[id], r = ouvrirVisite(p, id); if (!j || !r.ok) return null; const club = p.pyramid.clubs[p.clubId]!; const etat: EtatCabinet = { graine: graineDe(p.clubId), couleurs: deux(club.colors), pro: enPro(p), lui: traits(p, id), doc: autrui(p, `docteur:${p.clubId}`, 'Dominique', 'staff').traits, moi: moiDe(p) }; return { j, etat }; });
  const [zone, setZone] = useState<ZoneCorps | null>(null), [fin, setFin] = useState(''), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!init) onFin(); else onChange(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]);
  if (!init) return null;
  const { j, etat } = init, v = p.clinique?.visites[id], vues = v?.vues ?? [], x = zone ? examiner(p, id, zone) : null, trouve = faiblesseVue(p, id), reste = EXAMENS_MAX - vues.length, voir = (z: ZoneCorps) => { if (fin || !examiner(p, id, z)) return; setZone(z); onChange(); }, conclure = (c: 'signer' | 'rabais' | 'renoncer') => { const r = conclureVisite(p, id, c); setFin(r.texte); onChange(); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>{ageDe(j, p.date)} ans</b></div>{!fin && <button onClick={onFin}>Sortir</button>}</div>
      <div className="mots-bas entree table">
        <h3 role="status">{insecable(fin || (x && zone ? x.texte : 'Le docteur a le temps de regarder trois endroits.'))}</h3>
        {fin ? <button ref={bouton} className="v2-primary" onClick={onFin}>Quitter le cabinet</button> : (
          <>
            <div className="live-places corps" role="group" aria-label="Que regarder ?">{LISTE_ZONES.map((z) => <button key={z} className={zone === z ? 'on' : ''} disabled={!vues.includes(z) && reste <= 0} onClick={() => voir(z)}>{ZONES[z].nom}<small>{vues.includes(z) ? (trouve === z ? 'fragile' : 'solide') : 'à voir'}</small></button>)}</div>
            {vues.length > 0 && <div className="tuyau-choix">{trouve && !v?.fini && <button onClick={() => conclure('rabais')}>Montrer la radio et baisser le prix</button>}<button onClick={() => conclure('signer')}>{trouve ? 'Continuer quand même' : 'C’est bon pour moi'}</button>{trouve && <button onClick={() => conclure('renoncer')}>Renoncer à lui</button>}</div>}
          </>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Visite médicale de ${j.lastName}`}>
      <Scene<MondeCabinet> famille="cabinet" cle={JSON.stringify(etat)} creer={(u) => u.creerCabinet(etat)} regler={(m) => m.montrer(zone, !!x?.fragile)} vif vue={(m) => m.vues[zone && !fin ? 'film' : 'salle']!} cleVue={zone && !fin ? 'film' : 'salle'} label="Le cabinet du docteur" className="relief-plein" marge={marge(fin ? 190 : trouve ? 350 : vues.length ? 250 : 180)} repli={corps}
        reperes={!zone && !fin ? LISTE_ZONES.map((z) => ({ id: z, ton: 'or' as const, at: (m: MondeCabinet) => m.at[z]!, label: `Examiner : ${ZONES[z].nom.toLowerCase()}`, contenu: <span className="r"><Icone n="loupe" /></span>, onClick: () => voir(z) })) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- À l'hôpital ---------- */
export function HopitalEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => { const id = alHopital(p), j = id ? p.players[id] : null; if (!id || !j) return null; const mois = Number(p.date.slice(5, 7)); const etat: EtatChambre = { graine: graineDe(id), couleurs: deux(p.pyramid.clubs[p.clubId]!.colors), numero: numeroDe(p, id), nom: j.lastName, soir: mois >= 10 || mois <= 3, lui: traits(p, id), moi: moiDe(p) }; return { id, j, etat, semaines: Math.round(j.injuryDays / 7) }; });
  const [don, setDon] = useState<Cadeau | null>(null), [fin, setFin] = useState<{ t: string; m: number } | null>(null), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!init) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]);
  if (!init) return null; const { id, j, etat } = init;
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>Absent {init.semaines} semaines</b></div>{!fin && <button onClick={onFin}>Repasser demain</button>}</div>
      <div className="mots-bas entree table">
        {fin ? <><h3 role="status">{insecable(fin.t)}</h3><div className="zone-bilan"><span>Moral <b>+ {fin.m}</b></span></div><button ref={bouton} className="v2-primary" onClick={onFin}>Le laisser dormir</button></>
          : !don ? <><h3>Il fait semblant de regarder la télévision. Qu’avez-vous apporté ?</h3><div className="entree-choix trois">{(Object.keys(CADEAUX) as Cadeau[]).map((c) => <button key={c} onClick={() => setDon(c)}><strong>{CADEAUX[c].nom}</strong><small>{CADEAUX[c].note}</small></button>)}</div></>
            : <><h3 role="status">{insecable(CADEAUX[don].mot)}</h3><div className="tuyau-choix">{(Object.keys(MOTS_HOPITAL) as MotHopital[]).map((m) => <button key={m} onClick={() => { const r = visiterHopital(p, id, don, m); setFin({ t: r.texte, m: r.moral }); onChange(); }}>« {MOTS_HOPITAL[m]} »</button>)}</div></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`À l’hôpital, avec ${j.lastName}`}>
      <Scene<MondeChambre> famille="chambre" cle={JSON.stringify(etat)} creer={(u) => u.creerChambre(etat)} regler={(m) => m.regler(don, !!fin)} vif vue={(m) => m.vues[fin ? 'visage' : 'chambre']!} cleVue={fin ? 'visage' : 'chambre'} label="La chambre d’hôpital" className="relief-plein" marge={marge(don && !fin ? 300 : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Dix gestes, l'un après l'autre ---------- */
function useDix(cle: string, n: number | null) {
  const [faits, setFaits] = useState<boolean[]>([]), fixe = animationsReduites(); useEffect(() => setFaits([]), [cle]);
  const dit = useCallback((k: number, f: boolean[]) => setFaits((v) => (animationsReduites() || (k > 0 && v.length === 10) ? v : f)), []);
  const vus = n !== null && (fixe || faits.length === 10) ? n : null, points = <div className="travail-dix" role="img" aria-label={n === null ? 'Aucun essai' : `${n} réussis sur 10`}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={n === null ? '' : fixe ? (i < n ? 'bon' : 'rate') : i < faits.length ? (faits[i] ? 'bon' : 'rate') : ''} />)}<b>{vus === null ? '…' : `${vus}/10`}</b></div>;
  return { dit, points };
}
const terrain = (p: Partie, id: string, ex: Exercice): EtatExercice => { const club = p.pyramid.clubs[p.clubId]!, coach = portraitOf(`${p.seed}:${membre(p, 'entraineur')?.id ?? 'coach'}`, { kind: 'staff' }); return { graine: graineDe(`${id}:${ex}`), ex, couleurs: deux(club.colors), club: club.short, lui: autrui(p, id, p.players[id]!.lastName, 'player', { type: 'joueur', haut: club.colors[0], bas: club.colors[1] }), coach: { peau: coach.skin, cheveux: coach.hairColor } }; };

/* ---------- Le retour d'un blessé ---------- */
export function RetourEcran({ p, onChange, onFin }: Props) {
  const [id] = useState(() => quiRevient(p)), j = id ? p.players[id]! : null, gardien = j?.position === 'GK', essais: Exercice[] = gardien ? ['arrets', 'placement', 'centres'] : ['sprints', 'duels', 'tirs'];
  const [ex, setEx] = useState<Exercice | null>(() => (id ? ((p.clinique?.suivis[id]?.tests?.at(-1) as Exercice | undefined) ?? null) : null)), [fin, setFin] = useState(''), [avis] = useState(() => (id ? avisKine(p, id) : '')), [jours] = useState(j?.injuryDays ?? 0), n = id && ex && !fin ? essayerRetour(p, id, ex) : null, { dit, points } = useDix(ex ?? '', n), bouton = useRef<HTMLButtonElement>(null);
  const garde = useRefNombre(n); useEffect(() => { if (!id) onFin(); }, []); useEffect(() => { if (fin) bouton.current?.focus({ preventScroll: true }); }, [fin]);
  if (!id || !j) return null; const faits = p.clinique?.suivis[id]?.tests ?? [], etat = terrain(p, id, ex ?? essais[0]!);
  const essayer = (x: Exercice) => { if (essayerRetour(p, id, x) === null) return; setEx(x); onChange(); }, decider = (x: 'vite' | 'reserve') => { setFin(deciderRetour(p, id, x).texte); onChange(); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>Encore {jours} jours</b></div>{!fin && <button onClick={onFin}>Laisser faire le temps</button>}</div>
      <div className="mots-bas entree travail">
        {fin ? <><h3 role="status">{insecable(fin)}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Quitter le terrain</button></> : (
          <>
            <h3>{ex ? insecable(`Le kiné : ${avis}`) : 'Il jure qu’il est prêt. Faites-lui faire deux essais.'}</h3>
            {ex && points}
            <div className="entree-choix trois" role="group" aria-label="Les essais">{essais.map((x) => <button key={x} className={ex === x ? 'on' : ''} disabled={!faits.includes(x) && faits.length >= ESSAIS_MAX} onClick={() => essayer(x)}><strong>{EXERCICES[x].nom}</strong></button>)}</div>
            <div className="entree-choix horaire"><button onClick={() => decider('vite')}><strong>Il joue tout de suite</strong><small>À ses risques, et aux vôtres</small></button><button onClick={() => decider('reserve')}><strong>D’abord la réserve</strong><small>Quatre jours de plus, sans risque</small></button></div>
          </>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots" role="dialog" aria-modal="true" aria-label={`Le retour de ${j.lastName}`}>
      <Scene<MondeExercice> famille="exercice" cle={JSON.stringify(etat)} creer={(u) => u.creerExercice(etat)} regler={(m) => m.regler(n ?? garde ?? 7, dit)} vue={(m) => m.vues.geste!} cleVue={ex ?? ''} vif label={`${j.lastName} fait ses essais`} className="relief-plein" marge={marge(fin ? 190 : 330)} repli={corps}>{corps}</Scene>
    </div>
  );
}
const useRefNombre = (n: number | null): number | null => { const r = useRef<number | null>(null); if (n !== null) r.current = n; return r.current; };

/* ---------- Les gardiens ---------- */
export function GardiensEcran({ p, onChange, onFin }: Props) {
  const l = gardiensDuClub(p), h = hierarchie(p), [sel, setSel] = useState(l[0] ?? ''), [un, setUn] = useState(h?.un ?? l[0] ?? ''), [coupe, setCoupe] = useState(h?.coupe ?? l[1] ?? l[0] ?? ''), [mot, setMot] = useState(''), n = sel ? arretsSurDix(p, sel) : 0, { dit, points } = useDix(sel, n);
  useEffect(() => { if (!l.length) onFin(); }, []); if (!sel) return null; const j = p.players[sel]!, etat = terrain(p, sel, 'arrets'), nom = (x: string) => p.players[x]!.lastName;
  const corps = (
    <>
      <div className="mots-haut"><div><strong>Les gardiens</strong></div><button onClick={onFin}>Fermer</button></div>
      <div className="mots-bas entree travail">
        {mot && <p className="panne-mot" role="status">{insecable(mot)}</p>}
        <div className="live-places" role="tablist" aria-label="Gardien à regarder">{l.map((x) => <button key={x} role="tab" aria-selected={sel === x} className={sel === x ? 'on' : ''} onClick={() => setSel(x)}>{nom(x)}<small>{ageDe(p.players[x]!, p.date)} ans</small></button>)}</div>
        {points}
        <div className="entree-choix horaire"><button className={un === sel ? 'on' : ''} aria-pressed={un === sel} onClick={() => setUn(sel)}><strong>Le championnat</strong><small>{un === sel ? 'À lui' : `Pour l’instant, ${nom(un)}`}</small></button><button className={coupe === sel ? 'on' : ''} aria-pressed={coupe === sel} onClick={() => setCoupe(sel)}><strong>La coupe</strong><small>{coupe === sel ? 'À lui' : `Pour l’instant, ${nom(coupe)}`}</small></button></div>
        <button className="v2-primary" disabled={!!h && h.un === un && h.coupe === coupe} onClick={() => { setMot(annoncerGardiens(p, un, coupe).texte); onChange(); }}>{h && h.un === un && h.coupe === coupe ? 'C’est annoncé' : 'L’annoncer au vestiaire'}</button>
      </div>
    </>
  );
  return (
    <div className="relief-balade mots" role="dialog" aria-modal="true" aria-label="Les gardiens">
      <Scene<MondeExercice> famille="exercice" cle={JSON.stringify(etat)} creer={(u) => u.creerExercice(etat)} regler={(m) => m.regler(n, dit)} vue={(m) => m.vues.geste!} cleVue={sel} vif label={`${j.firstName} ${j.lastName} dans le but`} className="relief-plein" marge={marge(mot ? 390 : 320)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le dernier match ---------- */
export function AdieuEcran({ p, onChange, onFin }: Props) {
  const [init] = useState(() => {
    const id = adieuDuJour(p), j = id ? p.players[id] : null; if (!id || !j) return null; const club = p.pyramid.clubs[p.clubId]!, m = assurerMemoire(p).joueurs[id], niv = p.pyramid.series[p.seriesId]!.level;
    const etat: EtatAdieu = { graine: graineDe(id), couleurs: deux(club.colors), club: club.short, nom: j.lastName, numero: numeroDe(p, id), pro: enPro(p), public: niv <= 2 ? .9 : niv <= 5 ? .7 : .55, lui: traits(p, id), moi: moiDe(p), joueurs: monEffectif(p).filter((x) => x.id !== id).slice(0, 10).map((x) => { const t = portraitOf(`${p.seed}:${x.id}`, { kind: 'player' }); return { peau: t.skin, cheveux: t.hairColor }; }) }; return { id, j, etat, m };
  });
  const [don, setDon] = useState<Adieu | null>(null), [fin, setFin] = useState(''), [refus, setRefus] = useState(''), monde = useRef<MondeAdieu | null>(null), bouton = useRef<HTMLButtonElement>(null), fait = useRef(false);
  useEffect(() => { if (!init) onFin(); }, []); useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [don, fin]);
  const finir = useCallback((d: Adieu) => { if (!init || fait.current) return; fait.current = true; const r = direAdieu(p, init.id, d, monde.current?.bravos() ?? .5); setFin(r.texte || ADIEUX[d].mot); onChange(); }, []);
  useEffect(() => { if (!don) return; const t = setTimeout(() => finir(don), animationsReduites() ? 0 : 14_000); return () => clearTimeout(t); }, [don]);
  if (!init) return null; const { j, etat, m } = init, phase = fin ? 'fin' : don ? 'marche' : 'attente', vue = fin ? (don === 'tour' ? 'tour' : 'fin') : don ? 'marche' : 'allee';
  const choisir = (d: Adieu) => { if (assurerVie(p).caisse < prixAdieu(p, d)) { setRefus('La caisse ne suit pas.'); return; } setDon(d); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>{m && m.matchs > 0 ? `${m.matchs} match${m.matchs > 1 ? 's' : ''}${m.buts ? `, ${m.buts} but${m.buts > 1 ? 's' : ''}` : ''}` : POSTES[j.position]}</b></div>{!don && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree table">
        {fin ? <><h3 role="status">{insecable(fin)}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Une dernière poignée de main</button></>
          : don ? <><h3 role="status">Il avance. Personne ne s’assoit.</h3><button ref={bouton} className="v2-primary applaudir" onClick={() => monde.current?.taper()}>Applaudir</button><button className="passer" onClick={() => finir(don)}>Passer</button></>
            : <><h3>C’est son dernier match ici. Que lui offrez-vous ?</h3>{refus && <p className="panne-mot" role="status">{refus}</p>}<div className="entree-choix trois">{(Object.keys(ADIEUX) as Adieu[]).map((d) => <button key={d} onClick={() => choisir(d)}><strong>{ADIEUX[d].nom}</strong><small>{prixAdieu(p, d) ? euros(prixAdieu(p, d)) : ADIEUX[d].note}</small></button>)}</div></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`Le dernier match de ${j.lastName}`}>
      <Scene<MondeAdieu> famille="adieu" cle={JSON.stringify(etat)} creer={(u) => u.creerAdieu(etat)} regler={(x) => { monde.current = x; x.regler(don, phase); if (don) x.quandArrive(() => finir(don)); }} vif vue={(x) => x.vues[vue]!} cleVue={vue} label="La haie d’honneur devant la tribune" className="relief-plein" marge={marge(fin ? 200 : 220)} repli={corps}>{corps}</Scene>
    </div>
  );
}
