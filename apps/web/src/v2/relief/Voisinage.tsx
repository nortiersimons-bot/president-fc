/** Autour de nous : la grille d'un club qui ferme, le samedi sans arbitres et le tableau des divisions. */
import { useEffect, useRef, useState } from 'react';
import {
  accueillirOrphelins, actionsSifflet, aspectVoisin, clubEnFermeture, coupureADire, coupureDeSerie, coutOrphelins, distance, GROUPES_ORPHELINS, greveCetteSemaine, motTravaux, PLACES_ORPHELINS, reformeADire, reformeEnPlace, rendreSifflet, rivalite, seriesTable, siffletOuvert, tableauVu,
  arbitreDuMatch, type GroupeOrphelin, type Partie,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe } from '../moi.ts';
import { allerA } from '../nav.ts';
import { Card, couleurRepere, dateCourte, insecable } from '../ui.tsx';
import type { Aimant, EtatAimants, MondeAimants } from './aimants.ts';
import { Cadre, couleurs, marge, type Props } from './Encadrement.tsx';
import { graineDe } from './etat.ts';
import type { EtatGrille, MondeGrille } from './grille.ts';
import { Scene } from './Relief.tsx';
import type { EtatSifflet, MondeSifflet } from './sifflet.ts';

/* ---------- La grille ---------- */
const GR = Object.keys(GROUPES_ORPHELINS) as GroupeOrphelin[];
export function OrphelinsEcran({ p, onChange, onFin }: Props) {
  const [f] = useState(() => clubEnFermeture(p)), [l, setL] = useState<GroupeOrphelin[]>([]), [dit, setDit] = useState(''), [fin, setFin] = useState(''); useEffect(() => { if (!f) onFin(); }, []);
  const [etat] = useState<EtatGrille | null>(() => { if (!f) return null; const q = (k: string, n: string, g: 'supporter' | 'player' | 'staff', type: 'joueur' | 'training' | 'pull', age: number, haut: string) => { const x = autrui(p, `orphelin:${f.id}:${k}`, n, g, { type, haut, bas: '#2c3440' }, age); return { traits: age < 12 ? { ...x.traits, barbe: 'aucune' as const, lunettes: false } : x.traits, habit: x.habit }; }, [c1, c2] = f.couleurs; return { graine: graineDe(f.id), couleurs: couleurs(p), eux: f.couleurs, nom: f.nom, moi: moiDe(p), gamins: ['Tom', 'Léa', 'Nino'].map((n, i) => q(`g${i}`, n, 'supporter', 'joueur', 9, i % 2 ? c2 : c1)), joueurs: ['Marc', 'Greg'].map((n, i) => q(`j${i}`, n, 'player', 'training', 24, c1)), benevoles: ['Josiane', 'Roger'].map((n, i) => q(`b${i}`, n, 'staff', 'pull', 58 + i * 5, i ? '#6b5a7a' : '#5e7a5a')) }; }); if (!f || !etat) return null;
  const basculer = (k: GroupeOrphelin | null) => { if (!k || fin) return; setDit(''); if (l.includes(k)) { setL(l.filter((x) => x !== k)); return; } if (l.length >= PLACES_ORPHELINS) { setDit('Il n’y a que deux portemanteaux libres. Il faut choisir.'); return; } setL([...l, k]); }, emmener = () => { const r = accueillirOrphelins(p, l); if (r.ok) { setFin(r.texte); onChange(); } else setDit(r.texte); }, c = coutOrphelins(p, l);
  const corps = (
    <Cadre titre={f.nom} sous="Ferme en juin" sortie="Repasser" fin={fin} bouton="Rentrer avec eux" onFin={onFin}>
      <h3 role="status">{insecable(dit || (l.length ? l.map((k, i) => (i ? GROUPES_ORPHELINS[k].nom.toLowerCase() : GROUPES_ORPHELINS[k].nom)).join(' et ') : '« On ne sait pas où aller samedi. » Vous avez de la place pour deux groupes.'))}</h3>
      <div className="entree-choix trois">{GR.map((k) => <button key={k} aria-pressed={l.includes(k)} className={l.includes(k) ? 'motif-choisi' : ''} onClick={() => basculer(k)}><strong>{GROUPES_ORPHELINS[k].nom}</strong><small>{GROUPES_ORPHELINS[k].effet}</small></button>)}</div>
      <button className="v2-primary" disabled={!l.length} onClick={emmener}>{c ? `Les emmener, ${euros(c)}` : 'Les emmener'}</button>
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`${f.nom} ferme`}>
      <Scene<MondeGrille> famille="grille" cle={JSON.stringify(etat)} creer={(u) => u.creerGrille(etat)} regler={(m) => m.regler({ choisis: l, parti: !!fin })} vif viser={(m, r) => basculer(m.viser(r))} vue={(m) => m.vues.grille!} cleVue="grille" label="Trois groupes attendent devant une grille fermée" className="relief-plein" marge={marge(fin ? 200 : 330)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le sifflet ---------- */
export function SiffletEcran({ p, onChange, onFin }: Props) {
  const [g] = useState(() => siffletOuvert(p)), [l] = useState(() => (g ? actionsSifflet(p) : [])), [i, setI] = useState(0), [r, setR] = useState<boolean[]>([]), [fin, setFin] = useState(''), rendu = useRef(false); useEffect(() => { if (!g) onFin(); }, []);
  const [etat] = useState<EtatSifflet | null>(() => { if (!g) return null; const [c1, c2] = couleurs(p), a = arbitreDuMatch(p, { homeId: p.clubId, awayId: p.clubId, date: p.date }); return { graine: graineDe(p.clubId), couleurs: [c1, c2], moi: moiDe(p), arbitre: autrui(p, a.id, a.nom.split(' ')[0]!, 'staff', { type: 'pull', haut: '#3f4c5e', bas: '#2c3440' }, 45), petits: ['Zoé', 'Nino', 'Sam', 'Léa'].map((n, k) => { const x = autrui(p, `sifflet:${n}`, n, 'supporter', { type: 'joueur', haut: k % 2 ? c2 : c1, bas: '#22282b' }, 9); return { traits: { ...x.traits, barbe: 'aucune' as const, lunettes: false }, habit: x.habit }; }) }; }); if (!g || !etat) return null;
  const x = l[i]!, rep = r[i], repondre = (b: boolean) => { if (rep === undefined) setR([...r, b]); }, suite = () => { if (i < l.length - 1) { setI(i + 1); return; } if (rendu.current) return; rendu.current = true; const z = rendreSifflet(p, r); setFin(z.texte); onChange(); };
  const corps = (
    <Cadre titre="Sans arbitres" sous={`Action ${i + 1} sur ${l.length}`} sortie={r.length ? undefined : 'Pas aujourd’hui'} fin={fin} bouton="Rendre le sifflet" onFin={onFin}>
      {rep === undefined ? <><h3 role="status">{insecable(`${x.quoi}.`)}</h3><p className="mots-note">Regardez bien. Eux n’ont qu’une seconde.</p><div className="entree-choix deux"><button onClick={() => repondre(true)}><strong>Siffler</strong></button><button onClick={() => repondre(false)}><strong>Laisser jouer</strong></button></div></>
        : <><h3 role="status">{insecable(x.apres)}</h3><p className="mots-note">{rep === x.faute ? 'L’arbitre hoche la tête, sans lâcher son café.' : 'L’arbitre tousse. C’était l’inverse.'}</p><button className="v2-primary" onClick={suite}>{i < l.length - 1 ? 'Action suivante' : 'Souffler un peu'}</button></>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Un samedi sans arbitres">
      <Scene<MondeSifflet> famille="sifflet" cle={JSON.stringify(etat)} creer={(u) => u.creerSifflet(etat)} regler={(m) => m.regler({ action: x.id, reponse: rep ?? null })} vif vue={(m) => m.vues.pre!} cleVue="pre" label="Des gamins jouent, vous tenez le sifflet" className="relief-plein" marge={marge(230)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- Le tableau ---------- */
function aimantsDe(p: Partie): EtatAimants {
  const c = coupureDeSerie(p), s = p.pyramid.series[p.seriesId]!, cl = (id: string) => p.pyramid.clubs[id]!, un = (id: string, de: number | null, a: number | null): Aimant => ({ id, nom: cl(id).short, nous: id === p.clubId, couleur: couleurRepere(cl(id).colors), de, a }), base = { graine: graineDe(p.clubId), couleurs: couleurs(p), moi: moiDe(p) };
  if (c) { const t = seriesTable(p.pyramid, p.seriesId); return { ...base, mode: 'coupure', gauche: s.name, droite: '', aimants: t.map((r, i) => ({ ...un(r.clubId, i, i), nom: `${i + 1}. ${cl(r.clubId).short}, ${r.points}` })) }; }
  const avant = p.pyramid.reforme?.avant ?? {}, d = avant[p.clubId], anciens = d ? Object.entries(avant).filter(([, x]) => x === d).map(([id]) => id).filter((id) => p.pyramid.clubs[id]).sort((a, b) => cl(a).short.localeCompare(cl(b).short)) : [], neufs = [...s.clubIds].sort((a, b) => cl(a).short.localeCompare(cl(b).short)), tous = [...new Set([...anciens, ...neufs])];
  return { ...base, mode: 'reforme', gauche: 'Avant', droite: s.name.replace('Division ', 'D'), aimants: tous.map((id) => un(id, anciens.includes(id) ? anciens.indexOf(id) : null, neufs.includes(id) ? neufs.indexOf(id) : null)) };
}
export function DivisionsEcran({ p, onChange, onFin }: Props) {
  const [etat] = useState(() => aimantsDe(p)), [fait, setFait] = useState(false), [qui, setQui] = useState<string | null>(null), c = coupureDeSerie(p), coupe = etat.mode === 'coupure', clubQui = qui ? p.pyramid.clubs[qui] : null, bouger = () => { setFait(true); tableauVu(p); onChange(); };
  const arrives = etat.aimants.filter((x) => x.de === null).length;
  const corps = (
    <Cadre titre={coupe ? 'Le fil rouge' : 'Les divisions'} sous={coupe ? 'Après 22 journées' : 'Douze par série'} sortie="Sortir" fin="" bouton="Sortir" onFin={onFin}>
      <h3 role="status">{insecable(clubQui && qui !== p.clubId ? `${clubQui.name}, ${Math.max(1, distance(p, p.clubId, qui!))} km${rivalite(p, qui!) >= 50 ? ', un derby' : ''}` : clubQui ? 'Vous. L’aimant tient mieux que les autres.' : !fait ? (coupe ? 'La fédération arrive avec un fil rouge et des ciseaux.' : 'Les séries se refont. Quelqu’un a sorti tous les aimants.') : coupe ? (c?.haut ? 'Au-dessus du fil. Dix matchs entre les six premiers, avec vos points.' : 'Sous le fil. Dix matchs pour rester, avec vos points.') : `${arrives} nouvelles têtes, moins de route, plus de voisins.`)}</h3>
      {fait ? <p className="mots-note">Touchez un aimant pour savoir d’où il vient.</p> : <button className="v2-primary" onClick={bouger}>{coupe ? 'Tendre le fil' : 'Déplacer les aimants'}</button>}
    </Cadre>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="Le tableau des divisions">
      <Scene<MondeAimants> famille="aimants" cle={JSON.stringify(etat)} creer={(u) => u.creerAimants(etat)} regler={(m) => m.regler({ fait, choisi: qui })} vif viser={(m, r) => { const x = m.viser(r); if (x && fait) setQui(x); }} vue={(m) => m.vues.tableau!} cleVue="tableau" label="Un tableau blanc avec un aimant par club" className="relief-plein" marge={marge(170)} repli={<><ol className="mots-note">{[...etat.aimants].filter((x) => x.a !== null).sort((x, y) => x.a! - y.a!).map((x) => <li key={x.id}>{x.nom}</li>)}</ol>{corps}</>}>{corps}</Scene>
    </div>
  );
}

/** « Autour de nous » : dans la page du village. */
export function VoisinageCarte({ p }: { p: Partie }) {
  const f = clubEnFermeture(p), g = siffletOuvert(p), s = greveCetteSemaine(p), t = Object.entries(p.voisinage?.aspects ?? {}).filter(([id, a]) => a.date && p.pyramid.clubs[id] && !p.pyramid.clubs[id]!.fusionne).sort((a, b) => b[1].date!.localeCompare(a[1].date!) || distance(p, p.clubId, a[0]) - distance(p, p.clubId, b[0])).slice(0, 4), tableau = reformeADire(p) || !!coupureDeSerie(p) || (reformeEnPlace(p) && !!p.pyramid.series[p.seriesId]?.phases);
  if (!f && !g && !s && !t.length && !tableau) return null;
  return (
    <Card title="Autour de nous">
      <ul className="v2-ecoles">
        {f && <li><div><strong>{f.nom} ferme</strong><small>Des gens attendent devant la grille</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'orphelins' })}>Y aller</button></li>}
        {s && <li><div><strong>Week-end sans arbitres</strong><small>{insecable(`Le ${dateCourte(s.date)}, ils passent au club sans sifflet`)}</small></div></li>}
        {g && <li><div><strong>Un samedi sans arbitres</strong><small>Le sifflet est sur le banc, les gamins sont prêts</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'sifflet' })}>Le prendre</button></li>}
        {tableau && <li><div><strong>Le tableau des divisions</strong><small>{coupureDeSerie(p) ? 'La série est coupée en deux' : 'Douze clubs par série'}</small></div><button className="v2-ghost" onClick={() => allerA({ quoi: 'divisions' })}>{reformeADire(p) || coupureADire(p) ? 'Découvrir' : 'Revoir'}</button></li>}
        {t.map(([id, a]) => <li key={id}><div><strong>{p.pyramid.clubs[id]!.short}</strong><small>{insecable(`${motTravaux(a.quoi!)}, ${distance(p, p.clubId, id)} km`)}</small></div></li>)}
      </ul>
    </Card>
  );
}
export const travauxDe = (p: Partie, id: string): string => { const a = aspectVoisin(p, id); return a.quoi ? motTravaux(a.quoi) : ''; };
