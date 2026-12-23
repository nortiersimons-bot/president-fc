/** Chercher des joueurs : la vidéo du recruteur, l'ami bien renseigné, et la journée de détection. */
import { useEffect, useRef, useState } from 'react';
import {
  ageInconnu, assurerInformateurs, coutDetection, detectionEnCours, enPro, exerciceSuivant, EXOS, extraits, garderInconnus, GARDES_MAX, inconnus, motTuyau, NOMS_EXOS, nomRecruteur, notes, ouvrirDetection, portraitOf, prixVerre, regarderDePres, regardsRestants, repondreTuyau, reputation, SOURCES, tuyauEnCours,
  type Partie, type Regard, type ReponseTuyau,
} from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { autrui, moiDe, traitsDe } from '../moi.ts';
import { insecable, POSTES } from '../ui.tsx';
import { graineDe } from './etat.ts';
import type { EtatExtrait, MondeExtrait } from './extrait.ts';
import type { EtatInconnus, MondeInconnus } from './inconnus.ts';
import { Scene } from './Relief.tsx';
import type { MondeSoiree } from './soirees.ts';

interface Props { p: Partie; onChange: (t?: string) => void; onFin: () => void }
const marge = (h: number) => (): [number, number] => (innerWidth < 900 ? [0, h] : [-460, 0]);
const deux = (c: readonly [string, string]): [string, string] => [c[0], c[1]];

const pale = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) > 165; };

/* ---------- Trois actions ---------- */
export function ExtraitEcran({ p, id, onFin }: Props & { id: string }) {
  const [i, setI] = useState(0), j = p.players[id], c = p.mercato?.candidats.find((x) => x.playerId === id), [l] = useState(() => (j ? extraits(p, id) : [])), x = l[i];
  useEffect(() => { if (!x) onFin(); }, []);
  if (!j || !x) return null;
  const eux = c?.origine ? p.pyramid.clubs[c.origine]!.colors : (['#e9e6dc', '#2b333c'] as [string, string]), grand = !!c?.origine && c.niveauOrigine <= 2;
  const etat: EtatExtrait = { graine: graineDe(id) + i, grand, tenue: deux(eux), autre: pale(eux[0]) ? ['#2f6fb2', '#ffffff'] : ['#f1efe6', '#2b333c'], lui: traitsDe(portraitOf(`${p.seed}:${id}`, { kind: 'player' })), geste: x.geste, ok: x.ok };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{j.firstName} {j.lastName}</strong><b>{x.minute}'</b></div><button onClick={onFin}>Fermer</button></div>
      <div className="mots-bas entree extrait">
        <div className="live-places" role="tablist" aria-label="Les trois actions">{l.map((y, k) => <button key={k} role="tab" aria-selected={i === k} className={i === k ? 'on' : ''} onClick={() => setI(k)}>{y.titre}</button>)}</div>
        <h3 role="status">{x.texte}</h3>
        <button className="v2-primary" onClick={() => (i < 2 ? setI(i + 1) : onFin())}>{i < 2 ? 'Action suivante' : 'Refermer la vidéo'}</button>
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule filme" role="dialog" aria-modal="true" aria-label={`Trois actions de ${j.lastName}`} onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeExtrait> famille="extrait" cle={JSON.stringify(etat)} creer={(u) => u.creerExtrait(etat)} vif vue={(m) => m.vues.action!} cleVue={String(i)} label={`${x.titre}. ${grand ? 'Images de la télévision' : `Filmé par ${nomRecruteur(p).toLowerCase()}`}`} className="relief-plein" marge={marge(220)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- L'ami bien renseigné ---------- */
const REPONSES: [ReponseTuyau, number][] = [['noter', 1], ['verre', 0], ['non', 2]];
export function TuyauEcran({ p, onChange, onFin }: Props) {
  const [t] = useState(() => { const x = tuyauEnCours(p); return x ? { ...x, mot: motTuyau(p), avis: reputation(p, x.de), nom: assurerInformateurs(p).gens[x.de].nom } : null; }), [r, setR] = useState<{ n: number; texte: string } | null>(null), [refus, setRefus] = useState(''), bouton = useRef<HTMLButtonElement>(null);
  const [etat] = useState(() => { if (!t) return null; const nous = p.pyramid.clubs[p.clubId]!, eux = p.pyramid.clubs[t.club]!; return { graine: graineDe(t.club + t.date), couleurs: deux(nous.colors), autres: deux(eux.colors), nous: nous.short, eux: eux.short, chic: enPro(p), moi: moiDe(p), lui: autrui(p, `tuyau:${p.clubId}:${t.de}`, t.nom, 'supporter', t.de === 'arbitre' ? { type: 'training', haut: '#22272c' } : t.de === 'ancien' ? { type: 'training', haut: nous.colors[0] } : {}, t.de === 'ancien' ? 52 : 60), visiteurs: [], notres: ['a', 'b'].map((x) => autrui(p, `habitue:${p.clubId}:${x}`, '', 'supporter')) }; });
  useEffect(() => { if (!t) onFin(); }, []);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [r]);
  if (!t || !etat) return null;
  const noms: Record<ReponseTuyau, string> = { noter: 'Noter le nom', verre: `Lui offrir un verre, ${euros(prixVerre(p))}`, non: 'Laisser tomber' };
  const dire = (x: ReponseTuyau, n: number) => { const y = repondreTuyau(p, x); if (!y.ok) { setRefus(y.texte); return; } setR({ n, texte: y.texte }); onChange(); };
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{t.nom}</strong></div>{!r && <button onClick={onFin}>Plus tard</button>}</div>
      <div className="mots-bas entree tuyau">
        <h3 role="status">{insecable(r?.texte ?? t.mot)}</h3>
        {r ? <button ref={bouton} className="v2-primary" onClick={onFin}>Finir son verre</button> : <><p>{SOURCES[t.de]}. {t.avis}</p>{refus && <p className="panne-mot" role="status">{refus}</p>}<div className="tuyau-choix">{REPONSES.map(([x, n]) => <button key={x} onClick={() => dire(x, n)}>{noms[x]}</button>)}</div></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label={`${t.nom} a quelque chose à vous dire`} onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeSoiree> famille="bar" cle={JSON.stringify(etat)} creer={(u) => u.creerBar(etat)} regler={(w) => w.jouer(r?.n ?? null)} vue={(w) => w.vues[r ? 'reponse' : 'salle']!} cleVue={r ? 'reponse' : 'salle'} label="Au comptoir, il baisse la voix" className="relief-plein" marge={marge(310)} repli={corps}>{corps}</Scene>
    </div>
  );
}

/* ---------- La journée de détection ---------- */
const Points = ({ l }: { l: Regard[] }) => <span className="det-notes" aria-hidden="true">{EXOS.map((e) => { const x = l.find((y) => y.exo === e); return <i key={e} className={x ? `n${x.note}` : ''} />; })}</span>;
export function DetectionEcran({ p, onChange, onFin }: Props) {
  const [, redraw] = useState(0), [sel, setSel] = useState<number | null>(null), [pris, setPris] = useState<number[]>([]), [fin, setFin] = useState<string | null>(null), [refus, setRefus] = useState(''), d = detectionEnCours(p), [liste, setListe] = useState(() => (d ? inconnus(p) : null));
  const club = p.pyramid.clubs[p.clubId]!, exo = d && d.etape < 3 ? EXOS[d.etape]! : 'fin', reste = d ? regardsRestants(p) : 0, bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [fin, d?.etape]);
  const commencer = () => { const r = ouvrirDetection(p); if (!r.ok) { setRefus(r.texte); return; } setListe(inconnus(p)); onChange(); };
  const montre = liste ?? [], etat: EtatInconnus = { graine: graineDe(p.clubId) + 5, couleurs: deux(club.colors), club: club.short, joueurs: montre.map((x) => { const t = portraitOf(`${p.seed}:detection${p.detection?.annee}:${x.n}`, { kind: 'player' }); return { peau: t.skin, cheveux: t.hairColor, vu: x.vu }; }) };
  const vus = d ? montre.filter((x) => EXOS.some((e) => d.regards[e].includes(x.n))).map((x) => ({ x, l: notes(p, x.n, montre) })).sort((a, b) => b.l.reduce((s, y) => s + y.note, 0) - a.l.reduce((s, y) => s + y.note, 0)) : [];
  const toucher = (n: number) => { if (exo === 'fin') { setPris(pris.includes(n) ? pris.filter((y) => y !== n) : pris.length < GARDES_MAX ? [...pris, n] : pris); return; } if (regarderDePres(p, n)) { redraw((v) => v + 1); onChange(); } setSel(n); };
  const choisi = sel ? montre[sel - 1] : null, parole = choisi && d && exo !== 'fin' ? notes(p, choisi.n, montre).find((y) => y.exo === exo) : null, montres = fin ? pris : exo === 'fin' ? pris : d ? d.regards[exo] : [];
  const corps = !liste || !d && !fin ? (
    <>
      <div className="mots-haut"><div><strong>Journée de détection</strong></div><button onClick={onFin}>Plus tard</button></div>
      <div className="mots-bas entree detection"><h3>Trente inconnus, trois exercices, et vous n’avez que deux yeux.</h3><p>Vous regarderez cinq joueurs de près à chaque exercice. À la fin, vous pourrez en garder trois.</p>{refus && <p className="panne-mot" role="status">{refus}</p>}<button className="v2-primary" onClick={commencer}>Ouvrir les inscriptions, {euros(coutDetection(p))}</button></div>
    </>
  ) : (
    <>
      <div className="mots-haut"><div><strong>{fin ? 'La journée est finie' : exo === 'fin' ? 'Qui garder ?' : NOMS_EXOS[exo]}</strong>{!fin && exo !== 'fin' && <b>{reste} regard{reste > 1 ? 's' : ''}</b>}</div></div>
      <div className="mots-bas entree detection">
        {fin ? <><h3 role="status">{fin}</h3><button ref={bouton} className="v2-primary" onClick={onFin}>Rentrer au club</button></> : exo === 'fin' ? (
          <>
            <div className="det-carnet">{vus.map(({ x, l }) => <button key={x.n} aria-pressed={pris.includes(x.n)} onClick={() => toucher(x.n)}><b>{x.n}</b><span><strong>{x.joueur.firstName} {x.joueur.lastName}</strong><small>{POSTES[x.joueur.position]}, {ageInconnu(p, x)} ans</small></span><Points l={l} /></button>)}</div>
            <button className="v2-primary" onClick={() => { const r = garderInconnus(p, pris); setFin(r.texte); onChange(); }}>{pris.length ? `Proposer une place à ${pris.length} joueur${pris.length > 1 ? 's' : ''}` : 'Ne garder personne'}</button>
          </>
        ) : (
          <>
            <h3 role="status">{choisi && parole ? `N° ${choisi.n} : ${parole.texte}` : sel && !reste ? 'Plus le temps de le regarder de près.' : exo === 'course' ? 'Qui court vraiment vite ? Touchez son numéro.' : exo === 'ballon' ? 'Regardez les ballons. Certains ne tombent jamais.' : 'Où va le ballon ? Souvent chez les mêmes.'}</h3>
            {vus.length > 0 && <div className="det-bande">{vus.map(({ x, l }) => <button key={x.n} aria-pressed={sel === x.n} aria-label={`Numéro ${x.n}, déjà noté`} onClick={() => toucher(x.n)}><b>{x.n}</b><Points l={l} /></button>)}</div>}
            <button ref={bouton} className={reste ? 'clair' : 'v2-primary'} onClick={() => { exerciceSuivant(p); setSel(null); redraw((v) => v + 1); onChange(); }}>{d!.etape < 2 ? 'Exercice suivant' : 'Rassembler tout le monde'}</button>
          </>
        )}
      </div>
    </>
  );
  const vue = !d && !fin ? 'fin' : fin ? 'fin' : exo;
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="La journée de détection">
      <Scene<MondeInconnus> famille="inconnus" cle={JSON.stringify(etat)} creer={(u) => u.creerInconnus(etat)} regler={(m) => m.regler(vue, montres)} vif vue={(m) => m.vues[vue]!} cleVue={vue} label="Trente inconnus sur le terrain" className="relief-plein" marge={marge(exo === 'fin' && !fin ? 330 : 240)} repli={corps}
        reperes={!fin && d ? montre.map((x) => ({ id: String(x.n), ton: 'moral' as const, on: exo === 'fin' ? pris.includes(x.n) : sel === x.n, at: (m: MondeInconnus) => (exo === 'fin' && !vus.some((y) => y.x.n === x.n) ? null : m.tete(x.n)), label: `Numéro ${x.n}`, contenu: <span className="det-n" style={{ '--c': exo !== 'fin' && d.regards[exo].includes(x.n) ? '#ffc72c' : '#ffffff70' } as React.CSSProperties}>{x.n}</span>, onClick: () => toucher(x.n) })) : []}>{corps}</Scene>
    </div>
  );
}
