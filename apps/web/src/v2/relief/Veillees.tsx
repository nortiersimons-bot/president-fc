/** L'hiver au clubhouse et le jogging : la table de cartes, le quiz, le bingo, la salle prêtée et une heure à courir. */
import { useEffect, useRef, useState } from 'react';
import {
  assurerMemoire, attendusVeillee, bingoDuSoir, bureauDe, carteOrdi, cartesJouables, CAUTIONS, couleurCarte, coureursAttendus, courirJogging, dateJogging, dateVeillee, DEGATS_SALLE, demandeEnCours, donneCartes, enPro, etatDesLieux, finirBingo, finirCartes, finirQuiz, gagnantPli, HAUTEURS, hauteurCarte, joggingDuJour, ligneComplete, LOCATIONS, LOTS_BINGO, MANCHES_CARTES, meteoDu, NOMS_COULEURS, obstacleJogging, obstacleVeillee, partenaireCartes, passerEtatDesLieux, PLIS, preparerJogging, prevoirVeillee, questionsQuiz, QUESTIONS_QUIZ, repondreLocation, rivauxQuiz, SIGNES, sponsorsDossard, veilleeDuJour, VEILLEES,
  type CarteJeu, type DegatSalle, type JeuVeillee, type LotBingo, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { dateCourte, insecable } from '../ui.tsx';
import type { EtatBanquet, MondeBanquet } from './banquet.ts';
import type { EtatBoulier, MondeBoulier } from './boulier.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import type { EtatEntretien, MondeEntretien } from './entretien.ts';
import { graineDe } from './etat.ts';
import type { EtatFoulee, MondeFoulee } from './foulee.ts';
import type { EtatLendemain, MondeLendemain } from './lendemain.ts';
import { Scene } from './Relief.tsx';
import type { EtatTapis, MondeTapis } from './tapis.ts';

const etatTapis = (p: Partie): EtatTapis => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), gens: [autrui(p, 'cartes:gauche', 'Roger', 'supporter', {}, 66), autrui(p, 'cartes:partenaire', partenaireCartes(p), 'supporter', { type: 'pull', haut: couleurs(p)[0] }, 58), autrui(p, 'cartes:droite', 'Ginette', 'supporter', {}, 71)] });
const etatBoulier = (p: Partie, lots: LotBingo[], qui = 'Ginette'): EtatBoulier => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), lots, crieur: autrui(p, 'bingo:crieur', 'Marcel', 'supporter', { type: 'costume', haut: '#7a2f36', bas: '#28303d' }, 60), gagnante: autrui(p, `bingo:${qui}`, qui === 'Roger' ? qui : 'Monique', 'supporter', {}, 74), moi: moiDe(p) });
const etatQuiz = (p: Partie): EtatBanquet => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), quoi: 'quiz', titre: 'Le quiz du club', chic: false, moi: moiDe(p), hotes: [0, 1, 2, 3, 4, 5].map((i) => autrui(p, `quiz:${i}`, '', 'supporter', {}, i % 2 ? 68 : 40)) });
const nomCarte = (c: CarteJeu) => HAUTEURS[hauteurCarte(c)]! + SIGNES[couleurCarte(c)]!, rouge = (c: CarteJeu) => couleurCarte(c) % 2 === 1;
const LONGS = ['sept', 'huit', 'neuf', 'dix', 'valet', 'dame', 'roi', 'as'], ditCarte = (c: CarteJeu) => `${LONGS[hauteurCarte(c)]} de ${NOMS_COULEURS[couleurCarte(c)]}`;

export function VeilleeEcran(x: Props) {
  const [jeu] = useState(() => veilleeDuJour(x.p)?.jeu ?? null);
  return jeu === 'cartes' ? <CartesEcran {...x} /> : jeu === 'quiz' ? <QuizEcran {...x} /> : jeu === 'bingo' ? <BingoEcran {...x} /> : <PrevoirEcran {...x} />;
}

/* ---------- Choisir l'affiche ---------- */
function PrevoirEcran({ p, onChange, onFin }: Props) {
  const jeux = Object.keys(VEILLEES) as JeuVeillee[], [libre] = useState(() => jeux.filter((j) => obstacleVeillee(p, j) === null)), [jeu, setJeu] = useState<JeuVeillee>(libre[0] ?? 'cartes'), [lots, setLots] = useState<LotBingo[]>([]), [table, setTable] = useState(false), [fin, setFin] = useState(''); useEffect(() => { if (!libre.length) onFin(); }, []); if (!libre.length) return null;
  const valider = () => { const r = prevoirVeillee(p, jeu, lots); if (r.ok) { setFin(r.texte); onChange(); } }, commun = { vif: true, className: 'relief-plein', marge: marge(fin ? 190 : 350) } as const;
  const corps = (
    <Cadre titre={table ? 'Les lots du bingo' : 'Une soirée au clubhouse'} sous={dateCourte(fin ? p.veillees?.prevue?.date ?? p.date : dateVeillee(p))} sortie="Plus tard" fin={fin} bouton="Aller coller l’affiche" onFin={onFin}>
      {table ? <><h3 role="status">{insecable(lots.length < 3 ? `Choisissez trois lots chez les commerçants : ${lots.length} sur 3.` : `Environ ${attendusVeillee(p, jeu, lots)} personnes.`)}</h3><div className="entree-choix trois">{(Object.keys(LOTS_BINGO) as LotBingo[]).map((k) => <button key={k} className={lots.includes(k) ? 'on' : ''} aria-pressed={lots.includes(k)} disabled={!lots.includes(k) && lots.length >= 3} onClick={() => setLots(lots.includes(k) ? lots.filter((q) => q !== k) : [...lots, k])}><strong>{LOTS_BINGO[k].nom}</strong><small>{LOTS_BINGO[k].note}</small></button>)}</div><button className="v2-primary" disabled={lots.length !== 3} onClick={valider}>Poser les lots sur la table</button><button className="v2-ghost clair" onClick={() => setTable(false)}>Une autre soirée</button></>
        : <><h3>{insecable('Il fait noir à cinq heures. On rallume la salle pour quoi ?')}</h3><div className="entree-choix trois">{jeux.map((k) => <button key={k} className={jeu === k ? 'on' : ''} aria-pressed={jeu === k} disabled={!libre.includes(k)} onClick={() => setJeu(k)}><strong>{VEILLEES[k].nom.replace(/^Le /, '').replace(/^./, (c) => c.toUpperCase())}</strong><small>{insecable(libre.includes(k) ? `${euros(VEILLEES[k].mise)} par personne` : 'Trop tôt pour recommencer')}</small></button>)}</div><p className="mots-note">{insecable(`${VEILLEES[jeu].note}.${jeu === 'bingo' ? '' : ` Environ ${attendusVeillee(p, jeu)} personnes.`}`.replace('..', '.'))}</p><button className="v2-primary" onClick={jeu === 'bingo' ? () => setTable(true) : valider}>{jeu === 'bingo' ? 'Choisir les lots' : 'Afficher la soirée'}</button></>}
    </Cadre>
  );
  const tapis = etatTapis(p), boule = etatBoulier(p, []), quiz = etatQuiz(p), d = donneCartes(p, 0);
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Une soirée au clubhouse">
      {jeu === 'cartes' ? <Scene<MondeTapis> key="c" {...commun} famille="tapis" cle={JSON.stringify(tapis)} creer={(u) => u.creerTapis(tapis)} regler={(m) => m.regler({ pli: [], restes: [5, 5, 5], atout: { carte: `A${SIGNES[d.atout]!}`, rouge: d.atout % 2 === 1 }, joue: null, gagne: null })} vue={(m) => m.vues.jeu!} cleVue="jeu" label="Une table de cartes" repli={corps}>{corps}</Scene>
        : jeu === 'quiz' ? <Scene<MondeBanquet> key="q" {...commun} famille="banquet" cle={JSON.stringify(quiz)} creer={(u) => u.creerBanquet(quiz)} regler={(m) => m.regler({ ou: null, bon: null })} vue={(m) => m.vues.salle!} cleVue="salle" label="La salle, six tables d’équipe" repli={corps}>{corps}</Scene>
          : <Scene<MondeBoulier> key="b" {...commun} famille="boulier" cle={JSON.stringify(boule)} creer={(u) => u.creerBoulier(boule)} regler={(m) => m.regler({ boule: null, fin: null, lots })} vue={(m) => m.vues.salle!} cleVue="salle" label="Le boulier et la table des lots" repli={corps}>{corps}</Scene>}
    </div>
  );
}

/* ---------- Le concours de cartes ---------- */
interface Manche { mains: CarteJeu[][]; atout: number; pli: { qui: number; c: CarteJeu }[]; tour: number; plis: [number, number]; gagne: number | null }
const donner = (p: Partie, n: number): Manche => ({ ...donneCartes(p, n), pli: [], tour: n % 2 ? 3 : 0, plis: [0, 0], gagne: null });
function CartesEcran({ p, onChange, onFin }: Props) {
  const [n, setN] = useState(0), [j, setJ] = useState(() => donner(p, 0)), [gagnees, setGagnees] = useState(0), [finie, setFinie] = useState(false), [fin, setFin] = useState(''), ami = partenaireCartes(p), vite = animationsReduites();
  const [donnes] = useState(() => [donner(p, 0), donner(p, 1)]);
  const poser = (c: CarteJeu) => setJ((q) => (q.pli.length >= 4 || q.gagne !== null || !q.mains[q.tour]!.includes(c) ? q : { ...q, mains: q.mains.map((m, k) => (k === q.tour ? m.filter((x) => x !== c) : m)), pli: [...q.pli, { qui: q.tour, c }], tour: (q.tour + 1) % 4 }));
  useEffect(() => {
    if (finie || fin) return;
    if (j.gagne !== null) { const t = setTimeout(() => { if (!j.mains[0]!.length) { setFinie(true); if (j.plis[0] > j.plis[1]) setGagnees((x) => x + 1); } setJ({ ...j, pli: [], tour: j.gagne!, gagne: null }); }, vite ? 900 : 1600); return () => clearTimeout(t); }
    if (j.pli.length === 4) { const t = setTimeout(() => { const g = j.pli[gagnantPli(j.pli.map((x) => x.c), j.atout)]!.qui; setJ({ ...j, gagne: g, plis: g % 2 ? [j.plis[0], j.plis[1] + 1] : [j.plis[0] + 1, j.plis[1]] }); }, 500); return () => clearTimeout(t); }
    if (j.tour !== 0) { const t = setTimeout(() => poser(carteOrdi(j.mains[j.tour]!, j.pli.map((x) => x.c), j.atout)), vite ? 250 : 750); return () => clearTimeout(t); } return;
  }, [j, finie, fin]);
  const demandee = j.pli[0] ? couleurCarte(j.pli[0].c) : null, moi = j.tour === 0 && j.pli.length < 4 && j.gagne === null, ok = cartesJouables(j.mains[0]!, demandee), nous = j.plis[0] > j.plis[1], qui = ['Vous', 'Roger', ami, 'Ginette'];
  const suite = () => { if (n + 1 < MANCHES_CARTES) { setN(n + 1); setJ(donnes[n + 1]!); setFinie(false); } else { const r = finirCartes(p, gagnees); setFin(r.texte); onChange(); } };
  const dit = j.gagne !== null ? (j.gagne === 0 ? 'Le pli est pour vous.' : j.gagne === 2 ? `${ami} ramasse, et se retient de sourire.` : `${qui[j.gagne]} ramasse, sans un mot.`) : !moi ? `${qui[j.tour] ?? ''} réfléchit…` : demandee === null ? 'À vous d’ouvrir.' : ok.some((c) => couleurCarte(c) === demandee) ? `On demande ${NOMS_COULEURS[demandee]}.` : 'Vous n’en avez plus : coupez, ou jetez.';
  const corps = (
    <Cadre titre={`Manche ${n + 1} sur ${MANCHES_CARTES}`} sous={insecable(`Atout ${NOMS_COULEURS[j.atout]} ${SIGNES[j.atout]}`)!} sortie={n === 0 && j.pli.length === 0 && j.plis[0] + j.plis[1] === 0 ? 'Plus tard' : undefined} fin={fin} bouton="Rendre le paquet" onFin={onFin}>
      {finie ? <><h3 role="status">{insecable(nous ? `${j.plis[0]} plis à ${j.plis[1]}. ${ami} vous tape sur l’épaule, trop fort.` : `${j.plis[1]} plis à ${j.plis[0]} pour eux. Ginette compte deux fois, pour le plaisir.`)}</h3><button className="v2-primary" onClick={suite}>{n + 1 < MANCHES_CARTES ? 'Redistribuer' : 'Compter les manches'}</button></>
        : <><h3 role="status">{insecable(dit)}</h3><div className="cartes-main">{j.mains[0]!.map((c) => <button key={c} className={rouge(c) ? 'rouge' : ''} disabled={!moi || !ok.includes(c)} aria-label={`Jouer le ${ditCarte(c)}`} onClick={() => poser(c)}><b>{HAUTEURS[hauteurCarte(c)]}</b><i>{SIGNES[couleurCarte(c)]}</i></button>)}</div><p className="mots-note">{insecable(`Vous et ${ami} : ${j.plis[0]} · Eux : ${j.plis[1]} · en ${Math.ceil(PLIS / 2)} plis`)}</p></>}
    </Cadre>
  );
  const etat = etatTapis(p);
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le concours de cartes">
      <Scene<MondeTapis> famille="tapis" cle={JSON.stringify(etat)} creer={(u) => u.creerTapis(etat)} regler={(m) => m.regler({ pli: j.pli.map((x) => ({ qui: x.qui, carte: nomCarte(x.c), rouge: rouge(x.c) })), restes: [1, 2, 3].map((k) => j.mains[k]!.length), atout: { carte: `7${SIGNES[j.atout]!}`, rouge: j.atout % 2 === 1 }, joue: j.pli.length < 4 && j.gagne === null && !finie ? j.tour : null, gagne: j.gagne })} vif vue={(m) => m.vues.jeu!} cleVue="jeu" label="La table de cartes, vue de votre chaise" className="relief-plein" marge={marge(260)} repli={<><p className="mots-note">{j.pli.map((x) => `${qui[x.qui]} : ${ditCarte(x.c)}`).join(' · ')}</p>{corps}</>}
        reperes={finie || fin ? [] : [1, 2, 3].map((k) => ({ id: `g${k}`, ...(k === 2 ? { ton: 'or' as const } : {}), at: (m: MondeTapis) => m.at[`g${k}`]!, label: k === 2 ? `${ami}, votre partenaire` : qui[k]!, contenu: <span>{qui[k]}</span> }))}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le quiz ---------- */
function QuizEcran({ p, onChange, onFin }: Props) {
  const [l] = useState(() => questionsQuiz(p)), [riv] = useState(() => rivauxQuiz(p)), [i, setI] = useState(0), [rep, setRep] = useState<number | null>(null), [justes, setJustes] = useState(0), [fin, setFin] = useState(''), q = l[i]!, eux = Math.round((riv * (i + (rep === null ? 0 : 1))) / QUESTIONS_QUIZ), etat = etatQuiz(p), bon = rep === null ? null : rep === q.bon;
  const repondre = (k: number) => { if (rep !== null) return; setRep(k); if (k === q.bon) setJustes(justes + 1); }, suite = () => { if (i + 1 < l.length) { setI(i + 1); setRep(null); } else { const r = finirQuiz(p, justes); setFin(r.texte); onChange(); } };
  const corps = (
    <Cadre titre={`Question ${i + 1} sur ${l.length}`} sous={insecable(`Vous ${justes} · Le fond ${eux}`)!} sortie={i === 0 && rep === null ? 'Plus tard' : undefined} fin={fin} bouton="Éteindre le micro" onFin={onFin}>
      <h3 role="status">{insecable(bon === null ? q.q : bon ? 'Votre table tape sur la table.' : `C’était : ${q.choix[q.bon]}. Au fond, on ricane.`)}</h3>
      <div className="entree-choix quiz">{q.choix.map((c, k) => <button key={c} className={rep === null ? '' : k === q.bon ? 'on' : k === rep ? 'faux' : ''} disabled={rep !== null} onClick={() => repondre(k)}><strong>{insecable(c)}</strong></button>)}</div>
      {rep !== null && <button className="v2-primary" onClick={suite}>{i + 1 < l.length ? 'Question suivante' : 'Écouter le classement'}</button>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le quiz du club">
      <Scene<MondeBanquet> famille="banquet" cle={JSON.stringify(etat)} creer={(u) => u.creerBanquet(etat)} regler={(m) => m.regler({ ou: 1, bon })} vif vue={(m) => m.vues.t1!} cleVue="t1" label="Votre table, au milieu des autres" className="relief-plein" marge={marge(320)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le bingo ---------- */
const POINTAGE = 2600;
function BingoEcran({ p, onChange, onFin }: Props) {
  const [s] = useState(() => bingoDuSoir(p)), [lots] = useState(() => veilleeDuJour(p)!.lots ?? []), [n, setN] = useState(0), [coches, setCoches] = useState<number[]>([]), [ph, setPh] = useState<'avant' | 'jeu' | 'gagne' | 'fini'>('avant'), [rate, setRate] = useState(''), [qui, setQui] = useState<'moi' | 'autre' | null>(null), [fin, setFin] = useState(''), vite = animationsReduites();
  const sorties = s.boules.slice(0, n), pret = ligneComplete(s.carton, coches), lot = LOTS_BINGO[lots[0]!].nom.toLowerCase();
  const finir = (f: 'garde' | 'rend' | 'perdu') => { const r = finirBingo(p, f); setPh('fini'); setFin(r.texte); onChange(); }, tirer = () => { if (n >= s.autre) { setQui('autre'); finir('perdu'); } else { setN(n + 1); setRate(''); } };
  useEffect(() => { if (ph !== 'jeu' || vite) return; const t = setTimeout(tirer, n ? POINTAGE : 500); return () => clearTimeout(t); }, [ph, n]);
  const cocher = (x: number) => { if (ph !== 'jeu') return; if (!sorties.includes(x)) { setRate(`Le ${x} n’est pas encore sorti.`); return; } setRate(''); if (!coches.includes(x)) setCoches([...coches, x]); };
  const etat = etatBoulier(p, lots, s.qui), derniere = n ? s.boules[n - 1]! : null;
  const corps = (
    <Cadre titre="Le bingo" sous={ph === 'avant' ? `${lots.length} lots` : `Boule ${n}`} sortie={ph === 'avant' ? 'Plus tard' : undefined} fin={fin} bouton="Ranger les cartons" onFin={onFin}>
      {ph === 'avant' ? <><h3>{insecable('Une ligne, droite ou debout, et vous criez. Avant les autres.')}</h3><button className="v2-primary" onClick={() => setPh('jeu')}>S’asseoir avec un carton</button></>
        : ph === 'gagne' ? <><h3 role="status">{insecable(`Toute la salle se retourne. Le président vient de gagner ${lot}.`)}</h3><div className="entree-choix"><button onClick={() => finir('garde')}><strong>Le garder</strong><small>Le règlement est le règlement</small></button><button onClick={() => finir('rend')}><strong>Le remettre en jeu</strong><small>Un président ne gagne pas au bingo</small></button></div></>
          : <><h3 role="status">{insecable(rate || (derniere === null ? 'Le boulier tourne…' : pret ? 'Vous avez une ligne !' : `Le ${derniere} !`))}</h3><div className="bingo-carton">{s.carton.map((x) => <button key={x} className={coches.includes(x) ? 'on' : ''} aria-pressed={coches.includes(x)} onClick={() => cocher(x)}>{x}</button>)}</div><p className="mots-note">{sorties.length > 1 ? insecable(`Déjà sortis : ${sorties.slice(0, -1).join(', ')}`) : ' '}</p>{pret ? <button className="v2-primary" onClick={() => { setQui('moi'); setPh('gagne'); }}>Crier « bingo ! »</button> : vite && <button className="v2-primary" onClick={tirer}>Boule suivante</button>}</>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le bingo">
      <Scene<MondeBoulier> famille="boulier" cle={JSON.stringify(etat)} creer={(u) => u.creerBoulier(etat)} regler={(m) => m.regler({ boule: derniere, fin: qui })} vif vue={(m) => m.vues.salle!} cleVue="salle" label="Le boulier, les lots et la salle" className="relief-plein" marge={marge(ph === 'jeu' ? 390 : 220)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La salle prêtée ---------- */
export function LocationEcran(x: Props) { const [m] = useState(() => (etatDesLieux(x.p) ? 'lieux' : demandeEnCours(x.p) ? 'demande' : null)); useEffect(() => { if (!m) x.onFin(); }, []); return m === 'lieux' ? <LieuxEcran {...x} /> : m === 'demande' ? <DemandeEcran {...x} /> : null; }
const NOTES_CAUTION: Record<number, string> = { 0: 'Entre gens de confiance', 150: 'Dans une enveloppe', 300: 'Il va tousser' };
function DemandeEcran({ p, onChange, onFin }: Props) {
  const [d] = useState(() => demandeEnCours(p)!), [fin, setFin] = useState(''), [content, setContent] = useState(false), b = bureauDe(p), club = p.pyramid.clubs[p.clubId]!, mois = Number(p.date.slice(5, 7)), l = LOCATIONS[d.quoi];
  const etat: EtatEntretien = { fort: true, lui: autrui(p, `loc:${d.qui}`, d.qui.startsWith('Madame') ? 'Sophie' : 'Jean', 'partner', d.quoi === 'etudiants' ? { type: 'pull' } : {}, d.quoi === 'etudiants' ? 21 : 55), bureau: { graine: graineDe(p.clubId) + 3, couleurs: couleurs(p), rang: b.decor, club: club.short, plis: 1, appels: 0, trophees: Math.min(8, assurerMemoire(p).trophees.length), fanions: Math.min(5, b.fanions), photos: (p.photos ?? []).slice(-4), ...moiDe(p), nuit: mois >= 11 || mois <= 2 } };
  const dire = (c: number | null) => { const r = repondreLocation(p, c); if (r.ok) { setContent(!!p.veillees?.location); setFin(r.texte); onChange(); } };
  const corps = (
    <Cadre titre={l.nom} sous={insecable(`${euros(d.prix)}, le ${dateCourte(d.le)}`)!} sortie="Réfléchir" fin={fin} bouton={content ? 'Donner la clé' : 'Raccompagner'} onFin={onFin}>
      <h3>{insecable(`${d.qui} voudrait louer la salle. ${l.dit}`)}</h3><p className="mots-note">Quelle caution demandez-vous ?</p>
      <div className="entree-choix trois">{CAUTIONS.map((c) => <button key={c} onClick={() => dire(c)}><strong>{c ? insecable(euros(c)) : 'Aucune'}</strong><small>{NOTES_CAUTION[c]}</small></button>)}</div><button className="v2-ghost clair" onClick={() => dire(null)}>Ne pas louer</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Louer la salle">
      <Scene<MondeEntretien> famille="entretien" cle={JSON.stringify(etat)} creer={(u) => u.creerEntretien(etat)} regler={(m) => m.jouer(fin ? (content ? 'content' : 'froid') : null)} vif vue={(m) => m.vues[fin ? 'reponse' : 'parler']!} cleVue={fin ? 'reponse' : 'parler'} label="Un visiteur devant votre bureau" className="relief-plein" marge={marge(fin ? 190 : 330)} repli={corps}>{corps}</Scene>
    </div>
  );
}
/** Ce que l'on voit de près, abîmé ou non : la version sans relief le dit avec des mots. */
const COINS: Record<DegatSalle, [string, string]> = { verre: ['Les verres : en morceaux', 'Les verres : alignés'], chaise: ['Une chaise : elle penche', 'Une chaise : droite'], mur: ['Le mur du fond : un trou', 'Le mur du fond : lisse'], rideau: ['Le rideau : à terre', 'Le rideau : pendu'], nappe: ['Le mur du bar : violet', 'Le mur du bar : propre'], tireuse: ['La tireuse : elle goutte', 'La tireuse : sèche'], ballon: ['Le lustre : un ballon dedans', 'Le lustre : allumé'], porte: ['La porte : sans poignée', 'La porte : fermée'] };
const TEMPS_LIEUX = 40, ERREURS = 3;
function LieuxEcran({ p, onChange, onFin }: Props) {
  const [l] = useState(() => etatDesLieux(p)!), [vus, setVus] = useState<DegatSalle[]>([]), [faux, setFaux] = useState<DegatSalle[]>([]), [dit, setDit] = useState(''), [s, setS] = useState(TEMPS_LIEUX), [fin, setFin] = useState(''), [cote, setCote] = useState<'bar' | 'fenetre'>('bar'), large = innerWidth >= 900, dernier = useRef(vus); dernier.current = vus;
  const finir = (v: DegatSalle[]) => { if (fin) return; const r = passerEtatDesLieux(p, v); if (r.ok) { setFin(r.texte); onChange(); } };
  useEffect(() => { if (fin || animationsReduites()) return; const t0 = performance.now(), t = setInterval(() => { const r = Math.max(0, Math.ceil(TEMPS_LIEUX - (performance.now() - t0) / 1000)); setS(r); if (!r) { clearInterval(t); finir(dernier.current); } }, 250); return () => clearInterval(t); }, [!!fin]);
  const toucher = (k: DegatSalle | null) => { if (fin || !k || vus.includes(k) || faux.includes(k)) return; if (l.degats.includes(k)) { setVus([...vus, k]); setDit(`${DEGATS_SALLE[k].nom} : ${euros(DEGATS_SALLE[k].prix)}. ${l.qui} regarde ses chaussures.`); } else { const f = [...faux, k]; setFaux(f); if (f.length >= ERREURS) finir(vus); else setDit(f.length === 1 ? '« Ça ? Mais c’était déjà comme ça ! »' : '« Vous cherchez quoi, au juste ? » La patience s’use.'); } };
  const note = vus.reduce((a, k) => a + DEGATS_SALLE[k].prix, 0), etat: EtatLendemain = { graine: graineDe(p.clubId), couleurs: couleurs(p), club: p.pyramid.clubs[p.clubId]!.short, degats: l.degats, locataire: autrui(p, `loc:${l.qui}`, l.qui.startsWith('Madame') ? 'Sophie' : 'Jean', 'partner', l.quoi === 'etudiants' ? { type: 'pull' } : {}, l.quoi === 'etudiants' ? 21 : 55) };
  const corps = (
    <Cadre titre="L’état des lieux" sous={fin || animationsReduites() ? `Caution : ${euros(l.caution)}` : `${s} s`} fin={fin} bouton="Refermer la salle" onFin={onFin}>
      <h3 role="status">{insecable(dit || 'Touchez ce qui est abîmé, avant que la clé ne change de poche.')}</h3><p className="mots-note">{insecable(`Relevé : ${euros(note)} · Caution : ${euros(l.caution)}`)}</p>{!large && <div className="entree-choix deux">{(['bar', 'fenetre'] as const).map((k) => <button key={k} className={cote === k ? 'on' : ''} aria-pressed={cote === k} onClick={() => setCote(k)}><strong>{k === 'bar' ? 'Côté bar' : 'Côté fenêtre'}</strong></button>)}</div>}<button className="v2-primary" onClick={() => finir(vus)}>{vus.length ? 'C’est tout' : 'Rien à signaler'}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’état des lieux">
      <Scene<MondeLendemain> famille="lendemain" cle={JSON.stringify(etat)} creer={(u) => u.creerLendemain(etat)} regler={(m) => m.regler({ vus, faux, fini: !!fin })} vif viser={(m, r) => toucher(m.viser(r))} vue={(m) => m.vues[large ? 'salle' : cote]!} cleVue={large ? 'salle' : cote} label="La salle, le lendemain matin" className="relief-plein" marge={marge(fin ? 190 : 260)} repli={<><div className="live-places corps">{(Object.keys(COINS) as DegatSalle[]).map((k) => <button key={k} disabled={!!fin} aria-pressed={vus.includes(k)} className={vus.includes(k) ? 'on' : ''} onClick={() => toucher(k)}>{COINS[k][l.degats.includes(k) ? 0 : 1]}</button>)}</div>{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le jogging ---------- */
const COURSE = 40, ALLURES = [{ nom: 'Trottiner', v: 2.4, plat: 6, cote: -1 }, { nom: 'Courir', v: 3.6, plat: -3.2, cote: -8 }, { nom: 'Sprinter', v: 5, plat: -11, cote: -20 }] as const, enCote = (s: number) => (s > 8 && s < 15) || (s > 26 && s < 32);
export function JoggingEcran({ p, onChange, onFin }: Props) {
  const [mode] = useState<'plan' | 'jour' | null>(() => (joggingDuJour(p) ? 'jour' : obstacleJogging(p) === null ? 'plan' : null)), [j0] = useState(() => joggingDuJour(p)), [km, setKm] = useState<5 | 10>(5), [qui, setQui] = useState<string | null>(null), [ph, setPh] = useState<'plan' | 'course' | 'fini'>('plan'), [a, setA] = useState(1), [f, setF] = useState({ s: 0, souffle: 100, d: 0, vide: 0 }), [fin, setFin] = useState(''), [place, setPlace] = useState(0), jeu = useRef({ a: 1, souffle: 100, d: 0, vide: 0, eau: false });
  useEffect(() => { if (!mode) onFin(); }, []);
  const finir = (forme: number) => { const r = courirJogging(p, forme); setPh('fini'); setPlace(r.place); setFin(r.texte); onChange(); }, forme = (d: number, s: number) => (s < 1 ? .4 : Math.max(0, Math.min(1, (d / s - 2.4) / .95)));
  useEffect(() => {
    if (ph !== 'course') return; const t0 = performance.now(); let avant = t0;
    const t = setInterval(() => {
      const now = performance.now(), dt = Math.min(.5, (now - avant) / 1000), s = (now - t0) / 1000, q = jeu.current; avant = now;
      if (q.vide > 0) { q.vide = Math.max(0, q.vide - dt); q.d += 1 * dt; q.souffle = Math.min(100, q.souffle + 7 * dt); } else { const x = ALLURES[q.a]!; q.d += x.v * dt; q.souffle = Math.max(0, Math.min(100, q.souffle + (enCote(s) ? x.cote : x.plat) * dt)); if (!q.souffle) q.vide = 4; }
      if (s >= COURSE / 2 && !q.eau) { q.eau = true; q.souffle = Math.min(100, q.souffle + 25); } setF({ s, souffle: q.souffle, d: q.d, vide: q.vide }); if (s >= COURSE) { clearInterval(t); finir(forme(q.d, s)); }
    }, 150);
    return () => clearInterval(t);
  }, [ph]);
  if (!mode) return null; const spons = sponsorsDossard(p), date = dateJogging(p), inscrits = j0?.inscrits ?? 0, sur = Math.min(1, f.s / 25), rang = Math.max(.02, 1 - .4 * (1 - sur) - forme(f.d, f.s) * sur), pos = Math.max(1, Math.round(inscrits * rang ** 1.15)), cote = enCote(f.s), etat: EtatFoulee = { graine: graineDe(p.clubId), couleurs: couleurs(p), dossard: '1', pluie: mode === 'jour' && meteoDu(p, p.date).type === 'pluie', moi: moiDe(p) };
  const corps = mode === 'plan' ? (
    <Cadre titre="Le jogging du club" sous={dateCourte(fin ? p.veillees?.jogging?.date ?? date : date)} sortie="Plus tard" fin={fin} bouton="Ressortir ses baskets" onFin={onFin}>
      <h3>{insecable('La commune ferme la rue. Quelle distance, et quel nom sur les dossards ?')}</h3>
      <div className="entree-choix">{([5, 10] as const).map((k) => <button key={k} className={km === k ? 'on' : ''} aria-pressed={km === k} onClick={() => setKm(k)}><strong>{insecable(`${k} km`)}</strong><small>{insecable(`Vers ${coureursAttendus(p, k)} coureurs${k === 5 ? ', avec des familles' : ', avec des montres'}`)}</small></button>)}</div>
      <div className="entree-choix trois">{spons.map((x) => <button key={x.id} className={qui === x.id ? 'on' : ''} aria-pressed={qui === x.id} onClick={() => setQui(qui === x.id ? null : x.id)}><strong>{x.nom}</strong><small>{insecable(`+ ${euros(x.montant)}`)}</small></button>)}</div>
      <button className="v2-primary" onClick={() => { const r = preparerJogging(p, km, qui); if (r.ok) { setFin(r.texte); onChange(); } }}>{qui || !spons.length ? 'Ouvrir les inscriptions' : 'Ouvrir sans nom sur les dossards'}</button>
    </Cadre>
  ) : (
    <Cadre titre="Le jogging du club" sous={ph === 'course' ? insecable(`${pos}${pos === 1 ? 'er' : 'e'} sur ${inscrits}`)! : insecable(`${inscrits} coureurs`)!} sortie={ph === 'plan' ? 'Plus tard' : undefined} fin={fin} bouton={place && place <= 3 ? 'Monter sur la caisse de bière' : 'S’asseoir par terre'} onFin={onFin}>
      {ph === 'plan' ? <><h3>{insecable('Deux côtes, un ravitaillement au milieu. Gardez du souffle pour la fin.')}</h3><button className="v2-primary" onClick={() => { if (animationsReduites()) finir(.6); else setPh('course'); }}>Se placer sur la ligne</button></>
        : <><h3 role="status">{f.vide > 0 ? 'Plus de jambes. Vous marchez.' : cote ? 'Ça monte !' : f.s > COURSE * .8 ? 'On voit l’arche !' : f.s > COURSE / 2 && f.s < COURSE / 2 + 3 ? 'Un gobelet d’eau, attrapé au vol.' : 'La rue vous applaudit.'}</h3><div className={`course-souffle${f.souffle < 30 ? ' bas' : ''}`} role="meter" aria-label="Votre souffle" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(f.souffle)}><i style={{ width: `${f.souffle}%` }} /><span>Souffle</span></div><div className="entree-choix trois">{ALLURES.map((x, k) => <button key={x.nom} className={a === k ? 'on' : ''} aria-pressed={a === k} disabled={f.vide > 0} onClick={() => { jeu.current.a = k; setA(k); }}><strong>{x.nom}</strong></button>)}</div></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le jogging du club">
      <Scene<MondeFoulee> famille="foulee" cle={JSON.stringify(etat)} creer={(u) => u.creerFoulee(etat)} regler={(m) => m.regler({ phase: ph, allure: f.vide > 0 ? 0 : a + 1, part: f.s / COURSE, rang: ph === 'course' ? rang : .6, cote, souffle: f.souffle })} vif vue={(m) => m.vues.dos!} cleVue="dos" label="La rue du village, au milieu des coureurs" className="relief-plein" marge={marge(mode === 'plan' && !fin ? 380 : 230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** Les lignes de la carte « Les rendez-vous du club ». */
export function LignesVeillees({ p }: { p: Partie }) {
  if (enPro(p)) return null; const v = p.veillees, ce = veilleeDuJour(p), libre = (Object.keys(VEILLEES) as JeuVeillee[]).some((k) => obstacleVeillee(p, k) === null), d = demandeEnCours(p), lx = etatDesLieux(p), j = v?.jogging, nonJ = obstacleJogging(p), der = v?.faites?.at(-1), dl = v?.locations?.at(-1), dj = v?.joggings?.at(-1);
  return <>
    <li><div><strong>Les soirées d’hiver</strong><small>{insecable(v?.prevue ? `${VEILLEES[v.prevue.jeu].nom}, ${ce ? 'ce soir' : `le ${dateCourte(v.prevue.date)}`}` : libre ? 'Cartes, quiz ou bingo' : der ? `La dernière : ${euros(der.gain)}` : obstacleVeillee(p, 'cartes') ?? '')}</small></div><button className="v2-ghost" disabled={v?.prevue ? !ce : !libre} onClick={() => allerA({ quoi: 'veillee' })}>{ce ? 'Y aller' : v?.prevue ? 'Prête' : 'Préparer'}</button></li>
    <li><div><strong>La location de la salle</strong><small>{insecable(lx ? 'La salle attend son état des lieux' : v?.location ? `${LOCATIONS[v.location.quoi].nom}, le ${dateCourte(v.location.le)}` : d ? `${d.qui} : ${LOCATIONS[d.quoi].nom.toLowerCase()}` : dl ? `La dernière : ${euros(dl.net)}` : 'Les demandes arrivent en début de mois')}</small></div><button className="v2-ghost" disabled={!lx && !d} onClick={() => allerA({ quoi: 'location' })}>{lx ? 'Vérifier' : d ? 'Répondre' : v?.location ? 'Louée' : 'Libre'}</button></li>
    <li><div><strong>Le jogging du club</strong><small>{insecable(j ? `${j.inscrits} inscrits, ${joggingDuJour(p) ? 'c’est aujourd’hui' : `le ${dateCourte(j.date)}`}` : dj && dj.annee === Number(p.date.slice(0, 4)) ? `${dj.coureurs} coureurs, ${euros(dj.gain)}` : nonJ ?? 'Une rue fermée, des dossards')}</small></div><button className="v2-ghost" disabled={!!nonJ && !joggingDuJour(p)} onClick={() => allerA({ quoi: 'jogging' })}>{joggingDuJour(p) ? 'Courir' : j ? 'Prêt' : 'Préparer'}</button></li>
  </>;
}
