/** Les jeunes hors du terrain : le tournoi de Pâques, les voitures lavées pour le payer, les devoirs du jeudi, la charte des parents et le sport-études. */
import { useEffect, useRef, useState } from 'react';
import {
  accepterTournoi, ageGamin, assurerGamins, catGamin, departTournoi, DESTINATIONS, ECOLES_SECONDAIRES, etudesNegociables, grilleEcole, incidentParent, invitationPaques, JOURS_ECOLE, jeudiDevoirs, jugerHoraire, lavagePossible, niveau, PARTS_PARENTS, passerDevoirs, passerLavage, passerTournoi, portraitOf, PRIX_LAVAGE, prixEtudes, prixTournoi, programmeTournoi, questionsDevoirs, QUESTIONS_DEVOIRS, REGLES_PARENTS, REGLES_PARENTS_MAX, resteAReunir, sanctionnerParent, SANCTIONS_PARENT, SEANCES_ETUDES, signerEtudes, signerParents, voyagePrevu, VOYAGEURS,
  type DestinationPaques, type EcoleSecondaire, type GesteRoute, type GesteSoir, type Partie, type RegleParents, type SanctionParent,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable } from '../ui.tsx';
import type { EtatBarriere, MondeBarriere } from './barriere.ts';
import type { EtatDevoirs, MondeDevoirs } from './devoirs.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import { visageGamin } from './Gamins.tsx';
import type { EtatHoraires, MondeHoraires } from './horaires.ts';
import type { EtatLavage, MondeLavage } from './lavage.ts';
import { Icone, Scene } from './Relief.tsx';
import type { EtapeTournoi, EtatTournoi, MondeTournoi } from './tournoi.ts';

const coiffer = <T extends { traits: ReturnType<typeof traitsDe> }>(q: T, femme: boolean): T => femme ? { ...q, traits: { ...q.traits, barbe: 'aucune', coiffure: 'long' } } : q;
const petit = (p: Partie, cle: string, fille: boolean) => ({ ...traitsDe(portraitOf(`${p.seed}:${cle}`, { kind: 'supporter', age: 17, ...(fille ? { femme: true } : {}) })), barbe: 'aucune' as const, ...(fille ? { coiffure: (graineDe(cle) % 2 ? 'long' : 'chignon') as 'long' | 'chignon' } : {}) });
const tailleAge = (age: number) => Math.min(1, .52 + (Math.max(5, age) - 5) * .038), TAILLE_CAT: Record<string, number> = { U11: .73, U13: .81, U15: .89 };

/* ---------- L'invitation de Pâques ---------- */
const etatTournoi = (p: Partie, ville: string, cat: string, petits: EtatTournoi['petits']): EtatTournoi => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, ville, taille: TAILLE_CAT[cat] ?? .81, petits, moi: moiDe(p) });
const bande = (p: Partie, tetes: { prenom: string; fille: boolean; gamin?: string }[] = []) => Array.from({ length: 6 }, (_, i) => { const t = tetes[i], g = t?.gamin ? assurerGamins(p).liste.find((x) => x.id === t.gamin) : null; return g ? visageGamin(p, g) : petit(p, `voyage:${t?.prenom ?? i}`, t ? t.fille : i % 3 === 1); });
export function VoyageEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => invitationPaques(p)), [ou, setOu] = useState<DestinationPaques>('allemagne'), [part, setPart] = useState<number>(60), [pas, setPas] = useState<'ou' | 'part'>('ou'), [fin, setFin] = useState(''), [petits] = useState(() => bande(p)); useEffect(() => { if (!ok) onFin(); }, []); if (!ok) return null;
  const prix = prixTournoi(ou), reste = Math.max(0, prix - part * VOYAGEURS), etat = etatTournoi(p, DESTINATIONS[ou].villes[0]!, 'U13', petits), oui = () => { setFin(accepterTournoi(p, ou, part).texte); onChange(); }, non = () => { accepterTournoi(p, null); onChange(); onFin(); };
  const corps = (
    <Cadre titre="Un tournoi à Pâques" sous={euros(prix)} sortie="J’y réfléchis" fin={fin} bouton="Trouver l’argent, maintenant" onFin={onFin}>
      {pas === 'ou' ? <><h3>{insecable('Trois jours, seize équipes, un car. Les petits ont déjà choisi leur place.')}</h3><div className="entree-choix trois">{(Object.keys(DESTINATIONS) as DestinationPaques[]).map((k) => <button key={k} className={ou === k ? 'on' : ''} aria-pressed={ou === k} onClick={() => setOu(k)}><strong>{DESTINATIONS[k].nom}</strong><small>{DESTINATIONS[k].note}</small></button>)}</div><button className="v2-primary" onClick={() => setPas('part')}>{insecable(`Partir pour ${euros(prix)}`)}</button><button className="v2-ghost clair" onClick={non}>Pas cette année</button></>
        : <><h3>{insecable('Que demande-t-on aux parents, par enfant ?')}</h3><div className="entree-choix trois">{PARTS_PARENTS.map((x) => <button key={x} className={part === x ? 'on' : ''} aria-pressed={part === x} onClick={() => setPart(x)}><strong>{x ? insecable(euros(x)) : 'Rien'}</strong><small>{x === 0 ? 'Le club s’arrange' : x === 60 ? 'Comme partout' : 'Certains feront la grimace'}</small></button>)}</div><p className="mots-note">{insecable(`Il restera ${euros(reste)} à réunir : lavage de voitures, tombola, puis la caisse.`)}</p><button className="v2-primary" onClick={oui}>Inscrire l’équipe</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’invitation au tournoi de Pâques">
      <Scene<MondeTournoi> famille="tournoi" cle={JSON.stringify(etat)} creer={(u) => u.creerTournoi(etat)} regler={(m) => m.regler({ etape: 'route', geste: !!fin, qui: null, but: false, coupe: false })} vif vue={(m) => m.vues.route!} cleVue="route" label="Le car, et quatorze enfants dedans" className="relief-plein" marge={marge(fin ? 190 : 290)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le lavage de voitures ---------- */
const TEMPS_LAVAGE = 30, SPOTS = 5, NOMS_TACHES = ['L’aile', 'La portière', 'Le pare-chocs', 'Le toit', 'Le capot'];
export function LavageEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => lavagePossible(p)), [cat] = useState(() => voyagePrevu(p)?.cat ?? 'U13'), [ph, setPh] = useState<'pret' | 'lave' | 'fini'>('pret'), [n, setN] = useState(0), [f, setF] = useState<boolean[]>([]), [s, setS] = useState(TEMPS_LAVAGE), [fin, setFin] = useState(''), compte = useRef(0); useEffect(() => { if (!ok) onFin(); }, []);
  const finir = () => { setPh('fini'); setFin(passerLavage(p, compte.current).texte); onChange(); };
  useEffect(() => { if (ph !== 'lave') return; const t0 = performance.now(), t = setInterval(() => { const q = Math.max(0, Math.ceil(TEMPS_LAVAGE - (performance.now() - t0) / 1000)); setS(q); if (!q) { clearInterval(t); finir(); } }, 200); return () => clearInterval(t); }, [ph]);
  useEffect(() => { if (f.filter(Boolean).length < SPOTS) return; compte.current++; const t = setTimeout(() => { setN((x) => x + 1); setF([]); }, 320); return () => clearTimeout(t); }, [f]);
  if (!ok) return null; const etat: EtatLavage = { graine: graineDe(p.clubId), couleurs: couleurs(p), taille: TAILLE_CAT[cat] ?? .81, ou: 'PÂQUES À VÉLO OU EN CAR ?', moi: moiDe(p) }, frotter = (i: number) => { if (ph === 'lave') setF((x) => { const y = [...x]; y[i] = true; return y; }); }, lancer = () => { if (animationsReduites()) { compte.current = 8; finir(); } else setPh('lave'); };
  const corps = (
    <Cadre titre="Lavage de voitures" sous={ph === 'pret' ? insecable(`${euros(PRIX_LAVAGE)} la voiture`)! : insecable(`${n} lavée${n > 1 ? 's' : ''}, ${euros(n * PRIX_LAVAGE)}`)!} sortie={ph === 'pret' ? 'Plus tard' : undefined} fin={fin} bouton="Vider les seaux" onFin={onFin}>
      {ph === 'pret' ? <><h3>{insecable(`Il manque ${euros(resteAReunir(p))}. La file arrive jusqu’au rond-point.`)}</h3><button className="v2-primary" onClick={lancer}>Retrousser ses manches</button></>
        : <><h3 role="timer">{s} s</h3><p className="mots-note">Touchez chaque tache. Plus une seule, et la suivante avance.</p></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le lavage de voitures">
      <Scene<MondeLavage> famille="lavage" cle={JSON.stringify(etat)} creer={(u) => u.creerLavage(etat)} regler={(m) => m.regler({ n, faites: f, phase: ph })} vif vue={(m) => m.vues.file!} cleVue="file" label="Une voiture sale, des enfants, de la mousse" className="relief-plein" marge={marge(190)} repli={corps}
        reperes={ph === 'lave' ? Array.from({ length: SPOTS }, (_, i) => i).filter((i) => !f[i]).map((i) => ({ id: `t${i}`, ton: 'or' as const, at: (m: MondeLavage) => m.tachesA[i]!, label: `Frotter : ${NOMS_TACHES[i]}`, contenu: <span className="r"><Icone n="eponge" /></span>, onClick: () => frotter(i) })) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les trois jours ---------- */
const ROUTE: Record<GesteRoute, [string, string]> = { arret: ['Arrêter le car', 'De l’air, tout de suite'], sac: ['Tendre un sac', 'Au bon moment'], chanter: ['Lancer une chanson', 'Et la finir'] }, SOIR: Record<GesteSoir, [string, string]> = { telephone: ['Appeler la maison', 'Deux minutes, pas plus'], histoire: ['Raconter une histoire', 'Avec une fin heureuse'], chocolat: ['Un chocolat chaud', 'Pour toute la tente'] };
export function TournoiEcran({ p, onChange, onFin }: Props) {
  const [x] = useState(() => (departTournoi(p) ? { ...programmeTournoi(p), cat: voyagePrevu(p)!.cat, reste: resteAReunir(p) } : null)), [etape, setEtape] = useState<EtapeTournoi>('route'), [route, setRoute] = useState<GesteRoute | null>(null), [soir, setSoir] = useState<GesteSoir | null>(null), [k, setK] = useState(0), [qui, setQui] = useState<number | null>(null), [r, setR] = useState<{ but: boolean; rang: number; texte: string } | null>(null), [refus, setRefus] = useState(''), [petits] = useState(() => (x ? bande(p, x.tireurs) : [])); useEffect(() => { if (!x) onFin(); }, []);
  useEffect(() => { if (etape !== 'matchs' || !x) return; if (k >= x.matchs.length) return; const t = setTimeout(() => setK(k + 1), animationsReduites() ? 0 : 1700); return () => clearTimeout(t); }, [etape, k]); useEffect(() => { if (etape !== 'tir') return; const t = setTimeout(() => setEtape('fin'), animationsReduites() ? 0 : 3600); return () => clearTimeout(t); }, [etape]);
  if (!x) return null; const etat = etatTournoi(p, x.ville, x.cat, petits), tirer = (i: number) => { const f = passerTournoi(p, route ?? 'sac', soir ?? 'histoire', i); if (!f.ok) { setRefus(f.texte); return; } setR({ but: !!f.but, rang: f.rang!, texte: f.texte }); setQui(i); setEtape('tir'); onChange(); }, vue = etape === 'route' ? 'route' : etape === 'soir' ? 'soir' : etape === 'fin' ? 'fin' : 'but', jour = etape === 'route' ? 'Vendredi' : etape === 'soir' ? 'Samedi soir' : 'Dimanche';
  const corps = (
    <Cadre titre={`Les ${x.cat} à ${x.ville}`} sous={etape === 'fin' && r ? `${r.rang === 1 ? '1ers' : `${r.rang}es`} sur 16` : jour} sortie={etape === 'route' && !route ? 'Plus tard' : undefined} fin={etape === 'fin' && r ? r.texte : ''} bouton={r?.rang === 1 ? 'Attacher la coupe' : 'Compter les enfants, deux fois'} onFin={onFin}>
      {etape === 'route' ? (route ? <><h3 role="status">{route === x.route.bon ? 'Le bon réflexe. Le chauffeur klaxonne deux fois.' : 'On a connu mieux. On a aussi ouvert les fenêtres.'}</h3><button className="v2-primary" onClick={() => setEtape('soir')}>Arriver enfin</button></> : <><h3>{insecable(x.route.dit)}</h3>{x.reste > 0 && <p className="mots-note">{insecable(`La caisse du club complète : ${euros(x.reste)}`)}</p>}<div className="entree-choix trois">{(Object.keys(ROUTE) as GesteRoute[]).map((g) => <button key={g} onClick={() => setRoute(g)}><strong>{ROUTE[g][0]}</strong><small>{ROUTE[g][1]}</small></button>)}</div></>)
        : etape === 'soir' ? (soir ? <><h3 role="status">{soir === x.soir.bon ? 'Dix minutes plus tard, tout le monde dort. Vous, non.' : 'Ça va un peu mieux. La tente d’à côté s’y met.'}</h3><button className="v2-primary" onClick={() => setEtape('matchs')}>Dormir quatre heures</button></> : <><h3>{insecable(x.soir.dit)}</h3><div className="entree-choix trois">{(Object.keys(SOIR) as GesteSoir[]).map((g) => <button key={g} onClick={() => setSoir(g)}><strong>{SOIR[g][0]}</strong><small>{SOIR[g][1]}</small></button>)}</div></>)
          : etape === 'matchs' ? <><h3 role="status">{k < x.matchs.length ? `Contre ${x.matchs[k]!.adv}…` : 'Le dernier match finit aux penaltys.'}</h3><div className="entree-choix trois tournoi-scores">{x.matchs.map((m, i) => <span key={m.adv} className={i < k ? (m.pour > m.contre ? 'g' : m.pour < m.contre ? 'p' : '') : ''}><strong>{i < k ? `${m.pour} - ${m.contre}` : '·'}</strong><small>{m.adv}</small></span>)}</div><button className="v2-primary" disabled={k < x.matchs.length} onClick={() => setEtape('tireur')}>Choisir qui tire</button></>
            : etape === 'tireur' ? <><h3 role="status">{insecable(refus || 'Le dernier tir. Trois paires d’yeux vous regardent.')}</h3><div className="entree-choix trois">{x.tireurs.map((t, i) => <button key={t.prenom} onClick={() => tirer(i)}><strong>{t.prenom}</strong><small>{t.dit}</small></button>)}</div></>
              : <h3 role="status">{`${x.tireurs[qui ?? 0]!.prenom} s’élance…`}</h3>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le tournoi de Pâques">
      <Scene<MondeTournoi> famille="tournoi" cle={JSON.stringify(etat)} creer={(u) => u.creerTournoi(etat)} regler={(m) => m.regler({ etape, geste: etape === 'route' ? !!route : etape === 'soir' ? !!soir : false, qui, but: !!r?.but, coupe: r?.rang === 1 })} vif vue={(m) => m.vues[vue]!} cleVue={vue} label="Le tournoi" className="relief-plein" marge={marge(etape === 'fin' || etape === 'tir' ? 190 : 260)} repli={corps}
        reperes={etape === 'tireur' ? x.tireurs.map((t, i) => ({ id: `q${i}`, ton: 'or' as const, at: (m: MondeTournoi) => m.tireursA[i]!, label: `Faire tirer ${t.prenom}`, contenu: <><span className="r"><Icone n="ballon" /></span>{t.prenom}</>, onClick: () => tirer(i) })) : []}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les devoirs du jeudi ---------- */
export function DevoirsEcran({ p, onChange, onFin }: Props) {
  const [l] = useState(() => (jeudiDevoirs(p) ? questionsDevoirs(p) : [])), [i, setI] = useState(0), [juste, setJuste] = useState<boolean | null>(null), [f, setF] = useState<boolean[]>([]), [fin, setFin] = useState(''); useEffect(() => { if (!l.length) onFin(); }, []);
  useEffect(() => { if (juste === null) return; const t = setTimeout(() => { if (i + 1 >= l.length) { setFin(passerDevoirs(p, f.filter(Boolean).length).texte); onChange(); } else setI(i + 1); setJuste(null); }, animationsReduites() ? 400 : 1900); return () => clearTimeout(t); }, [juste]);
  const [gens] = useState(() => { const g = assurerGamins(p).liste.filter((x) => ageGamin(p, x) <= 14).slice(0, 3).map((x) => ({ traits: visageGamin(p, x), taille: tailleAge(ageGamin(p, x)), nom: x.prenom })); while (g.length < 3) g.push({ traits: petit(p, `devoirs:${g.length}`, g.length === 1), taille: .74, nom: 'Le petit' }); return g; });
  const d = p.jeunesse?.devoirs; if (!l.length || !d) return null; const q = l[i]!, etat: EtatDevoirs = { graine: graineDe(p.clubId), couleurs: couleurs(p), pro: niveau(p) <= 3, enfants: gens.map(({ traits, taille }) => ({ traits, taille })), qui: autrui(p, `devoirs:${d.qui}`, d.qui.split(' ')[0]!, 'staff', {}, 58), moi: moiDe(p) };
  const corps = (
    <Cadre titre="Les devoirs du jeudi" sous={`${d.enfants} enfants, 16 h`} sortie={!f.length && juste === null ? 'Plus tard' : undefined} fin={fin} bouton="Effacer le tableau" onFin={onFin}>
      <h3 role="status">{insecable(juste === null ? `${gens[1]!.nom} : ${q.q}` : juste ? 'Juste. Il vérifie quand même sur ses doigts.' : `Raté. C’était « ${q.choix[q.bon]} ». Il est ravi.`)}</h3>
      <div className="entree-choix trois">{q.choix.map((c, k) => <button key={c} disabled={juste !== null} onClick={() => { const b = k === q.bon; setF((x) => [...x, b]); setJuste(b); }}><strong>{insecable(c)}</strong></button>)}</div>
      <div className="travail-dix" role="img" aria-label={`${f.filter(Boolean).length} bonnes réponses`}>{Array.from({ length: QUESTIONS_DEVOIRS }, (_, k) => <i key={k} className={k < f.length ? (f[k] ? 'bon' : 'rate') : ''} />)}</div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’école des devoirs">
      <Scene<MondeDevoirs> famille="devoirs" cle={JSON.stringify(etat)} creer={(u) => u.creerDevoirs(etat)} regler={(m) => m.regler({ tableau: fin ? 'À jeudi !' : juste === null ? q.tableau : q.choix[q.bon]!, juste: fin ? null : juste, fini: !!fin })} vif vue={(m) => m.vues.classe!} cleVue="classe" label="Le tableau et trois enfants" className="relief-plein" marge={marge(fin ? 190 : 250)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La charte des parents ---------- */
export function ParentsEcran({ p, onChange, onFin }: Props) {
  const [inc] = useState(() => incidentParent(p)), [neuve] = useState(() => !p.jeunesse?.parents), [regles, setRegles] = useState<RegleParents[]>(() => p.jeunesse?.parents?.regles ?? []), [issue, setIssue] = useState<SanctionParent | null>(null), [fin, setFin] = useState(''); useEffect(() => { if (!inc && !neuve) onFin(); }, []);
  const [scene] = useState(() => { const g = (inc?.gamin ? assurerGamins(p).liste.find((x) => x.id === inc.gamin) : null) ?? assurerGamins(p).liste[1] ?? null; return { enfant: g ? visageGamin(p, g) : petit(p, 'charte', false), taille: g ? tailleAge(ageGamin(p, g)) : .72, prenom: g?.prenom ?? '', cat: g ? catGamin(p, g) : 'U11' }; }); if (!inc && !neuve) return null;
  const basculer = (k: RegleParents) => setRegles((l) => (l.includes(k) ? l.filter((x) => x !== k) : l.length < REGLES_PARENTS_MAX ? [...l, k] : l)), etat: EtatBarriere = { graine: graineDe(p.clubId), couleurs: couleurs(p), charte: regles.map((k) => REGLES_PARENTS[k]), lui: inc ? coiffer(autrui(p, `parent:${inc.gamin ?? inc.nom}`, inc.femme ? 'Anne' : inc.nom, 'supporter', {}, 42), inc.femme) : null, enfant: scene.enfant, taille: scene.taille, arbitre: petit(p, 'arbitre15', false), moi: moiDe(p) }, vue = inc ? 'bord' : 'charte';
  const corps = (
    <Cadre titre={inc ? inc.nom : 'La charte des parents'} sous={inc ? (inc.deja ? `Déjà repris ${inc.deja === 1 ? 'une fois' : `${inc.deja} fois`}` : 'Première fois') : `${regles.length} sur ${REGLES_PARENTS_MAX}`} sortie="Plus tard" fin={fin} bouton={inc ? 'Reprendre le match' : 'Ranger le marteau'} onFin={onFin}>
      {inc ? <><h3>{insecable(inc.titre)}</h3><p className="mots-note">{insecable(inc.dit)}</p><div className="entree-choix trois">{(Object.keys(SANCTIONS_PARENT) as SanctionParent[]).map((x) => <button key={x} onClick={() => { setIssue(x); setFin(sanctionnerParent(p, x).texte); onChange(); }}><strong>{SANCTIONS_PARENT[x].nom}</strong><small>{SANCTIONS_PARENT[x].note}</small></button>)}</div></>
        : <><h3>Trois phrases, pas une de plus.</h3><div className="entree-choix regles">{(Object.keys(REGLES_PARENTS) as RegleParents[]).map((k) => <button key={k} className={regles.includes(k) ? 'on' : ''} aria-pressed={regles.includes(k)} onClick={() => basculer(k)}><small>{insecable(REGLES_PARENTS[k])}</small></button>)}</div><button className="v2-primary" disabled={regles.length < REGLES_PARENTS_MAX} onClick={() => { setFin(signerParents(p, regles).texte); onChange(); }}>Clouer la charte</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={inc ? 'Un parent dépasse les bornes' : 'La charte des parents'}>
      <Scene<MondeBarriere> famille="barriere" cle={JSON.stringify(etat)} creer={(u) => u.creerBarriere(etat)} regler={(m) => m.regler({ issue, signe: !!fin })} vif vue={(m) => m.vues[vue]!} cleVue={vue} label="Le bord du terrain" className="relief-plein" marge={marge(fin ? 190 : inc ? 270 : 390)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le sport-études ---------- */
export function EtudesEcran({ p, onChange, onFin }: Props) {
  const [ok] = useState(() => etudesNegociables(p)), avant = p.jeunesse?.etudes, [k, setK] = useState<EcoleSecondaire>(avant?.ecole ?? 'athenee'), [mis, setMis] = useState<number[]>([]), [dit, setDit] = useState(''), [fin, setFin] = useState(''); useEffect(() => { if (!ok) onFin(); }, []); if (!ok && !fin) return null;
  const g = grilleEcole(p, k), etat: EtatHoraires = { graine: graineDe(k), couleurs: couleurs(p), ecole: ECOLES_SECONDAIRES[k].nom, cours: g, jours: JOURS_ECOLE, lui: autrui(p, `directeur:${k}`, k === 'college' ? 'Anne' : 'Bernard', 'staff', { type: 'veste' }, 57), moi: moiDe(p) }, avis = mis.length ? jugerHoraire(p, k, mis) : null, basculer = (i: number) => { setDit(''); setMis((l) => (l.includes(i) ? l.filter((x) => x !== i) : l.length < SEANCES_ETUDES ? [...l, i] : [...l.slice(1), i])); };
  const signer = () => { const r = signerEtudes(p, k, mis); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); };
  const corps = (
    <Cadre titre="Le sport-études" sous={insecable(`${euros(prixEtudes(p))} par an`)!} sortie="Une autre fois" fin={fin} bouton="Serrer la main du directeur" onFin={onFin}>
      <h3 role="status">{insecable(dit || avis?.dit || 'Posez trois entraînements sur la semaine. Il regarde.')}</h3>
      <div className="grille-ecole">{[0, 1].flatMap((d) => JOURS_ECOLE.map((j, x) => { const i = x * 2 + d; return <button key={i} className={mis.includes(i) ? 'on' : ''} aria-pressed={mis.includes(i)} aria-label={`${j} ${d ? 'après-midi' : 'matin'}, ${g[i]}`} onClick={() => basculer(i)}>{!d && <small>{j.slice(0, 3)}</small>}{g[i]}</button>; }))}</div>
      <div className="live-places corps" role="tablist" aria-label="L’école">{(Object.keys(ECOLES_SECONDAIRES) as EcoleSecondaire[]).map((x) => <button key={x} role="tab" aria-selected={x === k} className={x === k ? 'on' : ''} onClick={() => { setK(x); setMis([]); setDit(''); }}>{ECOLES_SECONDAIRES[x].nom.replace('L’institut technique', 'Le technique')}<small>{ECOLES_SECONDAIRES[x].note}</small></button>)}</div>
      <button className="v2-primary" disabled={mis.length < SEANCES_ETUDES} onClick={signer}>{mis.length < SEANCES_ETUDES ? `${mis.length} sur ${SEANCES_ETUDES} posés` : 'Proposer cet horaire'}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le sport-études">
      <Scene<MondeHoraires> famille="horaires" cle={JSON.stringify(etat)} creer={(u) => u.creerHoraires(etat)} regler={(m) => m.regler({ mis, humeur: avis ? avis.note / Math.max(1, mis.length) : 1, fini: !!fin })} vif vue={(m) => m.vues.tableau!} cleVue="tableau" label="L’horaire de la semaine" className="relief-plein" marge={marge(fin ? 190 : 340)} repli={corps}>{corps}</Scene>
    </div>
  );
}
