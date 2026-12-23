/** Voir loin : le sentier des cinq ans, les quatre bocaux du trésorier, le mur aux ficelles et le film du club. */
import { useEffect, useState } from 'react';
import {
  ANS_CAP, BOCAUX, budgetDe, butCap, capOuvert, CAPS, direBut, ficelles, filmPret, fixerBudget, fixerCap, INSTALLATIONS, JETONS, leFilm, LISTE_BOCAUX, mesureCap, selonClub, valeurJeton,
  type Bocal, type Cap, type ImageClub, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { animationsReduites } from '../reglages.ts';
import { Card, dateCourte, insecable } from '../ui.tsx';
import type { EtatBocaux, MondeBocaux } from './bocaux.ts';
import type { MondeClub } from './club.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { empreinte, etatClub, graineDe, placesDessinees, type EtatClub } from './etat.ts';
import type { EtatFicelles, MondeFicelles } from './ficelles.ts';
import { Scene } from './Relief.tsx';
import type { EtatSentier, MondeSentier } from './sentier.ts';

/* ---------- Le cap ---------- */
const LES_CAPS = Object.keys(CAPS) as Cap[];
export function CapEcran({ p, onChange, onFin }: Props) {
  const [c, setC] = useState<Cap | null>(null), [change, setChange] = useState(() => capOuvert(p)), [fin, setFin] = useState(''), cap = p.cap?.cap, an = cap && !cap.fini ? cap.debut : p.pyramid.year, etapes = change && !fin ? [] : cap?.etapes ?? [];
  const [etat] = useState<EtatSentier>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), moi: moiDe(p), annees: Array.from({ length: ANS_CAP }, (_, i) => (cap && !change ? cap.debut : p.pyramid.year) + i + 1), noms: Object.fromEntries(LES_CAPS.map((k) => [k, CAPS[k].nom])) as Record<Cap, string> }));
  const base = c ? mesureCap(p, c) : 0, partir = () => { const r = fixerCap(p, c!); setFin(r.texte); if (r.ok) setChange(false); onChange(); }, actuel = !change || fin ? cap?.quoi ?? null : null, n = etapes.length + 1;
  const corps = (
    <Cadre titre="Le cap" sous={actuel && !fin ? `Été ${etapes.length} sur ${ANS_CAP}` : `${an} à ${an + ANS_CAP}`} sortie="Plus tard" fin={fin} bouton="Se mettre en route" onFin={onFin}>
      {actuel ? <><h3 role="status">{insecable(CAPS[actuel].nom)}</h3><p className="mots-note">{insecable(n <= ANS_CAP ? `Borne ${n}, l’été prochain : ${direBut(p, actuel, butCap(actuel, cap!.base, n))}. Aujourd’hui : ${direBut(p, actuel, mesureCap(p, actuel))}.` : `${etapes.filter((e) => e.tenu).length} bornes peintes. Il reste d’autres collines.`)}</p>{(cap?.fini || etapes.length < ANS_CAP) && <button className="v2-ghost clair" onClick={() => setChange(true)}>{cap?.fini ? 'Choisir un autre sentier' : 'Changer de sentier'}</button>}</>
        : c ? <><h3 role="status">{insecable(CAPS[c].nom)}</h3><p className="mots-note">{insecable(`Dans un an : ${direBut(p, c, butCap(c, base, 1))}. Dans cinq : ${direBut(p, c, butCap(c, base, 5))}. ${CAPS[c].effet}, tant que le cap est tenu.`)}</p>{cap && !cap.fini && <p className="mots-note">On change en route : le comité et les voisins le remarqueront.</p>}<button className="v2-primary" onClick={partir}>Suivre ce panneau</button></>
          : <><h3 role="status">Cinq étés pour monter là-haut. Un seul sentier à la fois.</h3><p className="mots-note">Touchez un panneau.</p></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le cap à cinq ans">
      <Scene<MondeSentier> famille="sentier" cle={JSON.stringify(etat)} creer={(u) => u.creerSentier(etat)} regler={(m) => m.regler({ cap: actuel, choisi: actuel ? null : c, etapes: etapes.map((e) => e.tenu) })} vif viser={(m, r) => { const x = m.viser(r); if (x && !actuel && !fin) setC(x); }} vue={(m) => (actuel ? m.vues.route! : m.vues.depart!)} cleVue={actuel ? 'route' : 'depart'} label="Quatre panneaux au pied d’une colline" className="relief-plein" marge={marge(230)} repli={<>{!actuel && <div className="live-places corps">{LES_CAPS.map((k) => <button key={k} onClick={() => setC(k)}>{CAPS[k].nom}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Les bocaux ---------- */
const VIDE: Record<Bocal, number> = { equipe: 0, jeunes: 0, stade: 0, fetes: 0 };
export function BudgetEcran({ p, onChange, onFin }: Props) {
  const b = budgetDe(p), [j, setJ] = useState<Record<Bocal, number>>(() => ({ ...(b?.jetons ?? VIDE) })), [c, setC] = useState<Bocal | null>(null), [dit, setDit] = useState(''), [fin, setFin] = useState(''), v = valeurJeton(p), pris = LISTE_BOCAUX.reduce((n, k) => n + j[k], 0), reste = JETONS - pris;
  const [etat] = useState<EtatBocaux>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), tresorier: autrui(p, 'tresorier:bocaux', 'Philippe', 'staff', { type: 'pull', haut: '#6b5a7a', bas: '#2c3440' }, 61), noms: { equipe: 'Équipe', jeunes: 'Jeunes', stade: 'Stade', fetes: 'Fêtes' } }));
  const mettre = (k: Bocal | null, d = 1) => { if (!k || fin) return; setC(k); setDit(''); if (d > 0 && !reste) { setDit('Plus un jeton. Il faudra en reprendre dans un autre bocal.'); return; } setJ((x) => ({ ...x, [k]: Math.max(0, x[k] + d) })); }, valider = () => { const r = fixerBudget(p, j); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); };
  const corps = (
    <Cadre titre="Les dix jetons" sous={reste ? `${reste} à placer` : 'Tout est placé'} sortie="Plus tard" fin={fin} bouton="Ranger les bocaux" onFin={onFin}>
      <h3 role="status">{insecable(dit || (c ? `${BOCAUX[c].nom} : ${BOCAUX[c].effet.toLowerCase()}` : b ? 'Le trésorier rouvre les bocaux. Il fait la tête, mais il les rouvre.' : 'Dix jetons, quatre bocaux. Ce qui n’a rien le fera savoir.'))}</h3>
      <div className="bocaux-reglage">{LISTE_BOCAUX.map((k) => <div key={k}><button aria-label={`Un jeton de moins pour ${BOCAUX[k].nom.toLowerCase()}`} disabled={!j[k]} onClick={() => mettre(k, -1)}>−</button><b>{j[k]}</b></div>)}</div>
      <p className="mots-note">{insecable(`Touchez un bocal. ${euros(pris * v)} par mois, ${euros(v)} le jeton${b?.sautes ? `. Mois impayés : ${b.sautes}` : ''}${b && Object.values(b.payes).some(Boolean) ? `. Déjà versé : ${euros(Object.values(b.payes).reduce((x, y) => x + y, 0))}` : ''}`)}</p>
      <button className="v2-primary" disabled={!pris} onClick={valider}>{b ? 'Refermer comme ça' : 'Fermer les bocaux'}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le budget de la saison">
      <Scene<MondeBocaux> famille="bocaux" cle={JSON.stringify(etat)} creer={(u) => u.creerBocaux(etat)} regler={(m) => m.regler({ jetons: j, choisi: c, ferme: !!fin })} vif viser={(m, r) => mettre(m.viser(r))} vue={(m) => m.vues.table!} cleVue="table" label="Quatre bocaux et dix jetons sur la table du trésorier" className="relief-plein" marge={marge(fin ? 190 : 280)} repli={<>{!fin && <div className="live-places corps">{LISTE_BOCAUX.map((k) => <button key={k} disabled={!reste} onClick={() => mettre(k)}>{BOCAUX[k].nom}</button>)}</div>}{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le mur aux ficelles ---------- */
export function FicellesEcran({ p, onFin }: Props) {
  const [l] = useState(() => ficelles(p)), [c, setC] = useState<number | null>(null), [etat] = useState<EtatFicelles>(() => ({ graine: graineDe(p.clubId), couleurs: couleurs(p), fiches: l.map((f) => ({ id: f.id, quoi: f.quoi, choix: f.choix, jour: dateCourte(f.date), effets: f.effets })) })), f = c === null ? undefined : l[c];
  const corps = (
    <Cadre titre="Le mur aux ficelles" sous={f ? `${c! + 1} / ${l.length}` : `${l.length} décision${l.length > 1 ? 's' : ''}`} sortie="Sortir" fin="" bouton="Sortir" onFin={onFin}>
      <h3 role="status">{insecable(f ? f.choix : l.length ? 'Chaque fil part d’une chose que vous avez décidée.' : 'Le mur est vide. Pour l’instant, on ne peut rien vous reprocher.')}</h3>
      {f ? <><p className="mots-note">{insecable(`${dateCourte(f.date)} : ${f.quoi.toLowerCase()}. ${f.effets.map((x) => x.texte).join('. ')}`)}</p><div className="entree-choix deux"><button onClick={() => setC((c! + l.length - 1) % l.length)}><strong>Avant</strong></button><button onClick={() => setC((c! + 1) % l.length)}><strong>Après</strong></button></div><button className="v2-ghost clair" onClick={() => setC(null)}>Reculer d’un pas</button></> : l.length > 0 && <p className="mots-note">Touchez une fiche pour suivre ses fils.</p>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le mur aux ficelles">
      <Scene<MondeFicelles> famille="ficelles" cle={JSON.stringify(etat)} creer={(u) => u.creerFicelles(etat)} regler={(m) => m.regler({ choisi: c })} vif viser={(m, r) => { const i = m.viser(r); if (i !== null) setC(i); }} vue={(m) => m.vues[c === null ? 'mur' : `f${c}`]!} cleVue={c === null ? 'mur' : `f${c}`} label="Des fiches épinglées et des fils rouges" className="relief-plein" marge={marge(f ? 290 : 150)} repli={<><ul className="v2-ecoles">{l.map((x, i) => <li key={x.id}><div><strong>{x.choix}</strong><small>{x.effets.map((e) => e.texte).join(' · ')}</small></div><button className="v2-ghost clair" onClick={() => setC(i)}>Suivre</button></li>)}</ul>{corps}</>}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le film ---------- */
/** Le club tel qu'il était : le décor d'aujourd'hui, avec ce qui existait ce jour-là. */
function revivre(e: EtatClub, i: ImageClub): EtatClub {
  return { ...e, village: i.niveau > 2, assises: placesDessinees(i.assises), debout: placesDessinees(i.debout), inst: Object.fromEntries(INSTALLATIONS.map((k, n) => [k, { niveau: i.inst[n] ?? 0, etat: 80 }])) as EtatClub['inst'], chantiers: [], meteo: 'soleil', hiver: false, entrainement: false, match: false, heure: 15, poses: { ...e.poses, ...i.pose, ouvert: !!i.pose.padel }, propre: [], fanions: false, crue: false, drap: null, fete: null, demenage: null, decor: { ...e.decor, jeux: !!i.decor?.jeux, terrasse: i.decor?.terrasse ? { ...i.decor.terrasse } : null, fresque: i.decor?.fresque?.theme ?? null, tribunes: i.decor?.tribunes ?? e.decor.tribunes } };
}
const TITRE_INST = ['Le terrain', 'L’éclairage', 'Les vestiaires', 'La tribune', 'La buvette'];
function quoiDeNeuf(p: Partie, a: ImageClub | undefined, b: ImageClub): string {
  if (!a) return `${b.serie}. C’est ici que tout a commencé.`; const l: string[] = []; b.inst.forEach((n, i) => { if (n > a.inst[i]!) l.push(`${TITRE_INST[i]} ${['a fait peau neuve', 'a changé de visage'][n - 1] ?? 'a grandi'}`); }); if (b.assises + b.debout > a.assises + a.debout) l.push(`${(b.assises + b.debout - a.assises - a.debout).toLocaleString('fr-BE')} places de plus`);
  if (b.pose.padel && !a.pose.padel) l.push('Le padel est là'); if (b.pose.citerne && !a.pose.citerne) l.push('Une citerne derrière le but'); if (b.pose.solaire && !a.pose.solaire) l.push('Des panneaux sur le toit'); if (b.pose.cameras && !a.pose.cameras) l.push('Des caméras à l’entrée'); if (b.pose.local && !a.pose.local) l.push('Le kop a son local'); if (b.decor?.fresque && !a.decor?.fresque) l.push('Un mur peint'); if (b.decor?.terrasse && !a.decor?.terrasse) l.push('Une terrasse au soleil'); if (b.decor?.jeux && !a.decor?.jeux) l.push('Des jeux pour les petits');
  if (b.niveau !== a.niveau) l.unshift(`${b.niveau < a.niveau ? 'Montée' : 'Descente'} : ${b.serie}`); return l.length ? `${l.slice(0, 2).join('. ')}.` : selonClub(p, 'Rien n’a bougé. Même le banc.', 'Rien n’a bougé, sauf les abonnements.');
}
export function FilmEcran({ p, onFin }: Props) {
  const [l] = useState(() => leFilm(p)), [e0] = useState(() => etatClub(p)), [i, setI] = useState(0), [joue, setJoue] = useState(false), img = l[Math.min(i, l.length - 1)]!, etat = revivre(e0, img), dernier = i >= l.length - 1;
  useEffect(() => { if (!joue) return; if (dernier) { setJoue(false); return; } const t = setTimeout(() => setI((x) => Math.min(l.length - 1, x + 1)), animationsReduites() ? 3200 : 2100); return () => clearTimeout(t); }, [joue, i]);
  const corps = (
    <Cadre titre="Le film du club" sous={dateCourte(img.date) + ' ' + img.date.slice(0, 4)} sortie="Rallumer" fin="" bouton="Rallumer" onFin={onFin}>
      <h3 role="status">{insecable(quoiDeNeuf(p, l[i - 1], img))}</h3>
      <div className="film-bande" aria-hidden="true">{l.map((x, k) => <i key={x.date} className={k <= i ? 'vu' : ''} />)}</div>
      <div className="entree-choix trois"><button disabled={!i} onClick={() => { setJoue(false); setI(i - 1); }}><strong>Reculer</strong></button><button onClick={() => { if (dernier) setI(0); setJoue(!joue); }}><strong>{joue ? 'Pause' : dernier && i ? 'Revoir' : 'Lancer'}</strong></button><button disabled={dernier} onClick={() => { setJoue(false); setI(i + 1); }}><strong>Avancer</strong></button></div>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le film du club">
      <Scene<MondeClub> famille="film" cle={empreinte(etat)} creer={(u) => u.creerClub(etat)} regler={(m) => m.regler(etat)} vif vue={(m) => ({ ...m.vues.club!, p: Math.min(m.vues.club!.p, 135), l: Math.min(m.vues.club!.l, 210) })} cleVue="film" label="Le club, année après année" className="relief-plein" marge={marge(210)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/** « Voir loin » : dans la page du comité. */
export function CapCarte({ p }: { p: Partie }) {
  const c = p.cap?.cap, b = budgetDe(p), f = ficelles(p), film = filmPret(p);
  return (
    <Card title="Voir loin">
      <ul className="v2-ecoles">
        <li><div><strong>Le cap à cinq ans</strong><small>{insecable(c && !c.fini ? `${CAPS[c.quoi].nom}, ${c.etapes.filter((e) => e.tenu).length} borne${c.etapes.filter((e) => e.tenu).length > 1 ? 's' : ''} sur ${c.etapes.length}` : c?.fini ? 'Au bout du sentier. Un autre ?' : 'Quatre panneaux au pied d’une colline')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'cap' })}>{c && !c.fini ? 'Regarder' : 'Choisir'}</button></li>
        <li><div><strong>Les dix jetons</strong><small>{insecable(b ? LISTE_BOCAUX.map((k) => `${BOCAUX[k].nom.replace(/^L[ae’]s? ?/, '')} ${b.jetons[k]}`).join(' · ') : 'Le budget de la saison, dans quatre bocaux')}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'budget' })}>{b ? 'Rouvrir' : 'Répartir'}</button></li>
        <li><div><strong>Le mur aux ficelles</strong><small>{f.length ? `${f.length} décision${f.length > 1 ? 's' : ''} et leurs suites` : 'Encore vide'}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'ficelles' })}>Suivre</button></li>
        <li><div><strong>Le film du club</strong><small>{insecable(film ? `${leFilm(p).length} images depuis vos débuts` : 'Il commencera au premier changement du stade')}</small></div><button className="v2-ghost" disabled={!film} onClick={() => allerA({ quoi: 'film' })}>Projeter</button></li>
      </ul>
    </Card>
  );
}
