/** Un joueur, en tête à tête : le travail en plus après la séance, et l'entretien au bureau. */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ageDe, arreterTravail, assurerMemoire, auTravail, avisTravail, bureauDe, caractereJoueur, convoquer, donnerTravail, empechementBureau, EXERCICES, exercicesDe, membre, motEntree, PHRASES, placesTravail, playerAbility, portraitOf, souvenirDe, surDix, travailDe,
  type Exercice, type Partie, type Phrase, type Reponse, type Sujet,
} from '@president-fc/engine';
import { autrui, moiDe } from '../moi.ts';
import { animationsReduites } from '../reglages.ts';
import { insecable, POSTES } from '../ui.tsx';
import { Visage } from '../Visage.tsx';
import type { MondeEntretien } from './entretien.ts';
import type { EtatExercice, MondeExercice } from './exercice.ts';
import { graineDe } from './etat.ts';
import { Icone, Scene } from './Relief.tsx';

interface Props { p: Partie; onChange: (t?: string) => void; onFin: () => void }
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [-460, 0]);
const deux = (c: readonly [string, string]): [string, string] => [c[0], c[1]];

/** Le premier à qui ça servirait : le jeune qui a le plus de marge. */
const conseille = (p: Partie, l: string[]): string => [...l].sort((a, b) => { const v = (id: string) => { const j = p.players[id]!; return (j.potential - playerAbility(j)) * (ageDe(j, p.date) <= 23 ? 1.6 : 1) - (j.injuryDays > 0 ? 20 : 0); }; return v(b) - v(a); })[0]!;
const meilleurExo = (p: Partie, id: string): Exercice => { const t = travailDe(p, id); if (t) return t.ex; const l = exercicesDe(p.players[id]!), pos = p.players[id]!.position, prefere: Exercice = pos === 'GK' ? 'arrets' : pos === 'ST' ? 'tirs' : pos === 'CB' ? 'tetes' : pos === 'W' || pos === 'FB' ? 'centres' : 'placement'; return l.includes(prefere) ? prefere : l[0]!; };

export function TravailEcran({ p, id, onChange, onFin }: Props & { id?: string }) {
  const eff = (p.squads[p.clubId] ?? []).filter((x) => p.players[x]), la = auTravail(p), max = placesTravail(p);
  const [sel, setSel] = useState(() => (id && eff.includes(id) ? id : la[0] ?? conseille(p, eff))), [ex, setEx] = useState<Exercice>(() => meilleurExo(p, sel)), [mot, setMot] = useState(''), [faits, setFaits] = useState<boolean[]>([]), bande = useRef<HTMLDivElement>(null);
  const j = p.players[sel]!, t = travailDe(p, sel), ici = t?.ex === ex, avis = avisTravail(p, sel, ex), n = surDix(p, sel, ex), club = p.pyramid.clubs[p.clubId]!, coach = portraitOf(`${p.seed}:${membre(p, 'entraineur')?.id ?? 'coach'}`, { kind: 'staff' });
  useEffect(() => { bande.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, []);
  const ordre = useRef([...la, ...eff.filter((x) => !la.includes(x)).sort((a, b) => ageDe(p.players[a]!, p.date) - ageDe(p.players[b]!, p.date))]).current;
  const etat: EtatExercice = { graine: graineDe(`${sel}:${ex}`), ex, couleurs: deux(club.colors), club: club.short, lui: autrui(p, sel, j.lastName, 'player', { type: 'joueur', haut: club.colors[0], bas: club.colors[1] }), coach: { peau: coach.skin, cheveux: coach.hairColor } };
  const dit = useCallback((k: number, f: boolean[]) => { setFaits((v) => (animationsReduites() || (k > 0 && v.length === 10) ? v : f)); }, []);
  const prendre = (x: string) => { setSel(x); setEx(meilleurExo(p, x)); setMot(''); setFaits([]); };
  const garder = () => { const r = donnerTravail(p, sel, ex); setMot(r.texte); if (r.ok) onChange(); };
  const fixe = animationsReduites(), points = Array.from({ length: 10 }, (_, i) => (fixe ? (i < n ? 'bon' : 'rate') : i < faits.length ? (faits[i] ? 'bon' : 'rate') : ''));
  const corps = (
    <>
      <div className="mots-haut"><div><strong>Après la séance</strong></div><button onClick={onFin}>Fermer</button></div>
      <div className="mots-bas entree travail">
        <div className="travail-bande" ref={bande}>{ordre.map((x) => { const q = p.players[x]!; return <button key={x} aria-pressed={sel === x} className={travailDe(p, x) ? 'garde' : ''} onClick={() => prendre(x)}><Visage p={p} id={x} nom={`${q.firstName} ${q.lastName}`} genre="player" taille={38} /><span>{q.lastName}</span></button>; })}</div>
        <div className="travail-dix" role="img" aria-label={`${n} réussis sur 10`}>{points.map((c, i) => <i key={i} className={c} />)}<b>{n}/10</b></div>
        <p role="status">{mot || (t && ici ? (j.injuryDays > 0 ? 'Il est blessé. Il reprendra à son retour.' : t.acquis ? `${t.seances} soirs de travail. Il réussissait ${t.depart} fois sur 10 au début.` : t.seances ? `${t.seances} soir${t.seances > 1 ? 's' : ''} de travail. ${avis.texte}` : 'Il commence au prochain entraînement.') : avis.texte)}</p>
        <div className="entree-choix exos" role="radiogroup" aria-label="Le geste à travailler">{exercicesDe(j).map((x) => <button key={x} role="radio" aria-checked={ex === x} className={ex === x ? 'on' : ''} onClick={() => { setEx(x); setMot(''); setFaits([]); }}><strong>{EXERCICES[x].nom}</strong></button>)}</div>
        {t && ici ? <button className="clair" onClick={() => { arreterTravail(p, sel); setMot(`${j.lastName} rentre avec les autres.`); onChange(); }}>Arrêter le travail en plus</button>
          : <button className="v2-primary" disabled={avis.marge === 'aucune' || j.injuryDays > 0 || (!t && la.length >= max)} onClick={garder}>{j.injuryDays > 0 ? 'Il est blessé' : avis.marge === 'aucune' ? 'Rien de plus à gagner ici' : !t && la.length >= max ? `${max} joueurs restent déjà, c’est le maximum` : t ? 'Changer de geste' : 'Le garder après chaque séance'}</button>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots" role="dialog" aria-modal="true" aria-label="Le travail en plus" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeExercice> famille="exercice" cle={JSON.stringify(etat)} creer={(u) => u.creerExercice(etat)} regler={(m) => m.regler(n, dit)} vue={(m) => m.vues.geste!} cleVue={ex} vif label={`${j.firstName} ${j.lastName} répète le même geste`} className="relief-plein" marge={marge(330)} repli={corps}>{corps}</Scene>
    </div>
  );
}

const SUJETS: [Sujet, string, string][] = [['rassurer', 'coeur', 'Rassurer'], ['recadrer', 'sifflet', 'Recadrer'], ['avenir', 'maillot', 'L’avenir']];
export function ConvocationEcran({ p, id, onChange, onFin }: Props & { id: string }) {
  const j = p.players[id], [bloque] = useState(() => empechementBureau(p, id)), [accueil] = useState(() => (bloque || !j ? null : { mot: motEntree(p, id), souvenir: souvenirDe(p, id) }));
  const [sujet, setSujet] = useState<Sujet>('rassurer'), [r, setR] = useState<Reponse | null>(null), bouton = useRef<HTMLButtonElement>(null);
  const [etat] = useState(() => {
    if (!accueil || !j) return null; const club = p.pyramid.clubs[p.clubId]!, b = bureauDe(p), mois = Number(p.date.slice(5, 7));
    return { fort: ['fier', 'meneur'].includes(caractereJoueur(p, id)), lui: autrui(p, id, j.lastName, 'player', { type: 'training', haut: club.colors[0], bas: '#2c3440' }), bureau: { graine: graineDe(p.clubId) + 3, couleurs: deux(club.colors), rang: b.decor, club: club.short, plis: 1, appels: 0, trophees: Math.min(8, assurerMemoire(p).trophees.length), fanions: Math.min(5, b.fanions), photos: (p.photos ?? []).slice(-4), ...moiDe(p), nuit: mois >= 11 || mois <= 2 } };
  });
  useEffect(() => { if (!etat) onFin(); }, []);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [r]);
  if (!etat || !accueil || !j) return null;
  const dire = (f: Phrase) => { const x = convoquer(p, id, f); if (!x) { onFin(); return; } setR(x); onChange(); };
  const vue = !r ? 'parler' : r.reaction === 'parti' ? 'sortie' : 'reponse';
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong></div>{!r && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree convocation">
        {r ? (
          <>
            <h3 role="status">{insecable(r.texte)}</h3>
            <div className="zone-bilan"><span>Moral <b>{r.moral > 0 ? `+ ${r.moral}` : r.moral < 0 ? `− ${-r.moral}` : 'inchangé'}</b></span></div>
            <button ref={bouton} className="v2-primary" onClick={onFin}>{r.reaction === 'parti' ? 'Rester seul un moment' : 'Le raccompagner'}</button>
          </>
        ) : (
          <>
            <h3>{accueil.souvenir?.texte ?? insecable(accueil.mot)}</h3>
            {accueil.souvenir && <p>{accueil.mot}</p>}
            <div className="live-places" role="tablist" aria-label="De quoi lui parler">{SUJETS.map(([k, i, n]) => <button key={k} role="tab" aria-selected={sujet === k} className={sujet === k ? 'on' : ''} onClick={() => setSujet(k)}><Icone n={i} />{n}</button>)}</div>
            <div className="entree-choix horaire">{PHRASES[sujet].map(([f, dit, note]) => <button key={f} onClick={() => dire(f)}><strong>{insecable(dit)}</strong><small>{note}</small></button>)}</div>
          </>
        )}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`${j.lastName} dans votre bureau, ${POSTES[j.position]}`} onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeEntretien> famille="entretien" cle={JSON.stringify(etat)} creer={(u) => u.creerEntretien(etat)} regler={(m) => m.jouer(r?.reaction ?? null)} vue={(m) => m.vues[vue]!} cleVue={vue} label="Le joueur assis devant votre bureau" className="relief-plein" marge={marge(300)} repli={corps}>{corps}</Scene>
    </div>
  );
}
